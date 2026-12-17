// Verifies the shared front/back/disc geometry and the actual browser paint dispatch.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=file=>fs.readFileSync(__dirname+'/../src/'+file,'utf8');
const sandbox=vm.runInNewContext(read('geometry.js')+'\n'+read('render.js')+'\n'+read('files.js')+
  '\n({BASE,geometry,validate,svgCut,placement,discIndependent,inheritedDiscCrop,discSource,discView,sheetFor,rearState,preflight,outline,paint,job,order})');
const {BASE,geometry,validate,svgCut,placement,discIndependent,inheritedDiscCrop,discSource,discView,sheetFor,rearState,preflight,outline,paint,job,order}=sandbox;
const same=(actual,expected)=>assert.equal(JSON.stringify(actual),JSON.stringify(expected));
const img=(id,w=1600,h=w)=>({id,width:w,height:h});
function asset(id,w,h){return {img:img(id,w,h),crop:{x:.05,y:-.03,z:1.12},bg:'#255477',alpha:false};}
const s={p:{...BASE},...asset('cover',1600,1500),back:asset('back'),title:'Album',duplex:true};
const g=geometry(s.p);
const baseline=placement(s),derived=placement(discSource(s));
assert.ok(Math.abs(derived.x-(baseline.x+g.disc.w/2-g.mountX))<1e-8);
assert.ok(Math.abs(derived.y-(baseline.y+g.disc.h/2-g.mountY))<1e-8);
assert.ok(Math.abs(derived.w-baseline.w)<1e-8);
assert.ok(Math.abs(derived.h-baseline.h)<1e-8);
assert.equal(preflight(s).disc,null);
const rear=rearState(s);
assert.equal(rear.img.id,'back');assert.equal(sheetFor(rear).plate.cx,g.plate.w-g.plate.cx);
assert.equal((svgCut(s.p).match(/<circle /g)||[]).length,3);

const independent={...s,p:{...s.p,disc:42,bore:0},discArt:asset('disc',1200,1000),discTitle:'Disc only'};
assert.equal(validate(independent.p),'');
assert.ok(validate({...independent.p,bore:4}));
const d=geometry(independent.p),disc=discSource(independent);
same([d.plate.w,d.plate.h,d.plate.r],[g.plate.w,g.plate.h,g.plate.r]);
assert.equal(d.disc.w,42);assert.equal(d.disc.r,0);
assert.equal((svgCut(independent.p).match(/<circle /g)||[]).length,2);
assert.equal((svgCut(independent.p).match(/<rect /g)||[]).length,1);
assert.equal(sheetFor(discView(independent)).w,46);
same(sheetFor(discView(independent)).parts.map(x=>x.id),['B']);
assert.equal(sheetFor(rearState(independent)).parts.length,1);
assert.equal(disc.img.id,'disc');assert.equal(disc.title,'Disc only');
assert.equal(preflight(independent).block,'');
const ppi=preflight(independent).disc.ppi;
assert.equal(ppi,Math.floor(25.4*1000/(46*1.12)));
const low={...independent,discArt:asset('small',60,60)};
assert.match(preflight(low).block,/^CD 盘片/);
assert.equal(preflight(low).ppi,preflight(s).ppi);
assert.equal(discIndependent({...s,discCrop:inheritedDiscCrop(s)}),true);

function context(){
  const actions=[];
  const c=new Proxy({},{
    get(t,key){
      if(key==='actions')return actions;
      if(key==='createLinearGradient')return ()=>({addColorStop(){}});
      return key in t?t[key]:(...args)=>actions.push([key,...args]);
    }
  });
  return c;
}
const draw=(state,t,white=false)=>{
  const c=context();paint(c,state,t,state.p.bleed,white);return c.actions;
};
const input=actions=>actions.find(x=>x[0]==='drawImage')?.[1]?.id;
assert.equal(input(draw(independent,d.plate)),'cover');
assert.equal(input(draw(independent,d.disc)),'disc');
assert.equal(input(draw(rearState(independent),sheetFor(rearState(independent)).plate)),'back');
assert.equal(input(draw(s,g.disc)),'cover');
assert.equal(input(draw(independent,d.disc,true)),undefined);
const safe=context();outline(safe,d.disc,-2);
assert.equal(safe.actions.filter(x=>x[0]==='arc').length,1);
assert.ok(draw(independent,d.disc).some(x=>x[0]==='fillText'&&x[1]==='Disc only'));
const j=job(independent,{width:300,height:160});
assert.equal(j.discDesign.centerHole,null);
assert.equal(j.discDesign.mode,'custom-art');
assert.equal(j.discDesign.effectivePPI,ppi);
assert.match(order(independent,j),/B 圆盘  Ø42，无中心孔/);
assert.match(order(independent,j),/B 盘片 .*独立盘片图/);
console.log('Disc regression checks passed.');
