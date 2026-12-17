// The standalone site never sends prompts or art. Only the same-origin local service
// sets data-image-api and holds an API key.
(()=>{
  let target='front',request,asset,url,seq=0;
  const online=document.documentElement.dataset.imageApi==='ready';
  const prompts={front:'',back:'',disc:''};
  const name=()=>target==='back'?'封底':target==='disc'?'CD 盘片':'封面';
  const rule=()=> '方形满版原创插画，不要文字、边框、水印、实体唱片、孔洞或产品样机。'+
    (target==='disc'?'用于独立 CD 盘片的圆形安全构图，关键细节不要靠边。'+(state?.p.bore?'中心孔位置不要放关键元素。':'不要画假中心孔，主体可居中。'):target==='front'?'重要主体靠近右侧三分线，给下方标题留空间。':'作为配套专辑封底，保留原场景色调，延伸环境与氛围，右侧边缘留出装饰条位置。');
  const prompt=()=>[$('prompt').value.trim(),rule()].filter(Boolean).join('\n');
  const status=text=>$('artStatus').textContent=text;
  function clear(){
    ++seq;
    if(url)URL.revokeObjectURL(url);
    url=null;asset=null;$('result').hidden=true;$('artPreview').removeAttribute('src');
  }
  function select(t){
    if(request)return;
    target=t;clear();status('');
    document.querySelectorAll('[data-target]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.target===target));
    $('prompt').value=prompts[t];$('promptRule').textContent=rule();
    $('prompt').placeholder=t==='front'?'例如，暮色海岸，橙红云层，复古唱片插画':t==='disc'?'例如，延续封面的蓝橙色调，画一簇浪花作为盘片主体':'例如，延续封面的海岸场景，切换到夜景与灯塔';
    $('useArt').textContent='应用到'+name();
    $('reference').checked=false;
    updateButton();
  }
  function updateButton(){
    $('generate').textContent=$('reference').checked?'发送封面与提示词，生成 1 张':'发送提示词并生成 1 张';
  }
  $('reference').onchange=updateButton;
  $('prompt').oninput=()=>{prompts[target]=$('prompt').value};
  $('ai').onclick=()=>{
    if(!state)return message('请先载入封面');
    select(face);dialog('art','AI 作图');
    $('aiControls').hidden=!online;
    if(online)$('aiInfo').textContent='通过本机服务调用 OpenAI，API 单独计费。默认仅发送上方提示词。勾选参考图后还会发送缩放至最长边 1536 px 以内的封面图。';
    else if(document.documentElement.dataset.imageApi==='missing')$('aiInfo').textContent='本机服务未配置 OPENAI_API_KEY。设置后重启服务，或使用上面的 ChatGPT 方式。';
  };
  document.querySelectorAll('[data-target]').forEach(b=>b.onclick=()=>select(b.dataset.target));
  function referenceCanvas(){
    const {img}=state,k=Math.min(1,1536/Math.max(img.width,img.height));
    const c=canvas(Math.max(1,k*img.width),Math.max(1,k*img.height));
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c;
  }
  $('copyCover').onclick=async()=>{
    const image=png(referenceCanvas());
    try{
      await navigator.clipboard.write([new ClipboardItem({'image/png':image})]);
      status('封面参考图已复制，可以粘贴到 ChatGPT。');
    }catch{
      save(await image,'Cover-reference.png');
      status('浏览器不支持复制图片，已为你下载参考图。');
    }
  };
  $('copyPrompt').onclick=async()=>{
    try{await navigator.clipboard.writeText(prompt());status('提示词已复制。可在 ChatGPT 中自行附上原图。')}
    catch{
      const box=document.createElement('textarea');
      box.value=prompt();$('art').append(box);box.select();
      if(document.execCommand('copy')){box.remove();status('提示词已复制。')}
      else status('请手动复制下方提示词。');
    }
  };
  async function show(file){
    if(!file)return;
    if(!['image/png','image/webp','image/jpeg'].includes(file.type)||file.size>30*1024*1024)
      return status('请选择 30 MB 以内的 PNG、JPG 或 WebP。');
    const candidate=new Image(),src=URL.createObjectURL(file),id=++seq;
    candidate.src=src;
    try{
      await candidate.decode();
      if(seq!==id){URL.revokeObjectURL(src);return}
      if(candidate.width*candidate.height>40000000||Math.max(candidate.width,candidate.height)>12000)throw Error();
      sampleImage(candidate);
      clear();asset=file;url=src;
      $('artPreview').src=src;$('result').hidden=false;
      status('候选'+name()+' · '+candidate.width+' × '+candidate.height+' px，确认后替换。');
      $('result').scrollIntoView({block:'nearest'});
    }catch{URL.revokeObjectURL(src);if(id===seq)status('图片无法读取、为空或超过像素限制，请重新导入。')}
  }
  $('artFile').onclick=()=>$('artInput').click();
  $('artInput').onchange=e=>{show(e.target.files[0]);e.target.value=''};
  document.addEventListener('paste',e=>{
    if(modal.open&&!$('art').hidden&&e.clipboardData.files.length){
      e.preventDefault();e.stopPropagation();
      if(!request)show(e.clipboardData.files[0]);
    }
  });
  $('saveArt').onclick=()=>save(asset,'DiscPress-'+target+'.'+asset.type.split('/')[1]);
  $('useArt').onclick=()=>{
    if(!asset||request)return;
    const file=new File([asset],'AI-'+name()+'.'+asset.type.split('/')[1],{type:asset.type});
    modal.close();load(file,target);
  };
  function busy(value){
    for(const el of $('art').querySelectorAll('button,textarea,input'))el.disabled=value;
    $('cancelAI').hidden=!value;$('cancelAI').disabled=false;
  }
  $('cancelAI').onclick=()=>request?.abort();
  modal.addEventListener('close',()=>{request?.abort();clear()});
  $('generate').onclick=async()=>{
    if(!online||request)return;
    if(!$('prompt').value.trim()&&!$('reference').checked)return status('请描述希望生成的画面。');
    const controller=new AbortController();
    request=controller;busy(true);status('生成中，请稍候。停止等待后服务商仍可能计费。');
    try{
      const body={prompt:prompt()};
      if($('reference').checked){
        body.reference=referenceCanvas().toDataURL('image/png').split(',')[1];
      }
      const response=await fetch('/api/image',{method:'POST',headers:{'Content-Type':'application/json','X-DiscPress':'1'},body:JSON.stringify(body),signal:controller.signal});
      if(!response.ok)throw Error((await response.json()).error||'生成失败');
      await show(await response.blob());
    }catch(err){
      status(controller.signal.aborted?'已停止等待，平台仍可能计费。':'未能生成图片。'+err.message);
    }finally{request=null;busy(false)}
  };
})();
