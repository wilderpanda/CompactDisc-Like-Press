'use strict';
// Loopback-only, same-origin image generation. No keys or prompts are logged or persisted.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const resources=['index.html','assets/afterglow.png','assets/mark.svg','src/style.css',
  'src/icons.js','src/geometry.js','src/render.js','src/files.js','src/app.js','src/ai.js'];
const types={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',svg:'image/svg+xml'};
function createService({key=process.env.OPENAI_API_KEY,model=process.env.OPENAI_IMAGE_MODEL||'gpt-image-2.5-flare',send=fetch}={}){
  let pending=false;
  return http.createServer(async(req,res)=>{
    const host='127.0.0.1:'+req.socket.localPort;
    const respond=(code,data,type='application/json')=>{
      res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY'});
      res.end(data);
    };
    const fail=(code,error)=>respond(code,JSON.stringify({error}));
    if(req.headers.host!==host)return fail(403,'请从本机服务地址访问。');
    if(req.method==='GET'){
      const name=req.url==='/'?'index.html':req.url.slice(1);
      if(!resources.includes(name))return fail(404,'无此资源');
      try{
        let content=fs.readFileSync(path.join(__dirname,name));
        if(name==='index.html')content=content.toString().replace('<html lang=', '<html data-image-api="'+(key?'ready':'missing')+'" lang=');
        return respond(200,content,types[name.split('.').pop()]);
      }catch{return fail(500,'本地文件缺失，请检查完整安装包。')}
    }
    if(req.method!=='POST'||req.url!=='/api/image')return fail(404,'无此接口');
    if(req.headers.origin!=='http://'+host||req.headers['x-discpress']!=='1'||req.headers['content-type']!=='application/json')return fail(403,'请求来源无效。');
    if(!key)return fail(503,'本机未配置 OpenAI API 密钥。');
    if(pending)return fail(429,'已有图片正在生成，请稍后再试。');
    pending=true;
    try{
      let size=0;
      const chunks=[];
      for await(const chunk of req){
        size+=chunk.length;
        if(size>16*1024*1024)return fail(413,'参考图过大。');
        chunks.push(chunk);
      }
      let input;
      try{input=JSON.parse(Buffer.concat(chunks))}catch{return fail(400,'请求格式错误。')}
      if(typeof input?.prompt!=='string'||!input.prompt.trim()||input.prompt.length>2400)return fail(400,'请检查提示词。');
      const headers={Authorization:'Bearer '+key};
      const params={model,prompt:input.prompt,size:'1024x1024',output_format:'png'};
      let endpoint='generations',body;
      if(input.reference!==undefined){
        if(typeof input.reference!=='string'||!input.reference.startsWith('iVBORw0KGgo'))return fail(400,'参考图应为 PNG。');
        const image=Buffer.from(input.reference,'base64');
        body=new FormData();
        for(const [k,v] of Object.entries(params))body.append(k,v);
        body.append('image[]',new Blob([image],{type:'image/png'}),'cover.png');
        endpoint='edits';
      }else{headers['Content-Type']='application/json';body=JSON.stringify(params)}
      const upstream=await send('https://api.openai.com/v1/images/'+endpoint,{
        method:'POST',headers,body,signal:AbortSignal.timeout(180000),redirect:'error'
      });
      if(!upstream.ok){
        const messages={400:'请检查提示词、参考图和模型参数。',401:'请检查本机 API 密钥。',403:'请核对项目的模型访问权限。',429:'请检查 API 额度或稍后重试。'};
        return fail(upstream.status,messages[upstream.status]||'上游服务暂不可用，请检查模型配置。');
      }
      const encoded=(await upstream.json()).data?.[0]?.b64_json;
      if(typeof encoded!=='string'||!encoded.startsWith('iVBORw0KGgo'))return fail(502,'平台没有返回有效的 PNG。');
      respond(200,Buffer.from(encoded,'base64'),'image/png');
    }catch(e){
      fail(502,e.name==='TimeoutError'?'等待超时，请先确认 API 用量。':'无法连接 OpenAI，请检查网络。');
    }finally{pending=false}
  });
}
module.exports={createService};
if(require.main===module){
  const service=createService();
  service.on('error',err=>{console.error('本机服务启动失败',err.code);process.exitCode=1});
  service.listen(47831,'127.0.0.1',()=>console.log('DiscPress  http://127.0.0.1:47831/  ·  API '+(process.env.OPENAI_API_KEY?'已配置，调用可能计费':'未配置')+'  ·  Ctrl+C 停止服务'));
}
