import {lookoutWalkZ} from './km-walk.js';
import {station,bay,coastWalkX} from './km-rail-route.js';
export const seaEdge=z=>45.1+2.3*Math.sin(z*.065)+1.4*Math.sin(z*.14);
export const slope=(x,z)=>-.69*Math.max(0,Math.min(1,(x-22)/(seaEdge(z)-22)));
export const railBand=[4.4,7.4], cycle=35, warnTime=8.9, enterTime=13, leaveTime=24.6;
export const shrine={x:-14.95,gate:-31.8,terrace:-40.2,front:-36.2,steps:10,tread:.4,rise:.112,width:8.45,back:-62.9};
export const shrineHall={id:'shrine',x:shrine.x,z:-56.85,w:9.34,h:7.35,d:6.1,yaw:0,base:1.235};
export const POI={
 station:{x:-20.65,z:station.z+.03,yaw:-Math.PI/2,label:'江ノ島駅前'},
 coast:{x:coastWalkX,z:23.51,yaw:-1.81,label:'湘南海岸步道'},
  shrine:{x:shrine.x,z:-24.95,yaw:0,label:'潮見神社'},
  crossing:{x:-18.9,z:.2,yaw:-1.58,label:'櫻潮平交道'},
  garden:{x:-26.1,z:-10.1,yaw:-1.68,label:'鏡池櫻庭'},
  beach:{x:seaEdge(17)-3.2,z:17,yaw:-1.635,label:'七里沙灘'},
};
export const pond={x:-13.7,z:-11.4,rx:6.55,rz:5.27};
export const houses=[
 {id:'ramen',x:-7.9,z:8.05,w:6.0,h:4.9,d:5.1,yaw:-Math.PI/2},
 {id:'house',x:-20.5,z:10.2,w:10.1,h:7,d:8.75,yaw:0},
 {id:'home',x:-32.1,z:9.4,w:9.5,h:6.5,d:8.2,yaw:.03},
 {id:'house',x:-8.35,z:-24.5,w:10.2,h:7.1,d:8.4,yaw:3.12},
 {id:'home',x:-21.7,z:-24.8,w:9.4,h:6.4,d:8.3,yaw:3.14},
 {id:'ramen',x:-30.5,z:-19,w:5.8,h:5.5,d:4.9,yaw:1.6},
 {id:'home',x:-33.1,z:-30.2,w:10.5,h:6.4,d:8.5,yaw:-.2},
 {id:'house',x:-8.9,z:26.7,w:9.0,h:6.6,d:8.2,yaw:.25},
 {id:'home',x:-19.5,z:31.5,w:9.2,h:5.95,d:8.0,yaw:.45},
 {id:'house',x:-39.2,z:22.7,w:9.6,h:6.5,d:8.7,yaw:.02},
];
export function shrineHeight(x,z){
 const dx=Math.abs(x-shrine.x);
 if(dx>shrine.width||z>=shrine.front||z<shrine.back)return 0;
 if(z<=shrine.terrace)return shrine.steps*shrine.rise;
 if(dx>2.55)return 0;
 return Math.min(shrine.steps,Math.floor((shrine.front-z)/shrine.tread)+1)*shrine.rise;
}
export const stateAt=t=>{
 const p=((t%cycle)+cycle)%cycle, closed=p>=warnTime&&p<leaveTime;
 return {p,closed,drop:p<warnTime?0:p<enterTime?Math.min(1,(p-warnTime)/1.5):p<leaveTime?1:Math.max(0,1-(p-leaveTime)/1.3), z:-113+(p-enterTime)*18, train:p>=enterTime&&p<leaveTime};
};
export function room(x,z,t,r=.3,railClosed=stateAt(t).closed,lookoutClear=false){
 if(x<-46+r||x>seaEdge(z)-1-r||z<-70+r||z>71-r)return false;
 if(((x-pond.x)/(pond.rx+r))**2+((z-pond.z)/(pond.rz+r))**2<1)return false;
 if(x>railBand[0]-r&&x<railBand[1]+r&&((Math.abs(z)>3.05-r||railClosed)&&Math.abs(z-63.5)>1.84-r&&(!lookoutClear||Math.abs(z-lookoutWalkZ)>1.52-r)))return false;
 const dx=Math.abs(x-shrine.x);
 if(z<-39.1&&z>-62.65&&Math.abs(dx-shrine.width)<.19+r)return false;
 if(z<=-39.86+r&&z>=-40.38-r&&dx>2.56-r&&dx<shrine.width+.25)return false;
 if(dx<4.1+r&&z<=-53.7+r&&z>=-59.4-r)return false;
 if(x>-8.0&&x<.35&&Math.abs(z-station.z)>3.15-r&&Math.abs(z-station.z)<5.7+r)return false;
 return houses.every(a=>Math.abs(x-a.x)>a.d*.41+r||Math.abs(z-a.z)>a.w*.43+r);
}
