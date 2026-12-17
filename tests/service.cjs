const {createService}=require('../server.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
const png=fs.readFileSync('assets/afterglow.png'),b64=png.toString('base64');
let count=0;
async function send(url,options){
  count++;
  assert.equal(options.headers.Authorization,'Bearer TEST_ONLY');
  const edit=url.endsWith('/edits');
  assert.equal(url,'https://api.openai.com/v1/images/'+(edit?'edits':'generations'));
  if(edit){
    assert.equal(options.body.get('image[]').type,'image/png');
    assert(options.body.get('prompt'));
  }else{
    const data=JSON.parse(options.body);
    if(data.prompt==='fail')return new Response('{}',{status:429});
    assert.equal(data.size,'1024x1024');
    assert(!data.reference);
  }
  return Response.json({data:[{b64_json:b64}]});
}
(async()=>{
  const server=createService({key:'TEST_ONLY',send});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  try{
    const post=(data,o=origin)=>fetch(origin+'/api/image',{method:'POST',headers:{Origin:o,'X-DiscPress':'1','Content-Type':'application/json'},body:JSON.stringify(data)});
    const html=await (await fetch(origin)).text();
    assert(html.includes('data-image-api="ready"')&&!html.includes('TEST_ONLY'));
    assert.equal((await fetch(origin+'/.env')).status,404);
    assert.equal((await post({prompt:'test'},'https://invalid.example')).status,403);
    assert.equal((await post({})).status,400);
    assert.equal((await post({prompt:'fail'})).status,429);
    for(const data of [{prompt:'cover'},{prompt:'back',reference:b64}]){
      const res=await post(data);assert.equal(res.status,200);assert(png.equals(Buffer.from(await res.arrayBuffer())));
    }
    if(process.env.CHROME){
      const b=await require('playwright').chromium.launch({executablePath:process.env.CHROME,chromiumSandbox:true});
      try{
        const page=await b.newPage({viewport:{width:1440,height:900}});
        page.setDefaultTimeout(10000);
        await page.goto(origin);
        await page.waitForSelector('#checks div');
        for(const t of ['front','back']){
          await page.click('#ai');await page.click('[data-target="'+t+'"]');
          await page.fill('#prompt','Summer');
          if(t==='back')await page.check('#reference');
          await page.click('#generate');await page.waitForSelector('#artPreview');
          await page.click('#useArt');
          await page.waitForFunction(side=>side==='back'?!!state.back:!state.demo,t);
        }
        assert.equal(count,5);
        console.log('Browser applied both image modes');
      }finally{await b.close()}
    }
    console.log('Mock image service passed. No external requests.');
  }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
