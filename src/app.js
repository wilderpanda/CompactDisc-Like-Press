'use strict';
const $=id=>document.getElementById(id);
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
let face='front';
const active=()=>face==='back'?rearState(state):face==='disc'?discView(state):state;
const artActive=()=>face==='disc'?discSource(state):active();
const faceName=()=>face==='back'?'封底':face==='disc'?'CD 盘片':'封面';
let state,view='mock',sep='all',scale=1,pan={x:0,y:0},draft,editorScale,serial=0,working=false,timer;
const modal=$('modal'),preview=$('preview');
const renderers={mock,parts,layout:s=>separation(s,sep)};
const demoURL=window.DEMO_IMAGE||'assets/afterglow.png';
function message(str){
  clearTimeout(timer);$('toast').textContent=str;$('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,4500);
}
function dialog(key,title){
  for(const id of ['guide','crop','factory','proof','art'])$(id).hidden=id!==key;
  $('dialogTitle').textContent=title;
  modal.showModal();modal.scrollTop=0;
}
$('close').onclick=()=>modal.close();
modal.oncancel=e=>{if(working)e.preventDefault()};
modal.onclick=e=>{if(e.target===modal&&!working){
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
}};
$('help').onclick=()=>dialog('guide','制作指南');
function save(blob,name){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),90000);
}
function reposition(){
  const w=$('viewport').clientWidth,h=$('viewport').clientHeight;
  const pad=w<=800?88:125;
  const k=Math.min((w-24)/preview.width,(h-pad)/preview.height)*scale;
  preview.style.width=Math.round(k*preview.width)+'px';
  preview.style.height=Math.round(k*preview.height)+'px';
  preview.style.transform='translate('+pan.x+'px,'+pan.y+'px)';
  $('scale').textContent=Math.round(scale*100)+'%';
}
function resetView(){scale=1;pan={x:0,y:0};reposition()}
function zoomView(n){scale=Math.max(.4,Math.min(3,Math.round(10*n)/10));reposition()}
$('minus').onclick=()=>zoomView(scale-.2);
$('plus').onclick=()=>zoomView(scale+.2);
$('fit').onclick=$('scale').onclick=resetView;
new ResizeObserver(reposition).observe($('viewport'));
$('expand').onclick=()=>{
  const full=$('studio').classList.toggle('full');
  $('expand').firstElementChild.innerHTML=icon(full?'Minimize':'Maximize');
  $('expand').title=full?'收起预览':'扩展预览';$('expand').setAttribute('aria-label',$('expand').title);resetView();
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&$('studio').classList.contains('full'))$('expand').click()});
function dragOn(node,move){
  let start;
  node.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary)return;
    node.setPointerCapture(e.pointerId);start=e;
  };
  node.onpointermove=e=>{
    if(!start||start.pointerId!==e.pointerId)return;
    move(e.clientX-start.clientX,e.clientY-start.clientY);start=e;
  };
  node.onlostpointercapture=()=>start=null;
}
dragOn($('viewport'),(dx,dy)=>{pan.x+=dx;pan.y+=dy;reposition()});
function draw(){
  if(!state)return;
  const image=renderers[view](active());
  preview.width=image.width;preview.height=image.height;
  preview.getContext('2d').drawImage(image,0,0);
  reposition();
}
document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{
  view=btn.dataset.view;
  $('separations').hidden=view!=='layout';
  $('studio').classList.toggle('sheet',view==='layout');
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b===btn));
  resetView();draw();
});
document.querySelectorAll('[data-sep]').forEach(btn=>btn.onclick=()=>{
  sep=btn.dataset.sep;
  document.querySelectorAll('[data-sep]').forEach(b=>b.setAttribute('aria-pressed',b===btn));
  resetView();draw();
});
$('snap').onclick=async()=>{
  if(!state)return;
  try{save(await png(preview),'DiscPress-Preview-'+face+'-'+view+(view==='layout'?'-'+sep:'')+'.png')}catch(e){message(e.message)}
};
function quality(){
  const total=preflight(state),shown=face==='disc'?(discIndependent(state)||state.discTitle!=null?discSource(state):state):active(),q=inspect(shown),p=state.p;
  const data=[
    ['封面有效精度',total.ppi+' PPI',total.ppi<300],
    ...(total.rear?[['封底有效精度',total.rear.ppi+' PPI',total.rear.ppi<300]]:[]),
    ...(total.disc?[['CD 盘片有效精度',total.disc.ppi+' PPI',total.disc.ppi<300]]:[]),
    ['图像适配',!q.filled||shown.alpha?'取色补边':q.retained<.55?'检查裁切':'已铺满',!q.filled||shown.alpha||q.retained<.55],
    ['出血 / 安全区',p.bleed+' mm / 2 mm',false],
    ['印刷输出','RGB · '+p.dpi+' PPI',false]
  ];
  if(shown.title.trim().length>12)data.push(['标题长度','检查字号',true]);
  $('status').textContent=total.block?'无法导出':total.warnings.length?'需要确认':'检查通过';
  $('status').classList.toggle('warn',!!total.warnings.length);
  $('checks').innerHTML=data.map(([k,v,w])=>'<div class="'+(w?'warn':'')+'"><i>'+icon(w?'AlertTriangle':'CircleCheck')+'</i>'+k+'<span>'+v+'</span></div>').join('');
}
function sync(){
  if(!state)return;
  const {p,demo,img,name,title,auto,thumb}=artActive(),back=face==='back',disc=face==='disc';
  const discAuto=disc&&!state.discArt;
  document.querySelectorAll('[data-face]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.face===face));
  $('sourceLabel').textContent=faceName()+'原图';
  $('backOptions').hidden=!back;
  $('discOptions').hidden=!disc;
  $('discMode').textContent=state.discArt?'独立盘片图':state.discCrop?'沿用封面原图 · 独立构图':'沿用封面 · 自动对位';
  $('autoDisc').hidden=!state.discArt&&!state.discCrop&&state.discTitle==null;
  $('disc42').setAttribute('aria-pressed',p.disc===42&&p.bore===0);
  $('titleLabel').textContent=disc?'CD 盘片标题':'唱片标题';
  $('autoBack').hidden=auto&&!state.backCrop;
  $('backMode').textContent=auto?'跟随封面 · 自动双画幅':'独立封底 · 单图铺满';
  $('thumb').src=thumb||demoURL;
  $('upload').classList.toggle('loaded',!demo);
  $('thumb').hidden=$('swap').hidden=demo;
  $('filename').textContent=demo?'点击上传或拖入图片':name;
  $('details').textContent=demo?'PNG、JPG、WebP · 最大 30 MB':img.width+' × '+img.height+' px  ·  点击替换';
  if(auto||discAuto){
    $('filename').textContent=disc?'上传独立盘片图':'上传独立封底';
    $('details').textContent=disc?'不传也能自动生成盘片':'当前使用封面自动排版';
    $('upload').classList.remove('loaded');$('thumb').hidden=$('swap').hidden=true;
  }
  $('title').value=title;$('length').textContent=title.length+' / 20';
  let match=false;
  document.querySelectorAll('[data-size]').forEach(btn=>{
    const selected=Number(btn.dataset.size)===p.h&&p.disc===p.h-6;
    match=match||selected;btn.setAttribute('aria-pressed',selected);
  });
  $('spec').textContent=(match?'':'自定义 '+(p.h+10)+' × '+p.h+' mm · ')+'圆盘 Ø'+p.disc+' mm · '+(p.bore===0?'盘片无孔':'盘片孔 Ø'+p.bore+' mm')+' · 挂孔 Ø'+p.hole+' mm · 双层 '+p.thick+' + '+p.thick+' mm';
  quality();draw();
}
document.querySelectorAll('[data-face]').forEach(b=>b.onclick=()=>{
  if(!state||$('confirm').disabled)return;
  face=b.dataset.face;
  if(face==='back'&&!state.duplex){state.duplex=true;message('已启用双面制作')}
  resetView();sync();
});
$('autoBack').onclick=()=>{
  state.back?.img.close();state.back=null;state.backCrop=null;sync();
};
$('autoDisc').onclick=()=>{
  if(!state)return;
  state.discArt?.img.close();state.discArt=null;state.discCrop=null;state.discTitle=null;
  sync();message('已恢复盘片沿用封面设计');
};
$('disc42').onclick=()=>{
  if(!state)return;
  const p={...state.p,disc:42,bore:0},issue=validate(p);
  if(issue)return message(issue);
  state.p=p;sync();message('盘片已改为 Ø42 mm 无孔；底板尺寸未变');
};
$('title').oninput=()=>{
  if(!state)return;
  const title=$('title').value;
  if(face==='disc'){state.discTitle=title;$('autoDisc').hidden=false;}else state.title=title;
  $('length').textContent=title.length+' / 20';
  quality();draw();
};
document.querySelectorAll('[data-size]').forEach(btn=>btn.onclick=()=>{
  if(!state)return;
  const h=Number(btn.dataset.size);
  state.p={...state.p,h,disc:h-6};sync();
});
$('reset').onclick=()=>{
  if(!state)return;
  if(state.back)state.back.crop=centered();
  if(state.discArt)state.discArt.crop=centered();
  state={...state,p:{...BASE},duplex:true,backCrop:null,discCrop:null,discTitle:null,crop:centered(),title:state.demo?'AFTERGLOW':''};
  resetView();sync();message('已重置参数，保留当前原图');
};
function sampleImage(img){
  const c=canvas(200,200),ctx=c.getContext('2d');
  ctx.drawImage(img,0,0,200,200);
  const px=ctx.getImageData(0,0,200,200).data;
  let r=0,g=0,b=0,n=0,alpha=false;
  for(let i=0;i<px.length;i+=4){
    if(px[i+3]<250)alpha=true;
    if(px[i+3]<20)continue;
    r+=px[i];g+=px[i+1];b+=px[i+2];n++;
  }
  if(!n)throw Error('图片没有可见内容，请检查透明度。');
  return {alpha,bg:'rgb('+[r,g,b].map(x=>Math.round(x/n)).join(',')+')'};
}
async function load(file=null,target=face){
  if(working||modal.open)return;
  const id=++serial;
  $('ai').disabled=true;
  $('confirm').disabled=true;
  $('adjust').disabled=$('customize').disabled=true;
  $('upload').setAttribute('aria-busy','true');
  let url;
  try{
    if(file){
      if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('请上传 PNG、JPG 或 WebP 图片。');
      if(file.size>30*1024*1024)throw Error('图片超过 30 MB，请压缩后上传。');
      if(!file.size)throw Error('文件为空，请重新选择。');
      const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
      if(!((b[0]===255&&b[1]===216&&b[2]===255)||(b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71)||
        (String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8))==='WEBP')))throw Error('文件内容与图片格式不符。');
      url=URL.createObjectURL(file);
    }
    const img=new Image();
    img.src=url||demoURL;
    await img.decode().catch(()=>{throw Error('图片解码失败，请换用完整的 PNG 或 JPG 文件。')});
    if(id!==serial)return;
    if(img.width*img.height>40000000||Math.max(img.width,img.height)>12000)throw Error('图片超过 4000 万像素或长边超过 12000 像素，请缩小后再试。');
    const bitmap=await createImageBitmap(img);
    if(id!==serial){bitmap.close();return}
    let sample;
    try{sample=sampleImage(bitmap)}catch(err){bitmap.close();throw err}
    const prev=state;
    const thumb=canvas(120,120);thumb.getContext('2d').drawImage(bitmap,0,0,120,120);
    const source={img:bitmap,name:file?.name||'Afterglow',demo:!file,crop:centered(),thumb:thumb.toDataURL(),...sample};
    if(file&&target==='back'&&prev){
      prev.back?.img.close();
      state={...prev,back:source,backCrop:null,duplex:true};
      face='back';
    }else if(file&&target==='disc'&&prev){
      prev.discArt?.img.close();
      state={...prev,discArt:source,discCrop:null};
      face='disc';
    }else{
      state={p:file&&prev?prev.p:{...BASE},...source,back:file?prev?.back:null,
        duplex:file?(prev?.duplex??true):true,backCrop:null,
        discArt:file?prev?.discArt:null,discTitle:file?prev?.discTitle:null,discCrop:null,
        title:file?(prev&&!prev.demo?prev.title:''):'AFTERGLOW'};
      prev?.img.close();
      if(!file){prev?.back?.img.close();prev?.discArt?.img.close();}
      face='front';
    }
    resetView();sync();
    if(file&&preflight(state).block)message(preflight(state).block);
    return true;
  }catch(e){
    if(id===serial)message(!file&&location.protocol==='file:'?'请上传原图，或使用离线单页版打开示例。':e.message);
  }finally{
    if(url)URL.revokeObjectURL(url);
    if(id===serial){
      $('upload').removeAttribute('aria-busy');
      $('ai').disabled=$('confirm').disabled=$('adjust').disabled=$('customize').disabled=false;
    }
  }
}
$('demo').onclick=()=>{modal.close();load()};
$('upload').onclick=()=>$('file').click();
$('file').onchange=e=>{const file=e.target.files[0];if(file)load(file);e.target.value=''};
window.ondragover=e=>{e.preventDefault();if(!modal.open)$('drag').hidden=false};
window.ondragleave=e=>{if(!e.relatedTarget)$('drag').hidden=true};
window.ondrop=e=>{
  e.preventDefault();$('drag').hidden=true;
  if(modal.open)return;
  if(e.dataTransfer.files.length!==1)return message('请一次拖入一张图片。');
  load(e.dataTransfer.files[0]);
};
window.onpaste=e=>{const f=e.clipboardData?.files[0];if(f&&!modal.open){e.preventDefault();load(f)}};
function edit(){
  const temp={...artActive(),discFace:face==='disc',crop:draft};
  editorScale=cropView($('editor').getContext('2d'),temp);
  $('zoom').value=draft.z*100;$('percent').value=Math.round(draft.z*100)+'%';
}
$('adjust').onclick=()=>{
  if(!state)return message('请先上传图片');
  $('cropHint').textContent=face==='back'?'拖动封底图片，右上方留出挂孔。虚线为安全区。':face==='disc'?'独立调整盘片构图，封面和封底不变。虚线为安全区。':'拖动封面图片，核对底板与圆盘的位置。虚线为安全区。';
  draft={...artActive().crop};$('zoom').max=Math.max(250,Math.ceil(draft.z*100));$('zoom').min=Math.min(15,draft.z*100);dialog('crop','调整构图');edit();
};
function offset(dx,dy){
  const f=placement({...artActive(),crop:draft}),h=face==='disc'?state.p.disc:state.p.h;
  function clamp(n,w){const bound=(w+h)/2/h-Math.min(w,h)*.25/h;return Math.min(bound,Math.max(-bound,n))}
  draft.x=clamp(draft.x+dx,f.w);draft.y=clamp(draft.y+dy,f.h);
  edit();
}
dragOn($('editor'),(dx,dy)=>{
  const ratio=$('editor').width/$('editor').clientWidth/editorScale/(face==='disc'?state.p.disc:state.p.h);
  offset(dx*ratio,dy*ratio);
});
$('editor').onkeydown=e=>{
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d){e.preventDefault();offset(d[0]/100,d[1]/100)}
};
$('zoom').oninput=()=>{draft.z=Number($('zoom').value)/100;offset(0,0)};
$('cover').onclick=()=>{draft=centered();edit()};
$('contain').onclick=()=>{
  const {img,p}=artActive();
  draft={x:0,y:0,z:(face==='back'?p.h-4:p.disc-4)/Math.hypot(img.width,img.height)*Math.min(img.width,img.height)/((face==='disc'?p.disc:p.h)+2*p.bleed)};
  $('zoom').min=Math.min(15,draft.z*100);edit();
};
$('applyCrop').onclick=()=>{
  if(face==='front')state.crop={...draft};
  else if(face==='disc'){
    if(state.discArt)state.discArt.crop={...draft};
    else state.discCrop={...draft};
  }else if(state.back)state.back.crop={...draft};
  else state.backCrop={...draft};
  modal.close();sync();
};
function showParams(p){
  $('fields').innerHTML='';
  for(const [key,[name,min,max,step]] of Object.entries(LIMITS)){
    const field=document.createElement('label');
    field.textContent=name;
    const node=document.createElement(key==='dpi'?'select':'input');
    if(key==='dpi')node.innerHTML='<option>600</option><option>300</option>';
    else Object.assign(node,{type:'number',step,min,max,required:true});
    node.name=key;node.value=p[key];field.append(node);$('fields').append(field);
  }
  updateConstraints();
}
function paramValues(){return Object.fromEntries(Array.from(new FormData($('params')),([k,v])=>[k,Number(v)]))}
function updateConstraints(){
  const p=paramValues(),err=validate(p);
  $('constraint').textContent=err||'底板 '+(p.h+10)+' × '+p.h+' mm，挂孔中心距左、上边各 5 mm。圆盘居中于右侧正方形区域。';
  $('constraint').classList.toggle('error',!!err);
}
$('customize').onclick=()=>{if(state){$('duplex').checked=state.duplex;showParams(state.p);dialog('factory','工厂参数')}};
$('defaultParams').onclick=()=>{$('duplex').checked=true;showParams(BASE)};
$('params').oninput=updateConstraints;
$('params').onsubmit=e=>{
  e.preventDefault();const p=paramValues();
  if(validate(p))return updateConstraints();
  state.p=p;state.duplex=$('duplex').checked;
  if(!state.duplex&&face==='back')face='front';
  modal.close();sync();
};
$('confirm').onclick=()=>{
  if(!state)return message('请先上传图片。');
  const q=preflight(state);
  if(q.block)return message(q.block);
  $('proofImage').src=layout(state,true).toDataURL();
  $('backProof').hidden=!state.duplex;
  if(state.duplex)$('backProof').src=layout(rearState(state),true).toDataURL();
  $('discProof').src=layout(discView(state),true).toDataURL();
  $('notes').textContent=(state.demo?'封面为示例图。':'')+q.warnings.join(' ')+(state.duplex?' 底板双面外印，左右翻面，圆盘仅印正面。':' 正面单面印刷。')+' 盘片 '+(state.p.bore?'中心孔 Ø'+state.p.bore+' mm':'无中心孔')+'。通用打样预设，请工厂复核。';
  $('accept').checked=false;$('export').disabled=true;
  $('exportMessage').textContent='';dialog('proof','确认生产校样');
};
$('accept').onchange=()=>$('export').disabled=!$('accept').checked;
$('export').onclick=async()=>{
  if(working||!$('accept').checked)return;
  working=true;$('export').disabled=$('close').disabled=$('accept').disabled=true;
  $('progress').hidden=false;
  $('exportMessage').className='';
  try{
    const zipBlob=await makePackage(state,(n,text)=>{$('progress').value=n;$('exportMessage').textContent=text});
    save(zipBlob,'DiscPress-'+(state.demo?'Demo-':'')+(state.p.h+10)+'x'+state.p.h+'mm.zip');
    $('exportMessage').textContent='已生成 '+(state.duplex?14:8)+' 个文件（'+(zipBlob.size/1048576).toFixed(1)+' MB）。请将整个 ZIP 交给工厂核样。';
  }catch(e){
    console.error(e);$('exportMessage').className='error';
    $('exportMessage').textContent='打包失败，请关闭多余标签页或在工厂参数中切换至 300 PPI 后重试。'+e.message;
  }finally{
    working=false;$('progress').hidden=true;$('export').disabled=$('close').disabled=$('accept').disabled=false;
  }
};
load();
