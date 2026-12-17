// Original procedural sound. No recordings, requests, trackers or default autoplay.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const near=(d,r)=>Math.max(0,1-Math.abs(d)/r)**1.85;
const mix=(a,b,t)=>a+(b-a)*t;

export function soundTargets({world,t=0,shore=40,speed=0,traffic=45,train=75,rail=0,aboard=false,warning=false,signal=50,wind=0}={}){
 const wash=.53+.23*Math.sin(.93*t)+.16*Math.sin(1.61*t+.8)+.08*Math.cos(.52*t);
 return {surf:near(shore,world==='coast'?91:83)*(.10+wash*.20)*(aboard?.31:1),
  spray:near(shore,40)*(.018+.102*wash*wash)*(aboard?.13:1),
  breeze:(.016+.014*clamp(wind)+.012*wash)*(aboard?.35:1),
  road:near(traffic,36)*(.026+.011*Math.sin(t*1.64)),
  rail:(aboard?.13:near(train,45)*.13)*clamp(Math.abs(rail)/7.5),
  motor:speed===0?0:(.045+.075*clamp(Math.abs(speed)/18)),
  rpm:45+Math.abs(speed)*4.2,
  bell:warning?near(signal,32)*.13:0
 };
}
export function noisePCM(size,seed,a=.35,b=.65){
 const buf=new Float32Array(size);
 let y=0;
 for(let i=0;i<size;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;y=y*a+(seed/2147483648-1)*b;buf[i]=y;}
 const edge=Math.min(254,Math.floor(size/8));
 for(let i=0;i<edge;i++){const d=i/edge;buf[i]*=d;buf[size-i-1]*=d;}
 return buf;
}
export function createSound(world){
 const AC=globalThis.AudioContext??globalThis.webkitAudioContext;
 let ac=null, graph=null, reveal=false, muted=false, volume=.56, moving=0, nextFoot=0, lastNote=0, lastWheel=0, nextUpdate=0, lastDoor=false, lastStop=null;
 try{const data=JSON.parse(localStorage.getItem('tidehaven.sound.v1')??'{}');if(Number.isFinite(data.volume))volume=clamp(data.volume);muted=data.muted===true;}catch{}
 function save(){try{localStorage.setItem('tidehaven.sound.v1',JSON.stringify({volume,muted}));}catch{}}
 function level(node,gain,tau=.085){node.gain.setTargetAtTime(gain,ac.currentTime,tau);}
 function tone(freq,t,len,peak,type='sine',q=0,pan=0){
  if(!graph||!peak)return;
  const o=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner?.();
  o.type=type;o.frequency.value=freq;
  if(q)o.frequency.exponentialRampToValueAtTime(Math.max(18,q),t+len);
  g.gain.value=.00008;g.gain.setValueAtTime(.00008,t);g.gain.linearRampToValueAtTime(peak,t+.010);g.gain.exponentialRampToValueAtTime(.00008,t+len);
  o.connect(g);if(p){p.pan.value=pan;g.connect(p).connect(graph.compressor);}else g.connect(graph.compressor);o.start(t);o.stop(t+len+.015);
 }
 function create(){
  ac=new AC();
  const master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
  const compressor=ac.createDynamicsCompressor();compressor.threshold.value=-19;compressor.knee.value=18;compressor.ratio.value=4;compressor.connect(master);
  const wind=ac.createBuffer(2,Math.round(ac.sampleRate*3.72),ac.sampleRate);
  for(let i=0;i<2;i++)wind.getChannelData(i).set(noisePCM(wind.length,143829+i*21967,.52,.48));
  function layer(type,f,q,offset){
   const node=ac.createBufferSource();node.buffer=wind;node.loop=true;
   const filter=ac.createBiquadFilter(),g=ac.createGain();filter.type=type;filter.frequency.value=f;filter.Q.value=q;g.gain.value=0;
   node.connect(filter).connect(g).connect(compressor);node.start(0,offset);
   return {filter,g};
  }
  const surf=layer('lowpass',410,.67,.91),spray=layer('bandpass',1680,.55,.13),breeze=layer('bandpass',505,.6,1.61),road=layer('lowpass',260,.74,1.12),rail=layer('bandpass',216,.96,2.23);
  const eng=ac.createOscillator(),hum=ac.createOscillator(),lp=ac.createBiquadFilter(),motor=ac.createGain();
  eng.type='triangle';eng.frequency.value=45;hum.frequency.value=27;lp.type='lowpass';lp.frequency.value=260;motor.gain.value=0;
  eng.connect(lp);hum.connect(lp);lp.connect(motor).connect(compressor);eng.start();hum.start();
  graph={master,compressor,surf,spray,breeze,road,rail,eng,hum,motor};
 }
 const visible=()=>document.visibilityState!=='hidden';
 function sync(){
  if(!graph)return;
  level(graph.master,reveal&&visible()&&!muted?volume*.86:0,.045);
  if(reveal&&visible()&&!muted&&ac.state!=='running')ac.resume().catch(()=>{});
  // A live audio graph remains connected while muted so a user can unmute immediately.
 }
 function start(){
  reveal=true;
  if(!ac&&AC){try{create();}catch{ac?.close?.().catch(()=>{});ac=null;graph=null;}}
  sync();return !!graph;
 }
 function toggle(){muted=!muted;save();if(!muted&&reveal)start();else sync();}
 function set(v){volume=clamp(v);save();sync();}
 document.addEventListener('visibilitychange',sync);
 function update(s){
  if(!graph||!reveal||ac.state!=='running'||muted||!visible())return;
  const t=ac.currentTime;
  if(t<nextUpdate)return;
  nextUpdate=t+.04;
  const state=soundTargets({world,...s});
  level(graph.surf.g,state.surf);level(graph.spray.g,state.spray);level(graph.breeze.g,state.breeze);
  level(graph.road.g,state.road);level(graph.rail.g,state.rail);
  level(graph.motor,state.motor);graph.eng.frequency.setTargetAtTime(state.rpm,t,.11);graph.hum.frequency.setTargetAtTime(state.rpm*.49,t,.13);
  graph.surf.filter.frequency.setTargetAtTime(321+300*state.surf,t,.22);
  graph.rail.filter.frequency.setTargetAtTime(110+12*Math.min(16,Math.abs(s.rail??0)),t,.15);
  if(state.bell>.011&&t>lastNote){
   tone(724,t,.24,state.bell*.77,'sine',671,.26);
   tone(1106,t+.006,.14,state.bell*.27,'sine',1100,.26);lastNote=t+.57;
  }
  if(s.aboard&&Math.abs(s.rail??0)>1.4&&t>lastWheel){
   tone(122,t,.077,.102*clamp(Math.abs(s.rail)/10),'triangle',66);
   tone(87,t+.083,.10,.064,'triangle',44);
   lastWheel=t+mix(.89,.39,clamp(Math.abs(s.rail)/10));
  }
  const doors=!!s.door;
  if(s.aboard&&doors&&!lastDoor&&s.stop!==lastStop){
   tone(569,t,.28,.057,'sine');tone(787,t+.18,.33,.049,'sine');
   lastStop=s.stop;
  }
  lastDoor=doors;
  const walk=clamp(s.foot??0,0,7);moving=mix(moving,walk,.39);
  if(moving>.73&&t>nextFoot){
   tone(s.sand?89:124,t,.072,s.sand?.047:.066,'triangle',45,Math.sin(t*7.3)*.18);
   graph.spray.g.gain.setTargetAtTime(state.spray+(s.sand?.035:.022),t,.012);
   graph.spray.g.gain.setTargetAtTime(state.spray,t+.062,.047);
   nextFoot=t+(.61-.263*clamp(moving/5));
  }
 }
 return {start,toggle,set,update,get muted(){return muted;},get volume(){return volume;},get supported(){return !!AC;},get ready(){return !!graph;}};
}
export function attachSound(world,where){
 const a=createSound(world);
 const box=document.createElement('div');box.className='sound-box';
 const button=document.createElement('button');button.type='button';
 const control=document.createElement('input');control.type='range';control.min='0';control.max='100';control.value=String(Math.round(a.volume*100));control.setAttribute('aria-label','環境音量');
 const label=document.createElement('label');label.textContent='音量';label.append(control);
 box.append(button,label);where.append(box);
 function reflect(){
  button.textContent=a.supported?(a.muted?'取消靜音':'靜音'):'無音效';
  button.setAttribute('aria-pressed',String(a.muted));button.disabled=!a.supported;control.disabled=!a.supported;
  box.dataset.audio=a.ready?'ready':'idle';
 }
 button.addEventListener('click',()=>{a.toggle();reflect();});
 control.addEventListener('input',()=>a.set(Number(control.value)/100));reflect();
 return {start(){a.start();reflect();},update:a.update};
}
