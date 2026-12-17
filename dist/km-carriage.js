import * as T from './three.module.min.js';
import {batchStatic} from './km-rain.js';
import {GLTFLoader} from './km-GLTFLoader.js';
export const trainX=5.955, section=12.04;
export function buildCarriage({scene,GPU,cv,tex}){
 const group=new T.Group(),proxies=[], doors=[], replaceable=[];
 const geo=new T.BoxGeometry(1,1,1);
 const M=(color,roughness=.75,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const green=new T.MeshPhysicalMaterial({color:0x456d54,roughness:.33,metalness:.40,clearcoat:.82,clearcoatRoughness:.24});
 const cream=M(0xddc899,.51,.14), roof=M(0x67736f,.65,.29), iron=M(0x2f3a38,.60,.74), rubber=M(0x272d29,.81), nickel=M(0xa5a69d,.29,.61),
  floor=M(0x8c8878,.83), ceiling=M(0xd7ceaf,.78), wall=M(0xc6b28d,.84), frame=M(0x72756c,.41,.62), chestnut=M(0x704d39,.74), seat=M(0x69464a,.98);
 const warm=new T.MeshStandardMaterial({color:0xfff6db,emissive:0xffe2ac,emissiveIntensity:1.05}),red=new T.MeshStandardMaterial({color:0xa32924,emissive:0xea3f30,emissiveIntensity:.82});
 const glass=new T.MeshPhysicalMaterial({color:0x90b6c2,roughness:.065,metalness:.08,transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide,clearcoat:1,envMapIntensity:1.55});
 const fabric=cv(256,256,(g,w,h)=>{
  g.fillStyle='#79575a';g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=3){g.fillStyle=y%9?'#b0878224':'#34293060';g.fillRect(0,y,w,1);}
  for(let x=0;x<w;x+=4){g.fillStyle=x%12?'#bb9b9b2b':'#4a334433';g.fillRect(x,0,1,h);}
 });
 seat.map=tex(fabric);seat.bumpMap=seat.map;seat.bumpScale=.018;
 floor.map=tex(cv(512,1024,(g,w,h)=>{
  const ws=32;g.fillStyle='#7f5940';g.fillRect(0,0,w,h);
  for(let j=0;j<w/ws;j++){
   const x=j*ws,L=32+(j*33%17),t=(j*197)%416;
   g.fillStyle='hsl('+ (28+j%6) +' 27% '+L+'%)';g.fillRect(x+1,0,ws-1,h);
   g.fillStyle='#382f28';g.fillRect(x,0,1.4,h);
   g.fillStyle='#271f19';g.fillRect(x,t,ws,2);g.fillRect(x,t+459,ws,2);
   for(let i=0;i<60;i++){
    const f=(i*3.718+j*.93)%(ws-3),y=(i*91.7+j*35)%h,len=26+((i*71+j*14)%201);
    g.fillStyle=i%4===0?'rgba(237,200,141,.24)':'rgba(33,20,14,.24)';g.fillRect(x+2+f,y,.36+(i%3)*.19,len);
   }
  }
  for(let i=0;i<54;i++){
   const a=(i*48.83)%w,b=(i*i*13.71)%h;
   g.fillStyle='rgba(226,215,179,.18)';g.fillRect(a,b,6,1);
  }
 }));
 floor.bumpMap=floor.map;floor.bumpScale=.009;floor.roughness=.58;floor.userData.masonry=true;
 const postBox=(m,x,y,z,w,h,d,{pane=false,inside=false,parent=group, mover=null}={})=>{
  const o=new T.Mesh(geo,m);o.scale.set(w,h,d);o.position.set(x,y,z);
  o.receiveShadow=true;parent.add(o);
  if(!pane)proxies.push({geo:'box',x,y,z,w,h,d,ry:0,mat:m,interior:inside,mover});
  return o;
 };
 const post=(m,x,y,z,w,h,d,inside=false)=>postBox(m,x,y,z,w,h,d,{inside});
 const mount=(col,x,y,z,w,h,d)=>post(col,x,y,z,w,h,d,true);
 function pane(x,y,z,depth){if(GPU)postBox(glass,x,y,z,.024,.91,depth,{pane:true});}
 function plate(label,col='#225741'){
  return new T.MeshStandardMaterial({map:tex(cv(512,126,(g,w,h)=>{
   g.fillStyle=col;g.fillRect(0,0,w,h);g.strokeStyle='#b5a989';g.lineWidth=4;g.strokeRect(6,5,w-12,h-10);g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';g.font='600 52px sans-serif';g.fillText(label,w/2,h/2,w-25);
  })),roughness:.79,emissive:0xcbab73,emissiveIntensity:.15});
 }
 const coastPlate=plate('江ノ島　ENOSHIMA'), routePlate=plate('藤沢  ↔  鎌倉　　江ノ島電鉄','#62614b'), infoPlate=plate('海側  /  SEASIDE','#5f5641');
 for(const kz of [0,-section]){
  const base= trainX;
  post(iron,base,.431,kz,2.19,.33,11.59);post(green,base,.665,kz,2.46,.38,11.74);
  mount(floor,base,.832,kz,2.41,.109,11.75);
  mount(ceiling,base,2.996,kz,2.43,.094,11.79);
  post(roof,base,3.162,kz,2.57,.243,11.70);
  post(roof,base,3.315,kz-.42,1.23,.158,6.95);
  for(const sign of [-1,1]){
   const sx=base+sign*1.229;
   for(const [a,b] of [[-5.83,-4.08],[-2.34,2.32],[4.15,5.82]]){
    const mid=(a+b)/2+kz,d=b-a;
    post(green,sx,1.064,mid,.15,.53,d);post(cream,sx,1.404,mid,.166,.19,d);
    post(cream,sx,2.73,mid,.16,.44,d);
    mount(wall,sx-sign*.083,1.26,mid,.052,.656,d);
    mount(frame,sx-sign*.06,1.548,mid,.103,.071,d);
    mount(frame,sx-sign*.04,2.479,mid,.098,.055,d);
    mount(nickel,sx-sign*.06,1.584,mid,.086,.044,d);
    for(let t=a;t<=b+.008;t+=d/Math.max(1,Math.round(d/1.08))){
     post(cream,sx,2.017,kz+t,.151,.938,.118);
     mount(frame,sx-sign*.074,2.02,kz+t,.048,.895,.06);
    }
    // Glass, rubber and the inner sill have separate depths for close views.
    mount(chestnut,sx-sign*.122,1.551,mid,.132,.043,d);
    mount(rubber,sx-sign*.107,2.465,mid,.056,.022,d);
    mount(rubber,sx-sign*.107,1.627,mid,.054,.021,d);
    mount(nickel,sx-sign*.119,2.403,mid,.037,.031,d);
    pane(sx,2.027,mid,d-.088);
   }
   for(const doorZ of [-3.21,3.25]){
    const origin=kz+doorZ;
    for(const d of [-1,1])post(cream,sx,1.891,origin+d*.895,.191,2.150,.112);
    mount(nickel,sx-sign*.04,.920,origin,.112,.036,1.75);
    mount(wall,sx-sign*.04,2.79,origin,.20,.333,1.68);
    for(const side of [-1,1]){
     const mover={side,value:0}, dz=origin+side*.428;
     const doorBody=new T.Group();group.add(doorBody);doors.push({doorBody,mover});
     postBox(green,sx,1.219,dz,.126,.674,.833,{parent:doorBody,mover});
     postBox(cream,sx,2.53,dz,.125,.48,.833,{parent:doorBody,mover});
     for(const bit of [-.378,.375])postBox(cream,sx,1.966,dz+bit,.127,.734,.088,{parent:doorBody,mover});
     postBox(nickel,sx-sign*.057,1.65,dz+side*.31,.061,.184,.042,{parent:doorBody,mover});
     if(GPU)postBox(glass,sx,1.977,dz,.015,.736,.67,{pane:true,parent:doorBody,mover});
    }
   }
   for(const sz of [-5.09,0,5.02]){
    const plen=sz===0?4.25:1.26;
    mount(chestnut,base+sign*.968,1.069,kz+sz,.381,.264,plen+.04);
    replaceable.push(mount(seat,base+sign*.955,1.235,kz+sz,.401,.119,plen));
    replaceable.push(mount(seat,base+sign*1.122,1.438,kz+sz,.093,.329,plen));
    for(let j=-1;j<=1;j++)mount(nickel,base+sign*.849,1.344,kz+sz+j*.91*Math.min(1,plen/2),.036,.091,.036);
   }
   mount(nickel,base+sign*.60,2.679,kz,.039,.047,9.81);
   for(const a of [-3.93,-2.42,2.45,4.03]){
    mount(nickel,base+sign*.72,1.983,kz+a,.043,1.998,.044);
    mount(rubber,base+sign*.72,.988,kz+a,.074,.057,.076);
   }
   for(const a of [-1.9,0,1.91])mount(frame,base+sign*.81,2.847,kz+a,.32,.031,1.47);
   mount(warm,base+sign*.43,2.946,kz,.205,.022,10.55);
   if(GPU){
    const strap=new T.TorusGeometry(.085,.015,8,18);
    for(let i=0;i<15;i++){
     const z=kz-4.93+i*.697;
     mount(nickel,base+sign*.60,2.601,z,.027,.150,.028);
     const m=new T.Mesh(strap,ceiling);m.position.set(base+sign*.60,2.504,z);group.add(m);
    }
   }else for(let i=0;i<14;i++){
    const iZ=kz-4.65+i*.71;
    mount(nickel,base+sign*.60,2.615,iZ,.024,.124,.026);
    for(const sh of [-.055,.055])mount(ceiling,base+sign*.60+sh,2.54,iZ,.021,.10,.031);
    mount(ceiling,base+sign*.60,2.482,iZ,.113,.021,.031);
   }
  }
  for(const d of [-1,1]){
   const zz=kz+d*5.83;
   post(green,base,1.116,zz,2.34,.553,.098);
   post(cream,base,2.694,zz,2.35,.459,.098);
   for(const e of [-1,1]){
    post(cream,base+e*1.071,2.006,zz,.23,.93,.102);
    post(d===1?warm:red,base+e*.827,1.337,zz+d*.061,.222,.181,.066);
    if(GPU)postBox(glass,base+e*.576,2.015,zz,.881,.866,.016,{pane:true});
   }
   post(cream,base,2.021,zz,.187,.920,.098);
   mount(coastPlate,base,2.690,zz-d*.056,1.301,.241,.033);
   mount(routePlate,base,2.870,zz-d*.058,1.682,.164,.035);
   post(iron,base,.54,zz+d*.145,.51,.144,.33);
  }
  for(const d of [-1,1])for(const zz of [-3.98,4.04])replaceable.push(post(rubber,base+d*.997,.407,kz+zz,.253,.45,.62));
  mount(infoPlate,base+1.109,2.675,kz-.5,.048,.174,1.44);
 }
 post(iron,trainX,2.978,-6.12,1.99,.274,.551);
 post(iron,trainX,1.128,-6.12,1.99,.544,.551);
 for(const n of [-1,1])post(iron,trainX+n*.922,2.05,-6.12,.303,1.575,.551);
 const pant=(a,b)=>{
  const g=new T.CylinderGeometry(.021,.021,1,10), o=new T.Mesh(g,iron),v=new T.Vector3(...a),w=new T.Vector3(...b),del=w.sub(v);
  o.position.copy(v).addScaledVector(del,.5);o.scale.y=del.length();o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),del.normalize());group.add(o);
 };
 for(const e of [-1,1]){
  pant([trainX+e*.39,3.35,-9.63],[trainX+e*.39,4.18,-8.42]);
  pant([trainX+e*.39,4.18,-8.42],[trainX+e*.39,4.96,-9.88]);
 }
 post(iron,trainX,4.97,-9.89,1.54,.054,.06);
 if(GPU)new GLTFLoader().loadAsync('./km-assets/rail-kit.glb').then(({scene:kit})=>{
  for(const z of [0,-section]){
   const detail=kit.clone(true);detail.position.set(trainX,0,z);
   detail.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;if(o.material?.name==='Oxide red upholstery'){o.material.map=seat.map;o.material.bumpMap=seat.map;o.material.bumpScale=.014;o.material.color.setHex(0xe7d3d0);}});
   group.add(detail);
  }
  for(const o of replaceable)o.visible=false;
 }).catch(e=>console.warn('Keeping original seat and wheel details',e));
 if(GPU){
  for(const part of replaceable)part.userData.keepSingle=true;
  batchStatic(T,group);
 }
 scene.add(group);
 return {group,proxies,update(s){group.position.z=s.z;for(const d of doors){d.mover.value=d.mover.side*s.door*.43;d.doorBody.position.z=d.mover.value;}}};
}
