// All design coordinates are millimetres, measured from the upper left.
const BASE = Object.freeze({h:60, disc:54, hole:4, bore:8, thick:2, bleed:2, choke:0.1, dpi:600});
const LIMITS = {
  h:['底板高度（宽度自动 +10）',45,80,1],
  disc:['圆盘直径',35,76,1],
  hole:['挂孔直径',3,5,0.5],
  bore:['圆盘中心孔直径（0 = 无孔）',0,12,0.5],
  thick:['单片厚度',1,4,0.5],
  bleed:['外出血及孔内出血',1,3,0.5],
  choke:['白墨内缩（相对彩墨）',0,0.5,0.05],
  dpi:['输出精度 PPI',300,600,300]
};
const centered = () => ({z:1, x:0, y:0});
function validate(p){
  for (const [key,[name,min,max,step]] of Object.entries(LIMITS)){
    const n=p[key];
    if(!Number.isFinite(n)||n<min||n>max||Math.abs((n-min)/step-Math.round((n-min)/step))>1e-6)
      return name+'应为 '+min+' 至 '+max+'，步长 '+step;
  }
  if(p.bore!==0&&p.bore<5) return '中心孔请选择无孔（0 mm），或在 5 至 12 mm 内设置。';
  if(p.disc>p.h-4) return '圆盘过大，请在底板上下各留至少 2 mm。';
  return '';
}
function geometry(p){
  const w=p.h+10, b=p.bleed, gap=4;
  const plate={id:'A',x:b,y:b,w,h:p.h,cx:5,cy:5,r:p.hole/2};
  const disc={id:'B',x:w+3*b+gap,y:b+(p.h-p.disc)/2,w:p.disc,h:p.disc,cx:p.disc/2,cy:p.disc/2,r:p.bore/2};
  return {plate,disc,parts:[plate,disc],w:w+p.disc+4*b+gap,h:p.h+2*b,
    mountX:10+p.h/2,mountY:p.h/2, radius:2.5, gap};
}
// Art can follow the cover's assembled position or have its own frame on the disc.
function discIndependent(s){return !!(s.discArt||s.discCrop);}
function inheritedDiscCrop(s){
  const {p,crop}=s;
  return {z:crop.z*(p.h+2*p.bleed)/(p.disc+2*p.bleed),x:crop.x*p.h/p.disc,y:crop.y*p.h/p.disc};
}
function discSource(s){
  return {...s,...(s.discArt||{}),rear:false,discDesign:true,
    crop:s.discArt?.crop||s.discCrop||inheritedDiscCrop(s),title:s.discTitle??s.title};
}
function discView(s){return {...s,rear:false,discFace:true};}
function placement(s){
  if(s.discDesign){
    const {p,img,crop}=s,d=p.disc,b=p.bleed,target=d+2*b;
    const m=target/Math.min(img.width,img.height)*crop.z,w=img.width*m,h=img.height*m;
    const x=d/2+d*crop.x-w/2,y=d/2+d*crop.y-h/2;
    const filled=x<=-b+1e-6&&y<=-b+1e-6&&x+w>=d+b-1e-6&&y+h>=d+b-1e-6;
    return {x,y,w,h,filled,ppi:Math.floor(25.4/m),retained:Math.min(1,d/w)*Math.min(1,d/h),target};
  }
  const {p,img,crop}=s, g=geometry(p);
  const mmPerPixel=(p.h+2*p.bleed)/Math.min(img.width,img.height)*crop.z;
  const w=img.width*mmPerPixel,h=img.height*mmPerPixel;
  const x=(s.rear?p.h/2:g.mountX)+p.h*crop.x-w/2,y=g.mountY+p.h*crop.y-h/2;
  const target=p.h+2*p.bleed;
  const filled=x<=(s.rear?0:10)-p.bleed+1e-6 && y<=-p.bleed+1e-6 && x+w>=(s.rear?p.h:g.plate.w)+p.bleed-1e-6 && y+h>=p.h+p.bleed-1e-6;
  return {x,y,w,h,filled,ppi:Math.floor(25.4/mmPerPixel),retained:Math.min(1,p.h/w)*Math.min(1,p.h/h),target};
}
function inspect(s){
  const f=placement(s), p=s.p, issue=validate(p);
  const warnings=[];
  if(issue) warnings.push(issue);
  if(f.ppi<300) warnings.push('有效精度仅 '+f.ppi+' PPI，建议更换高清原图或缩小尺寸。');
  if(f.retained<0.55) warnings.push('裁去的画面较多，建议核对主体或改用「保留全图」。');
  if(s.alpha||!f.filled) warnings.push('透明或未铺满区域已用取样色填充，请核对底色。');
  if(s.title.trim().length>12) warnings.push('标题较长，自动缩小后可能难以辨认。');
  const block=issue || (f.ppi<150?'低于 150 PPI，无法导出。请更换高清图片、减小成品尺寸或缩小原图。':'');
  return {block,warnings,...f};
}
function svgCut(p){
  const g=geometry(p);
  const shapes=g.parts.map(t=>{
    const outer=t.id==='A'
      ? '<rect x="'+t.x+'" y="'+t.y+'" width="'+t.w+'" height="'+t.h+'" rx="'+g.radius+'"/>'
      : '<circle cx="'+(t.x+t.cx)+'" cy="'+(t.y+t.cy)+'" r="'+t.w/2+'"/>';
    const hole=t.r>0?'<circle cx="'+(t.x+t.cx)+'" cy="'+(t.y+t.cy)+'" r="'+t.r+'"/>':'';
    return '<g id="Part-'+t.id+'">'+hole+outer+'</g>';
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="'+g.w+'mm" height="'+g.h+'mm" viewBox="0 0 '+g.w+' '+g.h+'" fill="none" stroke="#ff00ff" stroke-width="0.1">\n'+shapes.join('\n')+'\n</svg>';
}

// Back artwork is readable from the outside after turning the whole sheet left to right.
function rearState(s){
  const source=s.back||s;
  return {...s,...source,rear:true,auto:!s.back,crop:s.back?.crop||s.backCrop||s.crop};
}
function sheetFor(s){
  const g=geometry(s.p);
  if(s.discFace){
    const b=s.p.bleed,disc={...g.disc,x:b,y:b};
    return {...g,disc,parts:[disc],w:disc.w+2*b,h:disc.h+2*b};
  }
  if(!s.rear)return g;
  const a=g.plate;
  const plate={...a,x:g.w-a.x-a.w,cx:a.w-a.cx};
  return {...g,plate,parts:[plate]};
}
function preflight(s){
  const front=inspect(s),rear=s.duplex?inspect(rearState(s)):null;
  const disc=discIndependent(s)||s.discTitle!=null?inspect(discSource(s)):null;
  if(!rear&&!disc)return front;
  return {...front,rear,disc,block:front.block?'封面 · '+front.block:rear?.block?'封底 · '+rear.block:disc?.block?'CD 盘片 · '+disc.block:'',
    warnings:[...front.warnings.map(m=>'封面 · '+m),...(rear?.warnings||[]).map(m=>'封底 · '+m),...(disc?.warnings||[]).map(m=>'CD 盘片 · '+m)]};
}
