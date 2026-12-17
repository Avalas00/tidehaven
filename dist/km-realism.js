// Lighting reuses the visible sky at two prefiltered exposure endpoints.
// This is image-based lighting plus an analytic disk, not a measured HDR probe.
import {solar} from './km-bay.js';
export function buildEnvironment(T,R,scene,atlas){
 if(!R.extensions.has('EXT_color_buffer_float')&&!R.extensions.has('EXT_color_buffer_half_float'))return;
 const w=384,h=192;
 function make(key){
  let image;
  if(atlas[key]){
   const c=document.createElement('canvas');c.width=w;c.height=h/2;
   const g=c.getContext('2d');g.drawImage(atlas[key].image,0,0,w,h/2);
   image=g.getImageData(0,0,w,h/2).data;
  }
  const [U,V,W]=solar[key];
  const data=new Uint16Array(w*h*4);
  for(let j=0;j<h;j++){
   const a=(j+.5)/h*Math.PI,y=-Math.cos(a),r=Math.sin(a);
   for(let i=0;i<w;i++){
    const b=(i+.5)/w*2*Math.PI-Math.PI,x=Math.cos(b)*r,z=Math.sin(b)*r;
    const sun=Math.max(0,x*U+y*V+z*W),glare=.83*sun**35+28*sun**1550;
    const k=(j*w+i)*4,s=((h-j-1)*w+i)*4,ground=.079+.105*Math.exp(y*10);
    for(let ch=0;ch<3;ch++){
     const base=y<0?ground:image?(image[s+ch]/255)**2.2:.48;
     const glow=ch===0?1:ch===1?(key==='day'?.89:.52):(key==='day'?.78:.26);
     data[k+ch]=T.DataUtils.toHalfFloat(base+glare*glow);
    }
    data[k+3]=T.DataUtils.toHalfFloat(1);
   }
  }
  const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);
  t.colorSpace=T.LinearSRGBColorSpace;t.mapping=T.EquirectangularReflectionMapping;
  t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
  return t;
 }
 const probes={};
 return dusk=>{
  const key=dusk<.5?'day':'dusk';
  scene.environment=probes[key]??(probes[key]=make(key));
 };
}
export function addContactDecals(T,scene,objects,cv){
 const tx=new T.CanvasTexture(cv(128,128,(g,w)=>{
  const radial=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);
  radial.addColorStop(0,'rgba(30,27,19,.77)');radial.addColorStop(.45,'rgba(32,30,24,.39)');radial.addColorStop(1,'rgba(28,24,17,0)');
  g.fillStyle=radial;g.fillRect(0,0,w,w);
 }));
 tx.colorSpace=T.SRGBColorSpace;
 const g=new T.PlaneGeometry();g.rotateX(-Math.PI/2);
 const m=new T.MeshBasicMaterial({map:tx,transparent:true,opacity:.57,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 for(const a of objects){
  if(a.ground||a.id==='shrine')continue;
  const o=new T.Mesh(g,m);o.position.set(a.x,.085,a.z);o.rotation.y=a.yaw;
  o.scale.set(a.w*1.68,1,a.d*1.52);scene.add(o);
 }
}
