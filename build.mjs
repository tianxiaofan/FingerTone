import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {compile} from './src/song/score.mjs'
const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fill=(s,vars)=>s.replace(/__([A-Z]+)__/g,(_,key)=>vars[key])
export function generate(songs){
 const names=new Set(['index','notes','metro','scales','tuner','qa'])
 const pages={},categories=new Map()
 for(const s of songs){
  if(!/^[a-z][a-z0-9-]*$/.test(s.id)||!s.id||names.has(s.id)||!s.title||!s.category||!s.artist)throw Error('歌曲信息或地址有误：'+s.id)
  names.add(s.id)
  const bars=compile(s)
  const v={TITLE:esc(s.title),ARTIST:esc(s.artist),ID:s.id,CATEGORY:esc(s.category),COUNT:bars.length,BEATS:s.beats,
   JSON:JSON.stringify(s).replaceAll('<','\\u003c')}
  pages[s.id+'.html']=fill(read('src/song/template.html'),v)
  if(!categories.has(s.category))categories.set(s.category,[])
  categories.get(s.category).push(v)
 }
 let library='',first=true
 for(const [cat,list] of categories){
  if(!first)library+='<h2>'+esc(cat)+'</h2>'
  for(const v of list){
   library+=first?fill(read('src/hero.html'),v):
    fill('<a class="entry song" href="__ID__.html"><div><h3>__TITLE__</h3><p>__ARTIST__ · __COUNT__ 小节 · __BEATS__/4 拍</p></div><span data-song="__ID__">开始跟练</span></a>',v)
   first=false
  }
 }
 pages['index.html']=fill(read('src/home.html'),{LIBRARY:library})
 const assets=JSON.parse(read('src/samples.json'))
 for(const file of Object.values(assets).flat())if(!fs.existsSync(new URL('dist/'+file,import.meta.url)))throw Error('缺少音色：'+file)
 pages['practice.js']="'use strict';\nconst ftAssets="+JSON.stringify(assets)+";\n"+['score','sheet','transport','sound','player'].map(n=>read('src/song/'+n+'.mjs')
   .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
 return pages
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const songs=fs.readdirSync('songs').filter(f=>f.endsWith('.json')).sort().map(f=>JSON.parse(read('songs/'+f)))
 if(!songs.length)throw Error('没有找到曲谱')
 const pages=generate(songs)
 for(const [file,html] of Object.entries(pages))fs.writeFileSync('dist/'+file,html)
 console.log('生成',songs.length,'首独立曲谱')
}
