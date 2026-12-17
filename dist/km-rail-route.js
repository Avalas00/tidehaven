export const station={x:-8.4,z:44.8,width:9.0,platformX:1.81,platformY:.72,platformZ:43,platformHalf:16.8,terminalZ:46.5};
export const bay={x:2.55,z:-63.5,platformY:.72};
export const coastWalkX=21.30;
export const serviceCycle=64;
const clip=t=>Math.max(0,Math.min(1,t));
const ease=t=>{ t=clip(t);return t*t*(3-2*t); };
export function railService(t){
 const p=((t%serviceCycle)+serviceCycle)%serviceCycle;
 const stop=p<11?'station':p>=34&&p<40?'bay':null;
 const z=p<11?station.terminalZ:p<34?station.terminalZ+(bay.z-station.terminalZ)*ease((p-11)/23):p<40?bay.z:bay.z+(station.terminalZ-bay.z)*ease((p-40)/24);
 const dwell=stop==='station'?p:stop==='bay'?p-34:0, length=stop==='station'?11:6;
 const door=stop?Math.min(clip(dwell*1.7),clip((length-dwell)*1.8)):0;
 const closed=Math.abs(z-6.03)<23.5;
 const drop=clip((25.4-Math.abs(z-6.03))/2.2);
 return {p,z,stop,door,closed,drop,train:true,direction:p>=40?'江之島方向':p<34?'濱海展望台方向':'停靠展望台'};
}
export const stationWait=t=>{const p=railService(t).p;return p<11?0:serviceCycle-p;};
export function platformLevel(x,z){
 if(x>-.82&&x<4.37&&Math.abs(z-station.platformZ)<station.platformHalf){
  if(x<.63)return station.platformY*clip((x+.82)/1.45);
  return station.platformY;
 }
 if(x>1.15&&x<4.35&&z<-56&&z>-71)return station.platformY;
 if(x>10.55&&x<12.80&&Math.abs(z-station.platformZ)<station.platformHalf)return .69;
 return 0;
}
