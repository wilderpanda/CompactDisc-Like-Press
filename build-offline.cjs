// node build-offline.cjs [output.html]   (Node.js 18+, no packages)
const fs=require('node:fs'),path=require('node:path');
const read=(name,encoding='utf8')=>fs.readFileSync(path.join(__dirname,name),encoding);
const art='data:image/png;base64,'+read('assets/afterglow.png','base64');
const svg='data:image/svg+xml;base64,'+read('assets/mark.svg','base64');
const html=read('index.html').replaceAll('assets/mark.svg',svg)
  .replace('<link rel="stylesheet" href="src/style.css">',()=>'<style>'+read('src/style.css')+'</style>')
  .replace(/<script src="(src\/[^"]+)"><\/script>/g,(_,name)=>'<script>\n'+(name==='src/app.js'?'window.DEMO_IMAGE="'+art+'";\n':'')+read(name)+'\n</script>')
  .replace('</body>',()=>'<!--\n'+read('assets/LUCIDE-LICENSE.txt')+'\n-->\n</body>');
fs.writeFileSync(process.argv[2]||'DiscPress-offline.html',html);
