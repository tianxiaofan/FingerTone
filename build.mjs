import fs from 'node:fs'
const read=name=>fs.readFileSync('src/song/'+name,'utf8')
const code=['part','times','score','sheet','transport','sound','player']
 .map(n=>read(n+'.mjs').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const assets=Array.from({length:16},(_,i)=>{
 const path='audio/'+String(i).padStart(2,'0')+'.js'
 fs.accessSync('dist/'+path)
 return '<script src="'+path+'"></script>'
}).join('\n')
fs.writeFileSync('dist/qingtian.html',read('template.html').replace('__AUDIO__',assets).replace('__CODE__',()=>code))
