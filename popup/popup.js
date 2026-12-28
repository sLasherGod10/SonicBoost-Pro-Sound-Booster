const $=id=>document.getElementById(id);
const FREQ=['31','62','125','250','500','1k','2k','4k','8k','16k'];
const MODES={
standard:['◎','Standard','Amplification only.',[0,0,0,0,0,0,0,0,0,0]],
cinema:['▣','Cinema','Clearer dialogue with balanced bass.',[3,3,2,0,0,2,3,2,0,0]],
music:['♫','Music','Gentle bass and treble lift.',[3,3,2,0,-1,0,1,2,3,3]],
bass:['▼','Bass Boost','Stronger low frequencies.',[6,6,5,3,0,0,0,0,0,0]],
voice:['❝','Voice','Speech for lectures and podcasts.',[-4,-3,-2,0,2,4,4,3,0,-2]],
night:['☾','Night','Compresses loud and quiet sounds.',[0,0,0,0,0,1,2,1,0,0]],
gaming:['✦','Gaming','Light processing for detail.',[0,0,0,0,0,0,2,3,2,0]],
custom:['✎','Custom','Your own equalizer curve.',null]};
let active,tab,settings,sessions=[],opts={},dragging=false;

const ask=async m=>{
  const r=await chrome.runtime.sendMessage({...m,target:'sw'});
  if(r?.error)throw new Error(r.error);
  return r;
};
const fail=e=>$('msg').textContent=e.message;
const limit=()=>Math.min(opts.maxBoost,opts.highOk?600:300);
async function set(patch,save=true){
  $('msg').textContent='';
  Object.assign(settings,patch);render();
  try{await ask({type:'set',tab,patch,save});await refresh(false)}catch(e){fail(e);refresh().catch(fail)}
}
function volume(v,save=true){
  $('warn').hidden=!(v>limit()&&!opts.highOk&&opts.maxBoost>300);
  set({volume:Math.round(Math.max(0,Math.min(limit(),v))),muted:false},save);
}
function render(){
  const v=settings.volume;
  $('pct').textContent=settings.muted?'Muted':v+'%';
  $('slider').max=opts.maxBoost;$('slider').value=v;
  $('dial').style.setProperty('--p',v/600*300+'deg');
  $('dial').style.setProperty('--glow',8+v/15+'px');
  $('dial').setAttribute('aria-valuenow',v);$('dial').setAttribute('aria-valuemax',opts.maxBoost);
  $('mute').textContent=settings.muted?'Unmute':'Mute';
  for(const b of $('presets').children)b.disabled=+b.dataset.v>opts.maxBoost;
  for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.m===settings.mode);
  $('desc').textContent=MODES[settings.mode][2];
  [...$('eq').querySelectorAll('input')].forEach((el,i)=>{el.value=settings.eq[i];el.nextElementSibling.textContent=settings.eq[i]});
  for(const k of ['protect','safe','mono'])$(k).checked=settings[k];
  $('balance').value=settings.balance;
}
async function refresh(full=true){
  const r=await ask({type:'state',tab});
  sessions=r.list;
  if(full){settings=r.settings;render()}
  const s=r.session;
  $('status').textContent=!s?'Off':s.limiting?'Limiting peaks':s.clipping?'Clipping':s.audible?'Active':'Active, silent';
  $('status').className=s?'on':'';
  $('power').textContent=s?'Disable boost':'Enable boost';
  $('site').textContent=tab.id===active.id?'This tab':tab.title;
  mixer();
}
let drawn='';
function mixer(){
  const key=JSON.stringify(sessions.map(s=>[s.tabId,s.settings.volume,s.settings.muted,s.tabId===tab.id]));
  if(key===drawn)return;drawn=key;
  $('mixer').replaceChildren(...sessions.map(s=>{
    const row=document.createElement('div');row.className='tab';
    const add=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=()=>fn().catch(fail);row.append(b)};
    const t={id:s.tabId,title:s.title};
    const change=patch=>ask({type:'set',tab:t,patch,save:true}).then(()=>refresh(tab.id===t.id));
    add(`${s.title} (${s.settings.volume}%)`,()=>{tab=t;return refresh()});
    add(s.settings.muted?'Unmute':'Mute',()=>change({muted:!s.settings.muted}));
    add('100%',()=>change({volume:100,muted:false}));
    add('Stop',async()=>{await ask({type:'stop',tabId:s.tabId});await refresh()});
    return row;
  }));
  if(!sessions.length)$('mixer').textContent='No boosted tabs. Open a tab, then enable boost.';
}
(async()=>{
  [active]=await chrome.tabs.query({active:true,currentWindow:true});tab=active;
  opts={maxBoost:600,highOk:false,profiles:true,...await chrome.storage.local.get(['maxBoost','highOk','profiles','customEq'])};
  for(const v of [100,150,200,300,400,500,600]){
    const b=document.createElement('button');b.textContent=v+'%';b.dataset.v=v;b.onclick=()=>volume(v);$('presets').append(b);
  }
  for(const [k,[icon,name,,eq]] of Object.entries(MODES)){
    const b=document.createElement('button');b.dataset.m=k;b.innerHTML=`<span>${icon}</span>${name}`;
    b.onclick=()=>set({mode:k,eq:[...(eq??opts.customEq??settings.eq)]});$('modes').append(b);
  }
  FREQ.forEach((f,i)=>{
    const d=document.createElement('div');
    d.innerHTML=`<input type="range" min="-12" max="12" aria-label="${f} Hz gain in dB"><output></output><br><small>${f}</small>`;
    const el=d.firstChild,go=save=>{const eq=[...settings.eq];eq[i]=+el.value;set({eq,mode:'custom'},save)};
    el.oninput=()=>go(false);el.onchange=()=>go(true);$('eq').append(d);
  });
  $('maxBoost').value=opts.maxBoost;$('profiles').checked=opts.profiles;
  await refresh();
  $('slider').oninput=e=>volume(+e.target.value,false);
  $('slider').onchange=e=>volume(+e.target.value);
  const dial=$('dial');
  const drag=e=>{
    const r=dial.getBoundingClientRect();
    let a=Math.atan2(e.clientX-r.x-r.width/2,r.y+r.height/2-e.clientY)*180/Math.PI;
    if(Math.abs(a)<=150)volume((a+150)/300*600,false);
  };
  dial.onpointerdown=e=>{dragging=true;dial.setPointerCapture(e.pointerId)};
  dial.onpointermove=e=>{if(dragging)drag(e)};
  dial.onpointerup=e=>{dragging=false;drag(e);volume(settings.volume)};
  dial.onwheel=e=>{e.preventDefault();volume(settings.volume-Math.sign(e.deltaY)*5)};
  dial.onkeydown=e=>{
    const d={ArrowUp:5,ArrowRight:5,ArrowDown:-5,ArrowLeft:-5}[e.key];
    if(d){e.preventDefault();volume(settings.volume+d)}
  };
  $('mute').onclick=()=>set({muted:!settings.muted});
  $('reset').onclick=()=>volume(100);
  $('power').onclick=async()=>{
    if(sessions.some(s=>s.tabId===tab.id)){await ask({type:'stop',tabId:tab.id}).catch(fail);refresh().catch(fail)}
    else set({volume:Math.min(settings.volume,limit())},false);
  };
  $('allow').onclick=()=>{opts.highOk=true;chrome.storage.local.set({highOk:true});$('warn').hidden=true};
  for(const k of ['protect','safe','mono'])$(k).onchange=e=>set({[k]:e.target.checked});
  $('balance').onchange=e=>set({balance:+e.target.value});
  $('flat').onclick=()=>set({mode:'standard',eq:Array(10).fill(0)});
  $('saveEq').onclick=()=>{opts.customEq=[...settings.eq];chrome.storage.local.set({customEq:opts.customEq});set({mode:'custom'})};
  $('maxBoost').onchange=e=>{opts.maxBoost=+e.target.value;chrome.storage.local.set({maxBoost:opts.maxBoost});settings.volume>limit()?volume(limit()):render()};
  $('profiles').onchange=e=>chrome.storage.local.set({profiles:e.target.checked});
  $('stopAll').onclick=()=>ask({type:'stopAll'}).then(()=>refresh()).catch(fail);
  setInterval(()=>refresh(false).catch(fail),1000); // only runs while the popup is open
})().catch(fail);
