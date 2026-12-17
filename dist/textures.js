import * as T from './three.module.min.js';
const files={asphalt:['color','normalgl','roughness'],paving:['color','normalgl','roughness'],grass:['color','normalgl'],brick:['color','normalgl'],concrete:['color','normalgl']};
export async function loadSurfaces(webgl,cap,more={}){
 const out={};await Promise.all(Object.entries({...files,...more}).map(async ([name,channels])=>{
  const res={};out[name]=res;
  await Promise.all(channels.filter(c=>webgl||c==='color').map(async kind=>{
   const image=new Image();image.decoding='async';image.src='./materials/'+name+'-'+kind+'.webp';
   try{let timeout;await Promise.race([image.decode(),new Promise((_,rej)=>{timeout=setTimeout(()=>rej(Error('decode timed out')),6500);})]).finally(()=>clearTimeout(timeout));}
   catch{return;}
   res[kind+'Image']=image;
   const tex=new T.Texture(image);tex.colorSpace=kind==='color'?T.SRGBColorSpace:T.NoColorSpace;
   tex.wrapS=T.RepeatWrapping;tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(cap,12);tex.needsUpdate=true;res[kind]=tex;
  }));
 }));
 return out;
}
export function flatSurface(mat,set,meters,strength){
 if(!set?.color)return mat;
 mat.map=set.color;mat.normalMap=set.normalgl??null;mat.roughnessMap=set.roughness??null;
 mat.normalScale.set(strength,strength);mat.userData.tileMeters=meters;
 mat.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    vec4 tileWP=vec4(position,1.);
    #ifdef USE_INSTANCING
      tileWP=instanceMatrix*tileWP;
    #endif
    tileWP=modelMatrix*tileWP;
    vec2 materialUV=tileWP.xz/${meters.toFixed(3)};
    #ifdef USE_MAP
      vMapUv=materialUV;
    #endif
    #ifdef USE_NORMALMAP
      vNormalMapUv=materialUV;
    #endif
    #ifdef USE_ROUGHNESSMAP
      vRoughnessMapUv=materialUV;
    #endif
  `);
 };
 mat.customProgramCacheKey=()=>('flat/tile:'+meters);
 return mat;
}
