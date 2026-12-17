import * as T from './three.module.min.js';
import {GLTFLoader} from './km-GLTFLoader.js';

const base='./street-kit/';
export async function plate(url){
 const p=new Image();p.src=url;
 try{await p.decode();return p;}catch{return null;}
}
export async function streetKit(wanted,gpu){
 let manifest;
 try{const r=await fetch(base+'manifest.json');if(!r.ok)throw Error(r.status);manifest=await r.json();}
 catch{return {};}
 const loader=gpu?new GLTFLoader():null;
 const results=await Promise.all(wanted.map(async id=>{
  const fit=manifest[id];
  if(!fit||![fit.h,fit.w,fit.d,fit.frameW,fit.frameH].every(n=>Number.isFinite(n)&&n>.1)||![4,8].includes(fit.angles))return [id,null];
  if(gpu)return [id,{fit,model:loader.loadAsync(base+id+'.glb').then(v=>v.scene,()=>null)}];
  const angles=await Promise.all(Array.from({length:fit.angles},(_,i)=>plate(base+id+i+'.webp')));
  return [id,angles.every(Boolean)?{fit,angles}:null];
 }));
 return Object.fromEntries(results);
}
export async function placeStreet(kit,a,scene,proxies,refresh){
 if(!kit)return false;
 const f=kit.fit,baseY=a.base??.13;
 if(kit.angles){
  const S=a.h/f.h;
  // The plate is padded to exactly the Blender orthographic camera frame.
  const scaleW=Math.sqrt((a.w/f.w)*(a.d/f.d));
  proxies.push({geo:'sprite',x:a.x,z:a.z,y:baseY+a.h*.5,w:f.frameW*scaleW,h:f.frameH*S,baseY:baseY+f.low*S,ry:a.yaw,angles:kit.angles,architecture:true,footprint:Math.min(a.w,a.d),mat:{map:{image:kit.angles[0]}}});
  return true;
 }
 const model=await kit.model;
 if(!model)return false;
 const shell=model.clone(true);
 shell.scale.set(a.w/f.w,a.h/f.h,a.d/f.d);
 const group=new T.Group();group.position.set(a.x,baseY,a.z);group.rotation.y=a.yaw??0;group.add(shell);group.name='street:'+a.id;
 shell.traverse(o=>{
  if(!o.isMesh)return;
  o.castShadow=true;o.receiveShadow=true;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(m.name.includes('glazing')){m.envMapIntensity=1.47;m.roughness=.22;}
   if(m.map)m.map.anisotropy=4;
  }
 });
 scene.add(group);refresh();
 return true;
}
