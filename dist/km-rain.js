// Wet streets at night, adapted for a steerable camera from cpp-3d-styles #503.
// MIT Copyright (c) 2026 petergpt and contributors. See bay/LICENSE-MIT.txt.
import * as T from './three.module.min.js';
import {Reflector} from './Reflector.js';

// Preserve the scanned asphalt's map and normal map. Only the top-facing film
// receives the lower lens, so standing water can't run up the side of a kerb.
export function rainFilm(material,atlas,clock){
 const u={waterField:{value:atlas.asphalt?.map??null},mirrorMap:{value:null},
  mirrorMatrix:{value:new T.Matrix4()},mirrorAmount:{value:0},roadTime:clock,roadDusk:{value:0}};
 if(!atlas.asphalt)return u;
 const base=material.onBeforeCompile;
 material.onBeforeCompile=s=>{
  base.call(material,s);Object.assign(s.uniforms,u);
  s.vertexShader='varying vec3 laneWP;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 roadGlobal=vec4(position,1.);
    #ifdef USE_INSTANCING
      roadGlobal=instanceMatrix*roadGlobal;
    #endif
    laneWP=(modelMatrix*roadGlobal).xyz;
  `);
  s.fragmentShader=`
   varying vec3 laneWP;
   uniform float mirrorAmount,roadTime,roadDusk;
   uniform mat4 mirrorMatrix;
   uniform sampler2D mirrorMap,waterField;
   `+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 film=texture2D(waterField,laneWP.xz*.125).rgb;
    float pool=film.r*smoothstep(.021,.033,laneWP.y);
    diffuseColor.rgb*=mix(.86,.42,pool);
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,.22,pool*.88);
   `).replace('#include <opaque_fragment>',`
    if(mirrorAmount>.01&&laneWP.y>.023){
     vec4 projected=mirrorMatrix*vec4(laneWP.x,-laneWP.z,0.,1.);
     vec2 uv=projected.xy/max(.001,projected.w);
     float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
     if(edge>.002){
      vec3 viewRay=normalize(cameraPosition-laneWP);
      float f5=pow(1.-clamp(viewRay.y,0.,1.),5.);
      float fres=(.035+.965*f5)*(.104+.74*pool+.211*film.g);
      float rough=.002+.024*(1.-pool);
      vec2 offset=(film.gb-.5)*vec2(.052,.084);
      // Tiny expanding rain rings are seeded per cell, not per screen pixel.
      vec2 g=laneWP.xz*1.21;
      vec2 id=floor(g);
      float ph=fract(sin(dot(id,vec2(52.3,91.9)))*28341.);
      float age=fract(roadTime*.63+ph);
      vec2 v=fract(g)-mix(vec2(.36),vec2(.64),vec2(ph,fract(ph*31.4)));
      float dist=length(v),delta=dist-age*.4;
      vec2 rings=v/max(.001,dist)*sin(delta*134.)*exp(-delta*delta*930.)*(1.-age);
      uv+=offset+rings*.0073*pool;
      vec2 blur=vec2(rough*.178,rough*.897);
      vec3 c=texture2D(mirrorMap,uv).rgb*.44;
      c+=(texture2D(mirrorMap,uv+blur).rgb+texture2D(mirrorMap,uv-blur).rgb)*.115;
      c+=(texture2D(mirrorMap,uv+blur*vec2(-.6,2.42)).rgb+texture2D(mirrorMap,uv-blur*vec2(-.6,2.42)).rgb)*.085;
      c+=(texture2D(mirrorMap,uv+vec2(0.,.045)).rgb+texture2D(mirrorMap,uv-vec2(0.,.045)).rgb)*.08;
      float f=mirrorAmount*min(.75,.053*pool+fres*(.66+roadDusk*.32))*smoothstep(.002,.061,edge);
      outgoingLight=mix(outgoingLight,c,f);
     }
    }
    #include <opaque_fragment>
   `);
 };
 material.customProgramCacheKey=()=>'shonan-world-wet-film-1';
 return u;
}

// Two independent cameras share one capture budget. Always hide every
// consumer of the active render target: even an unsampled bound feedback
// texture makes the framebuffer illegal on WebGL.
export function reflectionPass({scene,renderer,cam,pond,pondWater,sea,road,roadFilm,mobile}){
 const supported=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
 function lens(y){
  const extent=mobile?400:672;
  const mirror=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:extent,textureHeight:extent,clipBias:.00045,multisample:0});
  mirror.rotation.x=-Math.PI/2;mirror.position.y=y;mirror.updateMatrixWorld();
  const rt=mirror.getRenderTarget();
  if(!supported)rt.texture.type=T.UnsignedByteType;
  return {mirror,rt,primed:false,eye:new T.Vector3(),orientation:new T.Quaternion()};
 }
 const wet=lens(.036),green=lens(.154);
 const roadMeshes=scene.children.filter(o=>o.material===road);
 pondWater.u.reflectMap.value=green.rt.texture;roadFilm.mirrorMap.value=wet.rt.texture;
 function capture(lens,uniform){
  const {mirror}=lens;
  const hidden=[sea.mesh,pondWater.mesh,...roadMeshes],vis=hidden.map(o=>o.visible);
  hidden.forEach(o=>o.visible=false);
  cam.updateMatrixWorld();
  try{
   mirror.onBeforeRender(renderer,scene,cam);
   uniform.value.copy(mirror.material.uniforms.textureMatrix.value);
   lens.eye.copy(cam.position);lens.orientation.copy(cam.quaternion);lens.primed=true;
  }finally{hidden.forEach((o,i)=>o.visible=vis[i]);}
 }
 return (quality,frame,trip,dusk)=>{
  roadFilm.roadDusk.value=dusk;
  const {x,z}=cam.position;
  const atPond=Math.hypot(x-pond.x,z-pond.z)<15.7&&z<-4.35;
  const street=!trip&&!atPond&&x<28&&Math.min(Math.abs(z),Math.abs(x-15),Math.abs(z-19),Math.abs(x+29.2))<13.8;
  const w=atPond?green:wet;
  if(quality>0&&(atPond||street)){
   const moved=!w.primed||w.eye.distanceToSquared(cam.position)>.39||w.orientation.angleTo(cam.quaternion)>.102;
   if(moved||frame%(quality===2?3:6)===0)
    capture(w,atPond?pondWater.u.reflectMatrix:roadFilm.mirrorMatrix);
  }
  roadFilm.mirrorAmount.value=quality&&street&&wet.primed?1:0;
  pondWater.u.reflectOn.value=quality&&atPond&&green.primed?1:0;
 };
}

// Collapse repeated static parts before the second pass. Parent motion remains
// live, and doors, transparent panes, and GLB seat replacements stay separate.
export function batchStatic(T,owner){
 const groups=new Map();
 for(const o of owner.children){
  if(!o.isMesh||o.isInstancedMesh||o.material?.transparent||o.userData?.keepSingle||!o.visible)continue;
  const id=[o.geometry.id,o.material.id,+o.castShadow,+o.receiveShadow].join(':');
  if(!groups.has(id))groups.set(id,[]);groups.get(id).push(o);
 }
 for(const list of groups.values()){
  if(list.length<4)continue;
  const first=list[0],batch=new T.InstancedMesh(first.geometry,first.material,list.length);
  batch.receiveShadow=first.receiveShadow;batch.castShadow=first.castShadow;
  list.forEach((o,i)=>{o.updateMatrix();batch.setMatrixAt(i,o.matrix);owner.remove(o);});
  owner.add(batch);
 }
}
