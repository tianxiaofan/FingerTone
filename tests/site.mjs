import fs from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
test('all five tools linked directly; local files exist and every tool returns home',()=>{
 const read=n=>fs.readFileSync('dist/'+n,'utf8')
 const names=['notes','metro','tuner','scales','qingtian'].map(x=>x+'.html')
 const links=html=>Array.from(html.matchAll(/(?:href|src)="([^"]+)"/g),m=>m[1])
 const home=links(read('index.html'))
 for(const name of names){
  assert(home.includes(name),name)
  assert(links(read(name)).includes('index.html'),name)
 }
 for(const name of ['index.html',...names]){
  for(const url of links(read(name))){
    if(url.startsWith('#'))continue
    assert(!url.includes('://')&&!url.startsWith('/')&&!url.includes('..'),url)
    const content=read(url.split('#')[0])
    if(url.endsWith('.js'))new vm.Script(content)
  }
 }
})
test('a new manual question never starts with a correct answer already shown',()=>{
 const elements=new Map()
 function byId(id){
  if(!elements.has(id))elements.set(id,{append(){},querySelector(){return null}})
  return elements.get(id)
 }
 let next
 const ctx=vm.createContext({byId,document:{createElement:()=>({setAttribute(){}})},
  micControl(){},clearTimeout(){},setTimeout(cb){next=cb;return 1}})
 for(const name of ['music','notes'])vm.runInContext(fs.readFileSync('dist/'+name+'.js','utf8'),ctx)
 vm.runInContext('answer(FT.hz(queue[0]),false)',ctx)
 assert.match(byId('result').textContent,/正确/)
 next()
 assert.match(byId('counter').textContent,/第 2 /)
 assert.doesNotMatch(byId('result').textContent,/正确/)
})
