const FREQ=[31,62,125,250,500,1000,2000,4000,8000,16000];
const sessions=new Map();

// Linear up to 0.8, then a soft knee that never exceeds 0.98.
const CURVE=Float32Array.from({length:4097},(_,i)=>{
  const x=i/2048-1,a=Math.abs(x);
  return Math.sign(x)*(a<=.8?a:.8+.18*Math.tanh((a-.8)/.18));
});

async function start({tabId,streamId,host,title,settings}){
  let stream,ctx;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:streamId}},video:false});
    ctx=new AudioContext({latencyHint:'playback'});
    await ctx.resume();
    if(ctx.state!=='running')throw new Error('The audio engine stayed suspended.');
    const n={
      source:ctx.createMediaStreamSource(stream),
      pre:ctx.createGain(),
      eq:FREQ.map((f,i)=>new BiquadFilterNode(ctx,{type:i===0?'lowshelf':i===9?'highshelf':'peaking',frequency:f,Q:1.4})),
      gain:ctx.createGain(),
      night:new DynamicsCompressorNode(ctx,{threshold:-35,ratio:6,knee:12,attack:.01,release:.3}),
      mono:new GainNode(ctx,{channelCount:1,channelCountMode:'explicit'}),
      pan:ctx.createStereoPanner(),
      limit:new DynamicsCompressorNode(ctx,{threshold:-3,ratio:20,knee:0,attack:.002,release:.15}),
      meter:ctx.createAnalyser(),
      clip:new WaveShaperNode(ctx,{curve:CURVE})
    };
    const s={tabId,host,title,settings,ctx,stream,n,route:''};
    sessions.set(tabId,s);
    update(s);
    stream.getAudioTracks()[0].onended=()=>stop(tabId);
    ctx.onstatechange=()=>{if(ctx.state==='suspended')ctx.resume().catch(()=>stop(tabId))};
    return s;
  }catch(e){
    stream?.getTracks().forEach(t=>t.stop());
    await ctx?.close();
    sessions.delete(tabId);
    throw new Error('Capture failed, normal playback restored. '+e.message);
  }
}
function update(s){
  const {n,ctx,settings:o}=s,t=ctx.currentTime;
  const ramp=(p,v)=>p.setTargetAtTime(v,t,.08);
  const eqOn=!o.safe&&o.eq.some(v=>v);
  const night=!o.safe&&o.mode==='night';
  ramp(n.gain.gain,o.muted?0:o.volume/100);
  n.eq.forEach((f,i)=>ramp(f.gain,o.eq[i]));
  ramp(n.pre.gain,eqOn?10**(-Math.max(0,...o.eq)/40):1);
  ramp(n.pan.pan,o.safe?0:o.balance);
  const route=[eqOn,night,!o.safe&&o.mono,!o.safe&&o.balance!==0,o.protect].join();
  if(route===s.route)return; // rewire only when the path changes
  s.route=route;
  Object.values(n).flat().forEach(x=>x.disconnect());
  const chain=[n.source,...(eqOn?[n.pre,...n.eq]:[]),n.gain,
    ...(night?[n.night]:[]),...(!o.safe&&o.mono?[n.mono]:[]),...(!o.safe&&o.balance?[n.pan]:[]),
    ...(o.protect?[n.limit]:[]),n.meter,...(o.protect?[n.clip]:[]),ctx.destination];
  chain.reduce((a,b)=>(a.connect(b),b));
}
async function stop(tabId){
  const s=sessions.get(tabId);
  if(!s)return;
  sessions.delete(tabId);
  s.ctx.onstatechange=null;
  s.stream.getTracks().forEach(t=>t.stop());
  await s.ctx.close();
}
function view(s){
  const data=new Float32Array(s.n.meter.fftSize);
  s.n.meter.getFloatTimeDomainData(data);
  const peak=data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  return {tabId:s.tabId,host:s.host,title:s.title,settings:s.settings,
    audible:peak>.001,limiting:s.settings.protect&&(s.n.limit.reduction<-1||peak>.8),clipping:!s.settings.protect&&peak>=.99};
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m.target!=='off'||sender.id!==chrome.runtime.id)return;
  (async()=>{
    if(m.type==='list')return {sessions:[...sessions.values()].map(view)};
    if(m.type==='start')return {session:view(await start(m))};
    if(m.type==='update'){
      const s=sessions.get(m.tabId);
      if(!s)throw new Error('This tab is no longer boosted.');
      Object.assign(s.settings,m.patch);update(s);return {session:view(s)};
    }
    if(m.type==='stop')await stop(m.tabId);
    if(m.type==='stopAll')await Promise.all([...sessions.keys()].map(stop));
    return {};
  })().then(reply,e=>reply({error:e.message}));
  return true;
});
