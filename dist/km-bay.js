// Sagami bay: all motion and both render paths share the same world coordinates.
// Cutter hull and wave-following rig adapted from cpp-3d-styles #569, watch.hpp.
// MIT Copyright (c) 2026 petergpt and contributors. See bay/LICENSE-MIT.txt.
import * as T from './three.module.min.js';
export const horizons={
 ridge:{x:1830,z:-578,w:2210,h:2210*448/3072},
 island:{x:251,z:72,w:130,h:130*640/2048}
};
export const seaLevel=-.69;
export const solar={day:[.552,.741,-.384],dusk:[.9937,.0391,-.1047]};
export async function loadBay(gpu){
 const names=['day','dusk','island','ridge','wash','asphalt'];
 const atlas={};
 await Promise.all(names.map(async name=>{
  let timer;
  try{
   const image=new Image();image.decoding='async';image.src='./bay/'+name+'.webp';
   await Promise.race([image.decode(),new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('Image timeout')),6000);})]);
   const map=new T.Texture(image);
   map.wrapS=map.wrapT=T.RepeatWrapping;
   if(name==='day'||name==='dusk')map.wrapT=T.ClampToEdgeWrapping;
   if(name==='island'||name==='ridge')map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
   map.needsUpdate=true;
   atlas[name]={map,image};
  }catch{ /* A phone short on texture memory still has the procedural sky. */ }
  finally{clearTimeout(timer);}
 }));
 atlas.ready=names.every(n=>!!atlas[n]);
 return atlas;
}
export function bayUniforms(atlas={}){
 const b={hasBay:{value:atlas.ready?1:0}};
 for(const k of ['day','dusk','ridge','island','wash','asphalt'])b['bay_'+k]={value:atlas[k]?.map??null};
 for(const [name,{x,z,w,h}] of Object.entries(horizons))b[name+'Rect']={value:new T.Vector4(x,z,w,h)};
 return b;
}
export const waves=[
 [.131,.743,.156,1.124],[.064,.344,-.627,1.309],[.037,1.455,-.651,1.881],[.016,2.835,1.12,2.745],[.009,3.556,-2.487,3.784]
];
export function swell(x,z,t){
 let y=0;for(const [a,u,v,w] of waves)y+=a*Math.sin(x*u+z*v+t*w);
 return y;
}
export function boatState(t,id=0){
 // Horizontally scaled cutter. Time is not tied to frame count or train time.
 const p=t*(id?.018:.031)+(id?2.55:.29);
 const a=id?16:8, b=id?69:34, size=id?1:.92;
 const x=(id?142:86)+a*Math.cos(p),z=(id?-43:8)+b*Math.sin(p);
 const yaw=Math.atan2(b*Math.cos(p),a*Math.sin(p));
 const dx=2.2*size*Math.cos(yaw),dz=-2.2*size*Math.sin(yaw);
 const bow=swell(x-dx,z-dz,t),stern=swell(x+dx,z+dz,t);
 const pitch=Math.atan2(stern-bow,4.4*size);
 const y=seaLevel+.29*(bow+stern)+.42*swell(x,z,t)-.052;
 return {x,y,z,yaw,pitch,roll:.037*Math.sin(2.04*t)+.025*Math.sin(1.26*t+id),size};
}
const cream=0xf4ead4,canvas=0xe9e4d8,hull=0x225365,trim=0x805839,red=0xbf482f;
export function cutterFaces(detail=true){
 const faces=[];
 const tri=(c,...p)=>faces.push({c,p});
 const quad=(c,a,b,d,e)=>{tri(c,a,b,d);tri(c,d,e,a);};
 const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
 function grid(U,V,xyz,material){
  for(let i=0;i<U;i++)for(let j=0;j<V;j++){
   const a=i/U,b=(i+1)/U,u=j/V,v=(j+1)/V;
   quad(material(a,u),xyz(a,u),xyz(b,u),xyz(b,v),xyz(a,v));
  }
 }
 function side(u,v,s){
  const flare=.76+.24*v;
  const beam=.683*Math.pow(Math.max(0,Math.sin(Math.PI*.918*u)),.772)*(.51+.49*v);
  return [(-2.354+4.624*u)*flare,-.58+1.152*v+.251*(u*2-1)**2,s*beam];
 }
 const N=detail?24:7;
 for(const sign of [-1,1]){
  grid(N,detail?10:3,(u,v)=>side(u,v,sign),(_,v)=>v>=.875?trim:v>=.62?cream:hull);
 }
 grid(N,1,(u,v)=>side(u,1,2*v-1),()=>trim);
 for(let i=0;i<2;i++){
  const tip=[-.28,4.95-i*.15,0],end=i?[2.12,1.12,-.35]:[-2.4,.94,.08],heel=[-.28,1.09+i*.21,0];
  grid(detail?14:3,detail?21:3,(u,v)=>{
   const q=mix(mix(heel,end,u),tip,v);
   const lift=Math.sin(Math.PI*u)*(1-v);
   q[2]+=.76*lift*(.62+.44*Math.sin(Math.PI*v))+.01*Math.sin(Math.PI*7*v)**2;
   q[1]-=.09*lift;q[0]+=.12*i*Math.sin(Math.PI*v)*u;
   return q;
  },(_,v)=>i?(Math.round(v*21)%3===2?0xe6e2d9:cream):canvas);
 }
 function spar(a,b,width,c){
  const dir=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
  const X=dir.clone().cross(Math.abs(dir.y)>.98?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize();
  const Y=dir.clone().cross(X);
  grid(detail?7:3,1,(u,v)=>{
   const q=mix(a,b,v),d=X.clone().multiplyScalar(Math.cos(6.283185*u)).addScaledVector(Y,Math.sin(6.283185*u));
   return q.map((k,i)=>k+d.getComponent(i)*width);
  },()=>c);
 }
 spar([-.28,.57,0],[-.28,5.32,0],detail?.038:.049,trim);
 spar([-.28,1.29,0],[2.2,1.1,-.36],.034,trim);
 if(detail){
  for(const pos of [[-2.35,.797,0],[2.24,.786,0],[.63,.59,.57],[.63,.59,-.57]])spar([-.28,5.13,0],pos,.012,0x617985);
  for(let i=0;i<2;i++){
   const z=i?.448:-.448;
   quad(cream,[-.1,.56,z],[1.485,.62,z],[1.29,.995,z],[-.018,.99,z]);
   for(let k=0;k<4;k++){
    const x=.054+k*.33,Z=z*1.02;
    quad(hull,[x,.72,Z],[x+.226,.72,Z],[x+.226,.92,Z],[x,.92,Z]);
   }
  }
  quad(0x876344,[0,1,-.46],[1.3,1,-.46],[1.3,1,.46],[0,1,.46]);
 }
 tri(red,[-.28,5.31,0],[-.28,5.04,0],[.47,5.12,.09]);
 return faces;
}
// A water-lined cutter proxy for the CPU rasterizer. Keep panels as complete
// polygons to avoid the seams between individually anti-aliased triangles.
function softCutter(){
 const out=[];
 const panel=(c,...p)=>out.push({c,p});
 for(const side of [-1,1]){
  const z=.57*side;
  panel(0x1c4556,[-2.18,-.02,0],[-2.39,.61,0],[.30,.46,z],[2.24,.56,z*.43],[2.02,-.03,z*.41]);
  panel(0xd4cebc,[-2.39,.62,0],[-2.46,.84,0],[.10,.64,z],[2.27,.77,z*.46],[2.23,.53,z*.46],[.10,.45,z]);
  panel(0x956345,[-2.46,.84,0],[.10,.62,z],[2.27,.74,z*.46],[2.27,.81,z*.46],[.10,.69,z],[-2.46,.91,0]);
  panel(0xf4e8cf,[.06,.62,z*.62],[.24,1.05,z*.62],[1.32,1.02,z*.62],[1.51,.61,z*.62]);
  for(let k=.29;k<1.28;k+=.29)panel(0x2a444b,[k,.82,z*.67],[k,.99,z*.67],[k+.18,.99,z*.67],[k+.18,.82,z*.67]);
 }
 panel(0x6c5846,[-.332,.57,-.03],[-.27,5.34,-.03],[-.24,5.34,.052],[-.20,.57,.052]);
 panel(0xf3e9d7,[-.41,1.08,0],[-2.38,.97,0],[-.36,4.66,0]);
 panel(0xe8d8c7,[-.14,1.40,.04],[2.11,1.13,-.37],[-.18,4.94,.04]);
 panel(0xa54b35,[-.283,5.3,0],[-.283,5.07,0],[.46,5.15,.10]);
 return out;
}
export function fleet(scene,gpu){
 const faces=gpu?cutterFaces(true):softCutter(),geo=new T.BufferGeometry();
 const positions=[],colors=[],tint=new T.Color();
 if(gpu)for(const {c,p} of faces){
  tint.setHex(c);for(const v of p){positions.push(...v);colors.push(...tint.toArray());}
 }
 if(gpu){geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();}
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.71,side:T.DoubleSide});
 const colorsCPU=new Map();
 const boats=[0,1].map(()=>{
  const boat=gpu?new T.Mesh(geo,material):new T.Object3D();if(gpu)scene.add(boat);return boat;
 });
 const v=new T.Vector3();
 return (time,u,proxy)=>{
  boats.forEach((o,i)=>{
   const {x,y,z,yaw,roll,pitch,size}=boatState(time,i);
   o.position.set(x,y,z);o.scale.setScalar(size);o.rotation.set(roll,yaw,pitch,'YZX');
   u['boat'+i].value.set(x,z,yaw,size);
   if(!gpu){
    o.updateMatrix();
    // Contact shadow and broken highlights follow the hull, not the horizon.
    for(let j=0;j<25;j++){
     const l=(j/24-.5)*5.36,s=.04+.086*Math.sin(j*2.14+time*1.7);
     const z1=1.01*Math.sqrt(Math.max(0,1-(l/2.75)**2));
     const points=[[l-.31,.017,z1+s],[l+.32,.015,z1+.035],[l+.55,.015,-z1+.04],[l-.19,.015,-z1-s]]
      .map(point=>v.fromArray(point).applyMatrix4(o.matrix).toArray());
     proxy.push({x,y,z,w:0,h:1,d:0,ry:0,geo:'polygon',mat:{color:new T.Color(j%7===0?0xa6b9b5:0x274854)},points});
    }
    for(const {c,p} of faces){
     let mat=colorsCPU.get(c);if(!mat){mat={color:new T.Color(c)};colorsCPU.set(c,mat);}
     const points=p.map(point=>v.fromArray(point).applyMatrix4(o.matrix).toArray());
     proxy.push({x,y,z,w:0,h:1,d:0,ry:0,geo:'polygon',mat,points});
    }
   }
  });
 };
}
