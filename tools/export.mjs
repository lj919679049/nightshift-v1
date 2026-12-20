// Embed the local module graph and texture without starting a server.
import fs from 'node:fs'
import {posix as path} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const read=file=>fs.readFileSync(file,'utf8')
const url=(type,data)=>'data:'+type+';base64,'+Buffer.from(data).toString('base64')
const imports={}
const asset=url('image/png',fs.readFileSync('assets/bay.png'))
for(const dir of ['lib','src']){
  for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))){
    const source=read(dir+'/'+file)
      .replace(/\bfrom\s*(['"])(\.[^'"]+)\1/g,(_,q,id)=>'from "ns/'+path.join(dir,id)+'"')
      .replaceAll('assets/bay.png',asset)
    imports['ns/'+dir+'/'+file]=url('text/javascript',source)
  }
}
const html=read('index.html')
  .replace('<link rel="stylesheet" href="game.css">',()=>'<style>'+read('game.css')+'</style>')
  .replace('{"imports":{}}',()=>JSON.stringify({imports}))
  .replace('<script type="module" src="src/main.js"></script>','<script type="module">import "ns/src/main.js"</script>')
  .replace('</head>',()=>'<!--\n'+read('lib/LICENSE')+'-->\n</head>')
fs.writeFileSync('NIGHTSHIFT-霓虹夜驰.html',html)
console.log(Object.keys(imports).length+' modules, '+Buffer.byteLength(html)+' bytes')
