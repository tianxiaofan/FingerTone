// Run after node build.mjs. Only local assets; no CDN, fetch, or media imports.
import fs from 'node:fs'
const read=name=>fs.readFileSync('dist/'+name,'utf8')
const [id,out]=process.argv.slice(2)
if(!/^[a-z][a-z0-9-]*$/.test(id)||!out)throw Error('usage: node tools/offline.mjs song-id destination.html')
const script=file=>'<script>'+read(file).replaceAll(/<\/script/gi,'<\\/script')+'</script>'
let html=read(id+'.html').replace('href="index.html"','href="#score"')
for(const name of ['credits.txt','COPYING.txt','notes.c']){
 const data=Buffer.from(read(name)).toString('base64')
 html=html.replace('href="'+name+'"','download="'+name+'" href="data:text/plain;base64,'+data+'"')
}
const banks=Object.values(JSON.parse(fs.readFileSync('src/samples.json'))).flat()
html=html.replace('<script src="practice.js"></script>',()=>[...banks,'practice.js'].map(script).join('\n'))
fs.writeFileSync(out,html,{flag:'wx'})
