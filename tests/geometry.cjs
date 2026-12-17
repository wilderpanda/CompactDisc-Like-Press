// No dependencies. Test the same functions shipped to the browser.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const {BASE,geometry,validate,svgCut,inspect}=vm.runInNewContext(
  fs.readFileSync(__dirname+'/../src/geometry.js','utf8')+';({BASE,geometry,validate,svgCut,inspect})');
let count=0;
for(let h=45;h<=80;h++){
  for(const disc of [35,h-6,h-4])for(const bleed of [1,2,3])for(const hole of [3,4,5]){
    const p={...BASE,h,disc,bleed,hole};
    assert.equal(validate(p),'');
    const g=geometry(p);
    assert.equal(g.plate.w,h+10);
    assert.equal(g.disc.x-g.plate.x-g.plate.w-2*bleed,4);
    assert.equal(g.w,g.disc.x+disc+bleed);
    assert.equal(g.disc.y+disc/2,g.h/2);
    assert.ok(g.mountX+disc/2<=g.plate.w-2);
    assert.ok(g.plate.cx-g.plate.r>=2);
    const svg=svgCut(p);
    assert.equal((svg.match(/<circle /g)||[]).length,3);
    assert.equal((svg.match(/<rect /g)||[]).length,1);
    count++;
  }
}
for(const bad of [{h:20},{disc:58},{hole:0},{bleed:NaN},{thick:1.1},{dpi:400},{choke:.6}])
  assert.ok(validate({...BASE,...bad}));
const inspectImage=(width,height,z=1)=>inspect({p:BASE,img:{width,height},crop:{x:0,y:0,z},title:''});
assert.ok(inspectImage(120,300).block);
assert.equal(inspectImage(650,700).warnings.length,1);
assert.equal(inspectImage(1254,1254).ppi,497);
assert.equal(inspectImage(1254,1254).warnings.length,0);
assert.equal(inspectImage(1254,1254,.5).filled,false);
assert.ok(inspectImage(4000,1000).warnings.length);
console.log(count+' geometry combinations passed, invalid parameters and image thresholds checked.');
