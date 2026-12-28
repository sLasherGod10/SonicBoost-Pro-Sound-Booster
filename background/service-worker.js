const DEFAULTS={volume:100,muted:false,mode:'standard',eq:Array(10).fill(0),safe:false,protect:true,balance:0,mono:false};
let creating, queue=Promise.resolve();

async function offscreen(){
  if((await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).length)return;
  creating??=chrome.offscreen.createDocument({url:'offscreen/offscreen.html',reasons:['USER_MEDIA'],justification:'Process captured tab audio'}).finally(()=>creating=null);
  await creating;
}
async function off(msg){
  await offscreen();
  const r=await chrome.runtime.sendMessage({...msg,target:'off'});
  if(r?.error)throw new Error(r.error);
  return r;
}
const hostOf=url=>{try{return new URL(url).hostname}catch{return ''}};
async function saved(host){
  const d=await chrome.storage.local.get(['profiles','site:'+host]);
  return {...DEFAULTS,...(d.profiles!==false&&host?d['site:'+host]:{})};
}
async function current(tabId){
  const list=(await off({type:'list'})).sessions;
  return {list,session:list.find(s=>s.tabId===tabId)};
}
async function apply(tab,patch,save=true){
  let {session}=await current(tab.id);
  if(!session){
    const host=hostOf(tab.url);
    const settings={...await saved(host),...patch};
    let streamId;
    try{streamId=await chrome.tabCapture.getMediaStreamId({targetTabId:tab.id})}
    catch(e){throw new Error('Chrome could not capture this tab. Open the popup on that tab and try again. Chrome pages cannot be boosted. ('+e.message+')')}
    session=(await off({type:'start',tabId:tab.id,streamId,host,title:tab.title||'Tab '+tab.id,settings})).session;
  }else session=(await off({type:'update',tabId:tab.id,patch})).session;
  if(save&&session.host&&(await chrome.storage.local.get('profiles')).profiles!==false)
    await chrome.storage.local.set({['site:'+session.host]:session.settings});
  return session;
}
async function handle(m){
  if(m.type==='state'){
    const {list,session}=await current(m.tab.id);
    return {list,session,settings:session?.settings??await saved(hostOf(m.tab.url))};
  }
  if(m.type==='set')return {session:await apply(m.tab,m.patch,m.save)};
  if(m.type==='stop')return off({type:'stop',tabId:m.tabId});
  if(m.type==='stopAll')return off({type:'stopAll'});
}
// Serialise changes so one tab is never captured twice.
const run=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p};

chrome.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m.target!=='sw'||sender.id!==chrome.runtime.id)return;
  run(()=>handle(m)).then(reply,e=>reply({error:e.message}));
  return true;
});
chrome.commands.onCommand.addListener((cmd,tab)=>run(async()=>{
  tab??=(await chrome.tabs.query({active:true,currentWindow:true}))[0];
  const {session}=await current(tab.id);
  const s=session?.settings??await saved(hostOf(tab.url));
  const {maxBoost=600,highOk=false}=await chrome.storage.local.get(['maxBoost','highOk']);
  const max=Math.min(maxBoost,highOk?600:300);
  const patch=cmd==='mute'?{muted:!s.muted}:cmd==='reset'?{volume:100,muted:false}:
    {volume:cmd==='up'?Math.max(s.volume,Math.min(max,s.volume+10)):Math.max(0,s.volume-10)};
  await apply(tab,patch);
}).catch(e=>console.warn(e.message)));
chrome.tabs.onRemoved.addListener(tabId=>run(async()=>{
  if((await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).length)await off({type:'stop',tabId});
}));
