import type { WebContents } from "electron";
import assert from "node:assert/strict";
export async function runSmoke(wc: WebContents) {
  const result = await wc.executeJavaScript(`(async()=>{
const wait=()=>new Promise(r=>setTimeout(r,80))
for(let i=0;i<50&&!document.querySelector('aside');i++)await wait()
if(window.require||window.process||!document.querySelector('aside'))return false
const call=async a=>{const r=await window.assistant.call(a);if(!r.ok)throw Error(r.error);return r.value}
if((await window.assistant.call({op:'shell'})).ok)return false
const query={id:null,page:0,memoryPage:0,older:0,search:'',archive:false}
const state=await call({op:'read',query})
if(state.secure||state.counts.chats)return false
await call({op:'configure',value:{...state.config,model:'fixture',verified:true}})
document.querySelector('aside button').click()
await wait()
const field=document.querySelector('textarea')
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,'Mock question')
field.dispatchEvent(new Event('input',{bubbles:true}))
await wait()
document.querySelector('.composer button').click()
for(let i=0;i<50&&!document.querySelector('article.assistant p');i++)await wait()
if(!document.querySelector('article.assistant p'))throw Error('composer')
query.id=(await call({op:'read',query})).chats[0].id
if((await window.assistant.call({op:'microphone'})).ok)throw Error('microphone')
if((await window.assistant.call({op:'key'})).ok)throw Error('key')
await call({op:'remember',id:null,body:'Mock memory',approved:true,kind:'Fact'})
const snapshot=await call({op:'read',query})
if(!snapshot.messages[1].content.includes('Synthetic reply')||snapshot.memories.length!==1)return false
for(const name of ['Chat','History','Memory','Voice','Profile','Settings','API Usage','System Health','Dashboard']){
const b=[...document.querySelectorAll('aside button')].find(n=>n.innerText===name)
b.click();await wait()
if(document.querySelector('header h1')?.innerText!==name)throw Error(name)
}
document.querySelector('.wide').click();await wait()
return document.body.innerText.includes('Synthetic reply')
})()`);
  assert.equal(result, true);
}
