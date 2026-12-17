import {bay,station,coastWalkX} from './km-rail-route.js';

export const benches=Object.freeze([-55,-23.2,23,54].map((z,i)=>Object.freeze({
 x:21.88,z,eye:1.13,aim:-Math.PI/2-.12,name:['北灣長椅','潮音長椅','七里看海席','南端長椅'][i]
})));
export const shoreStart={x:coastWalkX,z:23.51,yaw:-1.74,pitch:-.045};
export const lookoutWalkZ=-51.7;
export const stationWalkZ=63.5;
export const railNames={station:'江之島站',bay:'濱海展望台'};
export const outbound=stop=>stop==='station'?'bay':'station';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function closestBench(x,z,limit=1.85){
 let best=null;
 for(const b of benches){
  const d=Math.hypot(x-b.x,z-b.z);
  if(d<=limit){limit=d;best=b;}
 }
 return best;
}
export function benchStep(seated,current){
 return seated?{seated:null,x:seated.x-.79,z:seated.z}:current?{seated:current,x:current.x+.041,z:current.z}:null;
}
// The train extends from 18.1 m behind its lead origin to 6 m ahead.
// Give the crossing an additional 8.3 m clearance at each end.
export function lookoutSafe(rail){
 return !rail||(rail.stop==='bay'&&rail.p<37)||rail.z+14.3<lookoutWalkZ||rail.z-26.4>lookoutWalkZ;
}
export function lookoutRamp(x,z){
 if(!(x>1.15&&x<4.35&&z>=-56&&z<-52.8))return 0;
 return bay.platformY*clamp((-52.8-z)/3.2,0,1);
}
export function exitPath(stop,x,z){
 const edge=stop==='bay'?lookoutWalkZ:stationWalkZ,sideX=stop==='bay'?2.56:2.71;
 if(x>=8.01)return [[x,edge],[coastWalkX,edge]];
 return [[sideX,z],[sideX,edge],[coastWalkX,edge]];
}
export function platformAt(x,z){
 if(x>.29&&x<4.35&&Math.abs(z-station.platformZ)<station.platformHalf)return 'station';
 if(x>1.1&&x<4.35&&z<-56)return 'bay';
 return null;
}
