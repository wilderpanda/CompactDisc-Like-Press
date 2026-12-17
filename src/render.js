const TAU=2*Math.PI;
function canvas(w,h){
  const c=document.createElement('canvas');
  c.width=Math.round(w);c.height=Math.round(h);
  return c;
}
function circle(c,x,y,r){
  c.beginPath();c.arc(x,y,r,0,TAU);
}
function outline(c,t,b=0){
  c.beginPath();
  if(t.id==='A') c.roundRect(-b,-b,t.w+2*b,t.h+2*b,Math.max(0,2.5+b));
  else c.arc(t.cx,t.cy,t.cx+b,0,TAU);
  c.closePath();
  if(t.r>0&&t.r>b){
    c.moveTo(t.cx+t.r-b,t.cy);c.arc(t.cx,t.cy,t.r-b,0,TAU);c.closePath();
  }
}
function gradient(c,x,y,w,h,stops){
  const grad=c.createLinearGradient(x,y,w,h);
  for(const [pos,color] of stops) grad.addColorStop(pos,color);
  return grad;
}
function label(c,text,x,y,size,color,align='center',weight=600,max=Infinity){
  c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';
  c.font=weight+' '+size+'px Arial, "PingFang SC", sans-serif';
  if(isFinite(max)) c.fillText(text,x,y,max);else c.fillText(text,x,y);
}
// By default B shares the cover crop. A separate disc image/crop paints in B-local coordinates.
function paint(c,s,t,b=0,white=false){
  c.save();
  outline(c,t,b);c.clip('evenodd');
  const p=s.p,g=geometry(p),d=p.disc,independent=t.id==='B'&&(s.discDesign||discIndependent(s));
  const src=s.discDesign?s:independent?discSource(s):s,a=white?null:placement(src),title=t.id==='B'?(s.discTitle??s.title):s.title;
  if(white){
    c.fillStyle='#fff';c.fillRect(-b,-b,t.w+2*b,t.h+2*b);
    c.restore();return;
  }
  if(s.rear){
    coverBack(c,s,a);c.restore();return;
  }
  if(t.id==='B'&&!independent)c.translate(d/2-g.mountX,d/2-g.mountY);
  c.fillStyle=src.bg;c.fillRect(-4,-4,(independent?d:p.h+10)+8,(independent?d:p.h)+8);
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(src.img,a.x,a.y,a.w,a.h);
  if(t.id==='A'){
    c.fillStyle='#101022';c.fillRect(-4,-4,14,p.h+8);
    c.fillStyle='#ffffff70';c.fillRect(9.55,-4,.13,p.h+8);
    c.fillStyle='#ffffff30';
    for(let i=0;i<3;i++) c.fillRect(9+i*.15,-4,.055,p.h+8);
    c.fillStyle='white';
    for(let i=0;i<23;i++) c.fillRect(2.3,p.h-2.6-i*.28,5.1,i%4===0?.23:i%3===1?.13:.08);
    if(s.title.trim()){
      c.save();c.translate(4.9,p.h/2);c.rotate(-Math.PI/2);
      label(c,s.title.trim(),0,0,2.65,'#fff','center',800,p.h-24);c.restore();
    }
  } else if(title.trim()){
    c.translate(independent?d/2:g.mountX,independent?d/2:g.mountY);
    const y=d*.271;
    c.fillStyle=gradient(c,0,d*.14,0,d*.49,[[0,'#07061c00'],[.55,'#07061c66'],[1,'#07061c22']]);
    c.fillRect(-d/2,d*.14,d,d*.36);
    c.save();c.transform(1,0,-.13,1,0,0);
    label(c,title.trim(),y*.13,y,d*.092,'white','center',900,d*.63);
    c.restore();
    c.fillStyle='white';c.fillRect(-d*.22,y+d*.066,d*.44,.19);
    for(let i=0;i<3;i++){circle(c,(i-1)*1.15,y+d*.096,.27);c.fill()}
  }
  c.restore();
}
function relief(c,s,t,depth){
  const k=c.getTransform().a,shift=depth*.49;
  c.save();c.translate(.12,shift);
  c.shadowColor='#11153366';c.shadowBlur=k*2.1;c.shadowOffsetX=.9*k;c.shadowOffsetY=1.7*k;
  outline(c,t);c.fillStyle='#b2c0d6';c.fill('evenodd');
  c.shadowColor='transparent';
  c.fillStyle=gradient(c,0,0,t.w,t.h,[[0,'#eef6ff'],[.26,'#8b99ad'],[.4,'white'],[.55,'#93a6be'],[.71,'#eef6ff'],[1,'#8194b1']]);
  for(let i=0;i<9;i++){outline(c,t);c.fill('evenodd');c.translate(-.12/9,-shift/9)}
  c.restore();
  paint(c,s,t);
  c.save();outline(c,t);c.clip('evenodd');
  c.fillStyle=gradient(c,0,0,t.w,t.h,[[0,'#ffffff40'],[.22,'#ffffff05'],[.23,'#ffffff15'],[.47,'#ffffff00'],[.76,'#ffffff00'],[.79,'#ffffff17'],[.81,'#ffffff08'],[1,'#ffffff00']]);
  c.fillRect(0,0,t.w,t.h);
  if(t.id==='B'){
    const light=c.createConicGradient(.1,t.cx,t.cy);
    for(let n=0;n<2;n++)for(const [pos,color] of [[0,'#fff0'],[.17,'#fff0'],[.21,'#48edff1a'],[.28,'#fffffb39'],[.33,'#ff92e026'],[.49,'#fff0'],[.8,'#fff0'],[.88,'#ffffff21'],[1,'#fff0']])
      light.addColorStop((n+pos)/2,color);
    c.fillStyle=light;c.fillRect(0,0,t.w,t.h);
    for(const r of [...(t.r>0?[t.r+.6,t.r+1.05]:[]),t.w/2-1.25,t.w/2-1.55]){
      circle(c,t.cx,t.cy,r);c.strokeStyle='#fff6';c.lineWidth=.1;c.stroke();
    }
  }
  outline(c,t);
  c.strokeStyle='#fff8';c.lineWidth=.52;c.stroke();
  if(t.r>0){circle(c,t.cx,t.cy,t.r+.07);c.strokeStyle='#1828479a';c.lineWidth=.32;c.stroke();}
  c.restore();
}
function chain(c){
  // A silver ball chain, drawn only in the mockup.
  const pts=[];
  for(let n=0;n<=600;n++){
    const t=n/600, a=Math.PI*t;
    const x=5+20*Math.sin(a)-6.3*Math.sin(2*a);
    const y=5-18*Math.sin(a)-3.4*Math.sin(2*a);
    pts.push([x,y]);
  }
  c.save();c.strokeStyle='#8592a8';c.lineWidth=.48;
  c.beginPath();for(const p of pts)c.lineTo(...p);c.stroke();
  let dist=0;
  const lens=pts.map(([x,y],i)=>dist+=i?Math.hypot(x-pts[i-1][0],y-pts[i-1][1]):0);
  const count=Math.round(dist/1.89);
  for(let n=0;n<count;n++){
    const [x,y]=pts[lens.findIndex(d=>d>=n*dist/count)];
    if(n>count-2) continue;
    const f=c.createRadialGradient(x-.24,y-.32,.05,x,y,.87);
    for(const [p,v] of [[0,'white'],[.29,'#f8fcff'],[.53,'#a4b0c1'],[.65,'#687792'],[.86,'#37415a'],[1,'#dce4f1']])f.addColorStop(p,v);
    circle(c,x+.12,y+.34,.9);c.fillStyle='#171c362a';c.fill();
    circle(c,x,y,.87);c.fillStyle=f;c.fill();
  }
  c.restore();
}
function discPreview(s,withLabel=false){
  const t=geometry(s.p).disc,k=1150/(t.w+16),out=canvas(1150,k*(t.h+(withLabel?25:19))),c=out.getContext('2d');
  c.scale(k,k);c.translate(8,7);relief(c,s,t,s.p.thick);
  if(withLabel)label(c,'B   CD 盘片   Ø'+t.w+' mm'+(t.r?'':' · 无中心孔'),t.w/2,t.h+10,2.6,'#37364a');
  return out;
}
function mock(s){
  if(s.discFace)return discPreview(s);
  const p=s.p,g=sheetFor(s),w=g.plate.w,k=1600/(w+23);
  const out=canvas(1600,k*(p.h+36)),c=out.getContext('2d');
  c.scale(k,k);c.translate(10,25);c.translate(w/2,p.h/2);c.rotate(-.105);c.translate(-w/2,-p.h/2);
  relief(c,s,g.plate,p.thick);
  if(s.rear){
    c.save();c.translate(w,0);c.scale(-1,1);chain(c);c.restore();
    return out;
  }
  chain(c);
  c.translate(g.mountX-p.disc/2,g.mountY-p.disc/2);
  relief(c,s,g.disc,p.thick);
  return out;
}
function parts(s){
  if(s.discFace)return discPreview(s,true);
  if(s.rear){
    const t=sheetFor(s).plate,k=1100/(t.w+16),out=canvas(1100,(t.h+25)*k),c=out.getContext('2d');
    c.scale(k,k);c.translate(8,7);relief(c,s,t,s.p.thick);
    label(c,'A   底板封底   '+t.w+' × '+t.h+' mm',t.w/2,t.h+10,2.6,'#37364a');
    return out;
  }
  const g=geometry(s.p),k=1850/(g.w+22);
  const out=canvas(1850,(g.h+25)*k), c=out.getContext('2d');
  c.scale(k,k);
  for(const t of g.parts){
    const x=t.x+(t.id==='A'?6:14);
    c.save();c.translate(x,t.y+7);relief(c,s,t,s.p.thick);c.restore();
    label(c,t.id==='A'?'A   底板   '+t.w+' × '+t.h+' mm':'B   圆盘   Ø'+t.w+' mm',x+t.w/2,g.h+17,2.9,'#37364a');
  }
  return out;
}
function separation(s,mode){
  if(mode==='all')return layout(s);
  const g=sheetFor(s), w=2100,k=w/g.w,out=canvas(w,g.h*k),c=out.getContext('2d');
  c.scale(k,k);
  c.fillStyle=mode==='white'?'#46455a':'#ffffff';c.fillRect(0,0,g.w,g.h);
  for(const t of g.parts){
    c.save();c.translate(t.x,t.y);
    if(mode==='cut'){
      outline(c,t);c.strokeStyle='#ee009e';c.lineWidth=.22;c.stroke();
    }else{
      const white=mode==='white';
      paint(c,s,t,s.p.bleed-(white?s.p.choke:0),white);
    }
    c.restore();
  }
  return out;
}
function layout(s,proof=false){
  const p=s.p,g=sheetFor(s),k=2100/(g.w+26),h=g.h+(proof?67:42);
  const out=canvas(2100,k*h), c=out.getContext('2d');
  c.scale(k,k);c.fillStyle='white';c.fillRect(0,0,g.w+26,h);
  c.translate(13,proof?31:19);
  if(proof){
    label(c,'DiscPress    /    仿 CD 亚克力挂件     ·     '+(s.discFace?'CD 盘片校样':s.rear?'封底校样':'正面校样'),0,-22,4,'#222134','left');
    label(c,'仅供核对，禁止印刷',g.w,-22,2.6,'#a0382d','right');
  }
  if(s.rear){
    label(c,'B  不印背面',g.disc.w/2+p.bleed,g.h/2-3,3,'#69687c');
    label(c,'整版左右翻面 · 文字正读',g.disc.w/2+p.bleed,g.h/2+4,2.35,'#69687c');
  }
  for(const t of g.parts){
    const a=t.id==='A';
    label(c,a?'A   '+t.w+' × '+t.h+' mm':'B   Ø'+t.w+' mm',t.x+t.w/2,-10,3.1,'#272638');
    c.beginPath();c.moveTo(t.x,-4);c.lineTo(t.x+t.w,-4);c.strokeStyle='#59586d';c.lineWidth=.16;c.stroke();
    for(const x of [t.x,t.x+t.w])c.fillRect(x-.08,-5,.16,2);
    c.save();c.translate(t.x,t.y);
    paint(c,s,t,p.bleed);
    outline(c,t);c.strokeStyle='#ff00ab';c.lineWidth=.26;c.stroke();
    outline(c,t,-2);c.strokeStyle='#22f1ee';c.setLineDash([1,.65]);c.lineWidth=.22;c.stroke();
    c.restore();
    label(c,a?'挂孔 Ø'+p.hole+'   ('+t.cx+', 5) mm':p.bore?'中心孔 Ø'+p.bore+' mm   居中':'无中心孔',t.x+t.w/2,g.h+6,2.55,'#55546a');
  }
  label(c,'━   刀线',g.w*.19,g.h+15,2.65,'#be0078');
  label(c,'┄   安全区 2 mm',g.w*.47,g.h+15,2.65,'#007c89');
  label(c,'出血 '+p.bleed+' mm   /   '+p.dpi+' PPI',g.w*.8,g.h+15,2.65,'#54546a');
  if(proof){
    const context=s.discFace?'独立盘片校样，生产按主拼版 B 位输出':s.rear?'挂孔在右上，不再镜像':'圆盘贴合中心 ('+g.mountX+', '+g.mountY+') mm';
    label(c,'拼版 '+g.w+' × '+g.h+' mm · '+(s.discFace?'盘片厚 ':'两片各厚 ')+p.thick+' mm · '+(s.rear?'背面':'正面')+' UV / 白墨内缩 '+p.choke+' mm · '+context,g.w/2,g.h+27,2.55,'#303049','center',500,g.w);
  }
  return out;
}
function cropView(c,s){
  const g=sheetFor(s),t=s.discFace?g.disc:g.plate,k=Math.min(c.canvas.width/(t.w+8),c.canvas.height/(t.h+8));
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.save();c.translate((c.canvas.width-k*t.w)/2,(c.canvas.height-k*t.h)/2);c.scale(k,k);
  paint(c,s,t);
  if(s.rear||s.discFace){
    outline(c,t,-2);c.setLineDash([1,.7]);c.strokeStyle='#fff';c.lineWidth=.25;c.stroke();
    c.restore();return k;
  }
  c.translate(g.mountX-s.p.disc/2,g.mountY-s.p.disc/2);
  if(!discIndependent(s))paint(c,s,g.disc);
  outline(c,g.disc);c.strokeStyle='#14142688';c.lineWidth=.4;c.stroke();
  outline(c,g.disc,-2);c.setLineDash([1,.7]);c.strokeStyle='#fff';c.lineWidth=.25;c.stroke();
  if(g.disc.r>0){circle(c,g.disc.cx,g.disc.cy,g.disc.r);c.fillStyle='#111323bb';c.fill();}
  c.restore();
  return k;
}

// This is artwork, not a mirrored rendering of the front. Type stays readable.
function coverBack(c,s,a){
  const h=s.p.h, w=h+10, title=s.title.trim();
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.fillStyle=s.bg;c.fillRect(-4,-4,w+8,h+8);
  c.drawImage(s.img,a.x,a.y,a.w,a.h);
  if(s.auto){
    c.fillStyle=gradient(c,0,0,h,h,[[0,'#12102e99'],[.6,'#171430cf'],[1,'#0d1020da']]);
    c.fillRect(-4,-4,w+8,h+8);
    label(c,title,h/2,h*.18,h*.078,'white','center',850,h*.83);
    const y=h*.295,ph=h*.395;
    for(let i=0;i<2;i++){
      const x=h*(.062+.449*i),pw=h*.427;
      c.save();c.beginPath();c.rect(x,y,pw,ph);c.clip();
      c.fillStyle=s.bg;c.fillRect(x,y,pw,ph);
      // Two complementary frames cut from the cover, with a narrow gutter.
      c.translate(h*.5+(i?.011:-.011)*h,y+ph*.5);c.scale(.86,.86);
      c.drawImage(s.img,a.x-h/2,a.y-h/2,a.w,a.h);c.restore();
    }
    c.fillStyle='#ffffffb0';c.fillRect(h*.062,h*.79,h*.876,.16);
    c.fillStyle='#fff';
    for(let i=0;i<72;i++){
      const d=.6+Math.abs(Math.sin(i*.47)*Math.cos(i*.09))*h*.059;
      c.fillRect(h*(.065+i*.008),h*.872-d/2,.18,d);
    }
    for(let i=0;i<3;i++){
      circle(c,h*(.815+i*.048),h*.87,h*.013);
      c.fillStyle=i===0?s.bg:i===1?'#fff8':'white';c.fill();
    }
  }
  c.fillStyle='#101022';c.fillRect(h,-4,14,h+8);
  c.fillStyle='#ffffff60';c.fillRect(h+.4,-4,.14,h+8);
  c.save();c.translate(h+5,h/2);c.rotate(Math.PI/2);
  label(c,title,0,0,2.65,'white','center',800,h-24);c.restore();
  c.fillStyle='white';
  for(let i=0;i<23;i++)c.fillRect(h+2.5,h-2.6-i*.28,5,i%4===0?.23:i%3===1?.13:.08);
}
function flatCover(s){
  const g=sheetFor(s),t=g.plate,k=s.p.dpi/25.4;
  const out=canvas(t.w*k,t.h*k),c=out.getContext('2d');
  c.scale(out.width/t.w,out.height/t.h);
  paint(c,s,t);
  if(!s.rear){
    c.translate(g.mountX-g.disc.cx,g.mountY-g.disc.cy);
    paint(c,s,g.disc);
  }
  return out;
}
