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
const work=action=>call({op:"work",action})
await work({kind:"save",id:null,title:"Smoke task",project:"Test",priority:"High",due:1,remind:null})
if((await window.assistant.call({op:"work",action:{kind:"remove",id:1}})).ok)return false
if((await window.assistant.call({op:"work",action:{kind:"tick",now:1}})).ok)return false
if(!(await work({kind:"agent",agent:"Productivity",goal:"check deadlines",url:"",ai:false})).includes("Smoke task"))return false
await work({kind:"schedule",id:null,next:1,days:7,topic:"Report",goal:"Weekly",url:""})
if((await work({kind:"list",search:"",offset:0})).schedules.length!==1)return false
for(const name of ['Chat','History','Memory','Voice','Profile','Settings','API Usage','System Health',"Tasks","Google","Agents","Library","Tools","Schedules","Reports","Backup",'Dashboard']){
const b=[...document.querySelectorAll('aside button')].find(n=>n.innerText===name)
b.click();await wait()
if(document.querySelector('header h1')?.innerText!==name)throw Error(name)
if(name==="Reports"&&!document.body.innerText.includes("Collect sources"))return false
if(name==="Backup"&&(await window.assistant.call({op:"work",action:{kind:"restore"}})).ok)return false
if(name==="Voice")document.querySelector('header button').click()
if(name==="Tasks"&&!document.body.innerText.includes("Smoke task"))return false
}
document.querySelector('.wide').click();await wait()
return document.body.innerText.includes('Synthetic reply')
})()`);
  assert.equal(result, true);
}
