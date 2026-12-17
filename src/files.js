// Minimal binary writers for our bounded, RGB 8-bit, two-part jobs.
// All numbers are big endian except the ZIP headers.
const utf=s=>new TextEncoder().encode(s);
const u16=n=>Uint8Array.of(n>>>8,n);
const u32=n=>Uint8Array.of(n>>>24,n>>>16,n>>>8,n);
const le16=n=>u16(n).reverse(),le32=n=>u32(n).reverse();
const join=(...a)=>new Blob(a);
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++) n=(n&1)?0xedb88320^(n>>>1):n>>>1;
  return n;
});
function crc(bytes){
  let n=0xffffffff;
  for(const x of bytes)n=crcTable[(n^x)&255]^(n>>>8);
  return (n^0xffffffff)>>>0;
}
async function zip(files,report){
  const entries=[],directory=[];
  let offset=0;
  const now=new Date(),date=(now.getFullYear()-1980)<<9|(now.getMonth()+1)<<5|now.getDate();
  const time=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1;
  for(const [filename,blob] of Object.entries(files)){
    const bytes=new Uint8Array(await blob.arrayBuffer()), name=utf(filename);
    let data=blob,method=0;
    if(filename.endsWith('.psd')&&window.CompressionStream){
      try{
        const stream=blob.stream().pipeThrough(new CompressionStream('deflate-raw'));
        data=await new Response(stream).blob();method=8;
      }catch{ /* Older browsers can store the original bytes. */ }
    }
    const info=join(le16(20),le16(0x800),le16(method),le16(time),le16(date),le32(crc(bytes)),
                    le32(data.size),le32(bytes.length),le16(name.length),le16(0));
    const entry=join(le32(0x04034b50),info,name,data);
    directory.push(join(le32(0x02014b50),le16(20),info,new Uint8Array(10),le32(offset),name));
    entries.push(entry);offset+=entry.size;
    report?.(entries.length);
  }
  const dir=join(...directory),n=entries.length;
  return new Blob([...entries,dir,le32(0x06054b50),le16(0),le16(0),le16(n),le16(n),le32(dir.size),le32(offset),le16(0)],{type:'application/zip'});
}
async function png(c,dpi){
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
  if(!blob) throw Error('无法生成 PNG，请减小尺寸后重试。');
  if(!dpi)return blob;
  const bytes=new Uint8Array(await blob.arrayBuffer()),v=new DataView(bytes.buffer);
  const ppm=Math.round(dpi/0.0254);
  const phys=Uint8Array.of(...utf('pHYs'),...u32(ppm),...u32(ppm),1);
  const chunks=[bytes.subarray(0,8)];
  for(let i=8;i<bytes.length;){
    const n=v.getUint32(i),end=i+12+n;
    const code=v.getUint32(i+4);
    if(code!==0x70485973) chunks.push(bytes.subarray(i,end));
    if(code===0x49484452) chunks.push(u32(9),phys,u32(crc(phys)));
    i=end;
  }
  return new Blob(chunks,{type:'image/png'});
}
function planes(image,channels){
  const a=image.data,n=a.length/4;
  const list=channels.map(()=>new Uint8Array(n));
  for(let i=0;i<channels.length;i++){
    const dest=list[i],k=channels[i];
    for(let j=0;j<n;j++) dest[j]=a[4*j+k];
  }
  return list;
}
function psd(rgb,mask,p,g){
  const w=rgb.width,h=rgb.height;
  const header=join('8BPS',u16(1),new Uint8Array(6),u16(4),u32(h),u32(w),u16(8),u16(3),u32(0));
  const density=join(u32(p.dpi*65536),u16(1),u16(2));
  const res=join('8BIM',u16(1005),u16(0),u32(16),density,density);
  const records=[],pixels=[];
  // PSD layer records in file order, bottom to top. Negative count declares composite alpha.
  for(const [c,name,hidden] of [[mask,'WHITE',true],[rgb,'COLOR',false]]){
    for(const t of g.parts){
      let x=Math.max(0,Math.floor((t.x-p.bleed)*w/g.w)), y=Math.max(0,Math.floor((t.y-p.bleed)*h/g.h));
      let r=Math.min(w,Math.ceil((t.x+t.w+p.bleed)*w/g.w)), b=Math.min(h,Math.ceil((t.y+t.h+p.bleed)*h/g.h));
      // Expand into the empty gap so readers expecting even byte counts agree.
      if((r-x)%2){if(x>0)x--;else r++}
      const data=c.getContext('2d').getImageData(x,y,r-x,b-y);
      const channels=[0,1,2,-1].map(id=>join(u16(id),u32(2+(r-x)*(b-y))));
      const title=utf(t.id+'_'+name);
      const extra=join(u32(0),u32(0),Uint8Array.of(title.length),title,new Uint8Array((3-title.length%4)%4));
      records.push(join(u32(y),u32(x),u32(b),u32(r),u16(4),...channels,'8BIMnorm',Uint8Array.of(255,0,hidden?2:0,0),u32(extra.size),extra));
      for(const plane of planes(data,[0,1,2,3])) pixels.push(join(u16(0),plane));
    }
  }
  const info=join(u16(-records.length),...records,...pixels);
  const layers=join(u32(info.size),info,u32(0));
  const full=rgb.getContext('2d').getImageData(0,0,w,h);
  // Photoshop stores the RGB composite matted against white when alpha is present.
  for(let i=0;i<full.data.length;i+=4){
    const a=full.data[i+3]/255;
    for(let j=0;j<3;j++)full.data[i+j]=full.data[i+j]*a+255*(1-a);
  }
  return join(header,u32(res.size),res,u32(layers.size),layers,u16(0),...planes(full,[0,1,2,3]));
}
function production(s,white){
  const p=s.p,g=sheetFor(s),k=p.dpi/25.4;
  const sheet=canvas(g.w*k,g.h*k),c=sheet.getContext('2d',{willReadFrequently:true});
  c.scale(sheet.width/g.w,sheet.height/g.h);
  for(const t of g.parts){
    c.save();c.translate(t.x,t.y);paint(c,s,t,p.bleed-(white?p.choke:0),white);c.restore();
  }
  return sheet;
}
function job(s,rgb){
  const p=s.p,g=geometry(p),q=preflight(s);
  const rear=rearState(s),disc=discSource(s);
  return {format:'DiscPress/1.1',created:new Date().toISOString(),sample:s.demo,
    unit:'mm',origin:'top-left; x right, y down',title:s.title.trim(),factory:p,
    print:{width:g.w,height:g.h,pixelWidth:rgb.width,pixelHeight:rgb.height,space:'sRGB',side:'front',mirror:false,
           white:'opaque white on transparent, inset relative to color including bleed',parts:g.parts,plateCornerRadius:g.radius},
    back:s.duplex?{side:'back',mode:s.back?'custom':'auto',mirrorText:false,flip:'left-right, entire sheet',
      parts:sheetFor(rear).parts,source:[rear.img.width,rear.img.height],crop:rear.crop,effectivePPI:q.rear.ppi,
      pixelWidth:rgb.width,pixelHeight:rgb.height,background:rear.bg}:null,
    assembly:{type:'fixed',discCenterFromPlate:[g.mountX,g.mountY],sets:1},
    discDesign:{side:'front',part:'B',diameter:p.disc,centerHole:p.bore||null,mode:s.discArt?'custom-art':s.discCrop?'linked-art-custom-crop':'linked-cover',
      title:disc.title.trim(),source:[disc.img.width,disc.img.height],crop:disc.crop,effectivePPI:q.disc?.ppi??q.ppi,background:disc.bg},
    image:{width:s.img.width,height:s.img.height,effectivePPI:q.ppi,crop:s.crop,background:s.bg},
    warnings:q.warnings};
}
function order(s,meta){
  const p=s.p,g=geometry(p);
  return [
    'DiscPress  /  仿 CD 亚克力挂件  /  '+(s.demo?'示例校样':'打样工单')+'  /  1 套',
    '请先核准尺寸、板材、刀缝补偿、白墨与粘接相容性，再打样。未经签样请勿量产。',
    '单位 mm，原点为拼版左上角，X 向右、Y 向下。禁止自动缩放、紧边裁切、镜像或重复加出血。',
    '',
    '01  零件与装配',
    '透明亚克力，两件各厚 '+p.thick+'，名义叠厚 '+2*p.thick+'（不含胶层），另配适配挂孔的珠链一条。',
    'A 底板  '+g.plate.w+' × '+p.h+'，圆角 R2.5，左上挂孔 Ø'+p.hole+'，孔心相对底板 (5, 5)。',
    'B 圆盘  Ø'+p.disc+'，'+(p.bore?'中心孔 Ø'+p.bore+'（只贯穿 B）':'无中心孔')+'。A、B 不共用孔位。',
    'B 正面朝外，固定粘贴于 A 正面，圆心相对 A 左上角 ('+g.mountX+', '+g.mountY+')。按校样对齐。'+(p.bore?'孔内勿溢胶。':'')+'无抽拉结构。',
    '',
    '02  印刷与切割',
    '整版 '+g.w+' × '+g.h+'，'+meta.print.pixelWidth+' × '+meta.print.pixelHeight+' px，'+p.dpi+' PPI，RGB 8 bit，按 sRGB 解释。',
    s.duplex?'A 双面外印，B 仅正面印。先按 01、02 印正面，再整版左右翻面（绕竖轴），按 09、10 印封底。每面均先白后彩。':'正面单面 UV，先白后彩。',
    ...(s.duplex?['封底 A 位于整版右侧，左上 ('+meta.back.parts[0].x+', '+p.bleed+')，挂孔相对 A 左上角 ('+(g.plate.w-5)+', 5)。背面文字正读，不再镜像。B 背面留白不印。',
    '完成双面套准后翻回正面，按 03_CUT.svg 切割一次。背面排版中的刀线只供核对。']:[]),
    '色彩以实样为准。先印后切，工厂自行加设备定位标记并按设备做刀补。',
    '彩印每侧出血 '+p.bleed+'，孔内出血同值（不超过半径）。白墨相对彩印内缩 '+p.choke+'，白色有墨、透明无墨。',
    'A 左上 ('+g.plate.x+', '+g.plate.y+')，B 外接框左上 ('+g.disc.x+', '+g.disc.y+')。刀线走路径中心，先内孔后外轮廓。',
    '',
    '03  文件用途',
    '01_COLOR.png 与 02_WHITE.png 两张同版同原点、含透明通道的印刷文件。白墨使用 Alpha 覆盖率。',
    '03_CUT.svg 为毫米 1:1 矢量刀线，仅切割。严格按画板导入，不能按路径包围盒对齐。',
    '04_LAYERS.psd 为等效备选，A/B_COLOR 是彩印，A/B_WHITE 是默认隐藏的独立白墨像素层。无专色通道，勿与 PNG 重复输出。',
    '05_PROOF.png 为标注校样，06_MOCKUP.png 为模拟图，均禁止印刷。珠链、反光、投影不参与印刷。',
    ...(s.duplex?['09_BACK_COLOR.png 与 10_BACK_WHITE.png 为封底彩印与白墨，11_BACK.psd 为替代分层稿。12_BACK_PROOF.png 为背面校样。',
      '13_FRONT_FLAT.png、14_BACK_FLAT.png 为成品平面图，无出血，仅供展示，禁止当作生产稿。封底有效精度 '+meta.back.effectivePPI+' PPI。']:[]),
    '封面原图有效精度 '+meta.image.effectivePPI+' PPI；B 盘片 '+meta.discDesign.effectivePPI+' PPI（'+(s.discArt?'独立盘片图':s.discCrop?'封面原图、盘片独立构图':'从封面自动对位')+'）。'+meta.warnings.join(' '),
    '通用试制参数，不代表特定工厂已确认接单。'
  ].join('\r\n');
}
async function makePackage(s,update=()=>{}){
  const report=preflight(s);
  if(report.block)throw Error(report.block);
  const p=s.p,g=geometry(p),files={};
  update(1,'正在生成彩印和白墨…');
  const rgb=production(s,false),mask=production(s,true);
  files['01_COLOR.png']=await png(rgb,p.dpi);
  files['02_WHITE.png']=await png(mask,p.dpi);
  files['03_CUT.svg']=join(svgCut(p));
  update(2,'正在写入四层 PSD…');
  await new Promise(r=>setTimeout(r,20));
  files['04_LAYERS.psd']=psd(rgb,mask,p,g);
  const meta=job(s,rgb);
  rgb.width=mask.width=1;
  if(s.duplex){
    update(2.5,'正在制作封底与双面平面图…');
    const rear=rearState(s);
    const color=production(rear,false),white=production(rear,true);
    files['09_BACK_COLOR.png']=await png(color,p.dpi);
    files['10_BACK_WHITE.png']=await png(white,p.dpi);
    files['11_BACK.psd']=psd(color,white,p,sheetFor(rear));
    color.width=white.width=1;
    files['12_BACK_PROOF.png']=await png(layout(rear,true));
    files['13_FRONT_FLAT.png']=await png(flatCover(s),p.dpi);
    files['14_BACK_FLAT.png']=await png(flatCover(rear),p.dpi);
  }
  update(3,'正在生成校样与工单…');
  files['05_PROOF.png']=await png(layout(s,true));
  files['06_MOCKUP.png']=await png(mock(s));
  files['07_ORDER.txt']=join('\ufeff',order(s,meta));
  files['08_JOB.json']=join(JSON.stringify(meta,null,2));
  update(4,'正在打包文件…');
  const count=Object.keys(files).length;
  return zip(files,n=>update(4+n/count,'正在打包文件 '+n+' / '+count));
}
