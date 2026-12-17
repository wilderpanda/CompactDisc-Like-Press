const {chromium}=require('playwright');
const path=require('node:path'), assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const out=process.argv[2]||'test-output';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME||undefined,chromiumSandbox:true});
  try{
    const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e)});
    page.on('console',e=>{if(e.type()==='error')console.error(e.text())});
    page.setDefaultTimeout(10000);
    // Use an isolated simulated project origin to verify relative paths without a server.
    if(process.env.TEST_URL==='https://pages.test/DiscPress/'){
      await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!=='https://pages.test'||!url.pathname.startsWith('/DiscPress/'))return route.abort();
        const file=url.pathname.slice('/DiscPress/'.length)||'index.html';
        if(!/^(index\.html|(?:assets|src)\/[a-z0-9.-]+)$/i.test(file))return route.abort();
        return route.fulfill({path:path.resolve(file)});
      });
    }
    await page.goto(process.env.TEST_URL||pathToFileURL(path.resolve('DiscPress-offline.html')).href);
    await page.waitForSelector('#checks div');
    const shot=n=>page.screenshot({path:path.join(out,n+'.png'),fullPage:true});
    const click=id=>page.locator('#'+id).click();
    await shot('desktop');
    await page.click('[data-face="back"]');await shot('rear');
    assert((await page.locator('#backMode').textContent()).includes('自动'));
    await click('ai');await shot('art');
    await page.evaluate(async()=>{
      const file=new File([await (await fetch(document.querySelector('.brand img').src)).blob()],'icon.svg',{type:'image/svg+xml'});
      const data=new DataTransfer(); data.items.add(file);
      document.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:data}));
    });
    await page.waitForFunction(()=>document.querySelector('#artStatus').textContent.includes('PNG'));
    await page.evaluate(async()=>{
      const file=new File([await png(flatCover(state))],'pasted.png',{type:'image/png'});
      const data=new DataTransfer(); data.items.add(file);
      document.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:data}));
    });
    await page.waitForSelector('#artPreview');
    await page.setInputFiles('#artInput',path.resolve('assets/afterglow.png'));
    await page.waitForFunction(()=>document.querySelector('#artStatus').textContent.includes('1254'));
    await click('useArt');
    await page.waitForFunction(()=>state.back?.name.includes('AI-封底'));
    await click('adjust');await click('applyCrop');
    await click('autoBack');
    assert(await page.evaluate(()=>!state.back));
    await page.click('[data-face="front"]');
    await page.click('[data-size="50"]');
    assert((await page.locator('#spec').innerText()).includes('44'));
    await click('reset');
    await click('plus');assert.equal(await page.locator('#scale').innerText(),'120%');
    await click('fit');await click('expand');await click('expand');
    console.log(await page.locator('#checks').innerText());
    for(const v of ['parts','layout','mock']){await page.click('[data-view='+v+']');if(v!=='mock')await shot(v);
      if(v==='layout')for(const sep of ['white','cut','color','all']){
        await page.click('[data-sep='+sep+']');assert.equal(await page.locator('[data-sep='+sep+']').getAttribute('aria-pressed'),'true')
      }}
    await click('confirm');await shot('proof');assert(await page.isVisible('#backProof'));
    assert(await page.locator('#export').isDisabled());
    await click('accept');
    const download=page.waitForEvent('download',{timeout:60000});
    await click('export');
    const job=await download;await job.saveAs(path.join(out,'sample.zip'));console.log('Saved',job.suggestedFilename());
    await click('close');
    await page.setViewportSize({width:390,height:844});await shot('mobile');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const upload=payload=>page.setInputFiles('#file',payload);
    await upload({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('bad')});
    assert((await page.locator('#toast').textContent()).includes('不符'));
    const image=await page.evaluate(()=>{const c=canvas(110,80);const ctx=c.getContext('2d');ctx.fillRect(0,0,50,80);return c.toDataURL()});
    await upload({name:'tiny.png',mimeType:'image/png',buffer:Buffer.from(image.split(',')[1],'base64')});
    await page.waitForFunction(()=>document.getElementById('status').textContent==='无法导出');
    await click('confirm');assert(!await page.locator('dialog').isVisible());
    const transparent=await page.evaluate(()=>canvas(200,200).toDataURL());
    await upload({name:'empty.png',mimeType:'image/png',buffer:Buffer.from(transparent.split(',')[1],'base64')});
    await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('没有可见内容'));
    assert.equal(await page.locator('#filename').textContent(),'tiny.png');
    await upload(path.resolve('assets/afterglow.png'));
    await page.waitForFunction(()=>document.getElementById('filename').textContent==='afterglow.png');
    assert.equal(await page.inputValue('#title'),'');
    await click('adjust');await click('contain');await shot('crop');await click('applyCrop');
    await click('customize');
    await page.fill('input[name=disc]','70');await page.click('#params .primary');assert(await page.locator('#constraint.error').isVisible());
    await page.fill('input[name=disc]','50');await page.selectOption('select[name=dpi]','300');
    await page.click('#params .primary');
    await page.fill('#title','天空 · Sunset');
    await page.click('[data-face="back"]');
    await upload({name:'tiny.png',mimeType:'image/png',buffer:Buffer.from(image.split(',')[1],'base64')});
    await page.waitForFunction(()=>preflight(state).block.includes('封底'));
    await upload(path.resolve('assets/afterglow.png'));
    await page.waitForFunction(()=>state.back?.name==='afterglow.png');
    await shot('mobile-back');
    await click('confirm');await click('accept');
    const download2=page.waitForEvent('download',{timeout:60000});
    await click('export');await (await download2).saveAs(path.join(out,'custom.zip'));
    await click('close');
    await click('customize');await page.uncheck('#duplex');await page.click('#params .primary');
    await click('confirm');assert(!await page.isVisible('#backProof'));await click('accept');
    const single=page.waitForEvent('download',{timeout:60000});
    await click('export');await (await single).saveAs(path.join(out,'single.zip'));
    assert.equal(errors.length,0);
    console.log('PASS');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
