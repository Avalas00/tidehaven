// Light Canvas fallback for the original city: world-space material grains
// and sky sampling avoid the affine asphalt-grid seams of the old renderer.
export function harborTerrain(){
 const buf=document.createElement('canvas'),b=buf.getContext('2d');
 const lookup=new Map(),noise=new Float32Array(4096);
 let seed=637284928;
 for(let i=0;i<noise.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise[i]=seed/4294967296;}
 function read(source,name,w,h){
  if(!source?.width)return null;
  if(lookup.has(name))return lookup.get(name);
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(source,0,0,w,h);
  const result={p:g.getImageData(0,0,w,h).data,w,h};lookup.set(name,result);return result;
 }
 let frame;
 const hash=(x,z)=>noise[((x&63)+((z&63)<<6))];
 function noise2(x,z){
  const a=Math.floor(x),b=Math.floor(z),t=x-a,u=z-b,f=t*t*(3-2*t),g=u*u*(3-2*u);
  const h=hash(a,b),i=hash(a+1,b),j=hash(a,b+1),k=hash(a+1,b+1);
  return (h+(i-h)*f)*(1-g)+(j+(k-j)*f)*g;
 }
 function val(tex,x,z){
  if(!tex)return 124;
  const u=(x-Math.floor(x))*tex.w|0,v=(z-Math.floor(z))*tex.h|0;
  return tex.p[(v*tex.w+u)*4+1];
 }
 return (ctx,W,H,F,eye,forward,right,up,opt)=>{
  const wide=Math.min(opt.clear?688:570,Math.max(280,W*.52|0)),tall=Math.max(140,wide*H/W|0);
  if(buf.width!==wide||buf.height!==tall||!frame){buf.width=wide;buf.height=tall;frame=b.createImageData(wide,tall);}
  const pix=frame.data,night=opt.night??0,nx=eye.x,nz=eye.z;
  const sky=read(opt.cityBackdrop,'sky',1792,448),road=read(opt.surfaces?.asphalt?.colorImage,'road',192,192),walk=read(opt.surfaces?.paving?.colorImage,'walk',192,192);
  for(let j=0;j<tall;j++){
   const cy=(.5-j/tall)*H/F;
   const rx=forward.x+cy*up.x,ry=forward.y+cy*up.y,rz=forward.z+cy*up.z;
   const t=ry<-.00002?eye.y/-ry:1e7;
   for(let i=0;i<wide;i++){
    const ax=(i/wide-.5)*W/F;
    const k=(j*wide+i)*4,pX=rx+ax*right.x,pZ=rz+ax*right.z;
    let r,g,b;
    if(ry>=0){
     if(sky){
      const u=.5+Math.atan2(pZ,pX)/(Math.PI*2),v=Math.max(.001,1-Math.asin(Math.min(1,ry/Math.hypot(pX,pZ,ry)))/Math.PI*2);
      const q=(Math.min(sky.h-1,v*sky.h|0)*sky.w+Math.min(sky.w-1,u*sky.w|0))*4;
      r=sky.p[q]*(1-.79*night)+11*night;
      g=sky.p[q+1]*(1-.70*night)+14*night;
      b=sky.p[q+2]*(1-.62*night)+23*night;
     }else{r=159-91*night;g=177-94*night;b=183-57*night;}
    }else{
     const x=nx+t*pX,z=nz+t*pZ;
     const ux=(x+92)/46,uz=(z+157)/46;
     const streets=Math.abs(ux-Math.round(ux))<.115||Math.abs(uz-Math.round(uz))<.115||Math.abs(x-126)<5.16;
     const n=noise2(x*.36,z*.29),dust=noise2(x*.041,z*.064);
     const veil=Math.min(.94,t/246),grain=val(streets?road:walk,x*.43,z*.43);
     const exposed=Math.max(0,1-t/87);
     const seaBeyond=x>(opt.shore?.(z)??148);
     const value=seaBeyond?106:(streets?61:101)+13*dust+(grain-98)*.26*exposed+n*19;
     const wet=streets&&t<90?Math.max(0,dust-.41)*(.45+.55*n)*46:0;
     r=(value+wet*(2.2-night)-17*night-(seaBeyond?38:0))*(1-veil)+(172-104*night)*veil;
     g=(value+wet*(1.58+night)-13*night+(seaBeyond?14:0))*(1-veil)+(176-92*night)*veil;
     b=(value+wet*(1+night)-7*night+(seaBeyond?29:0))*(1-veil)+(175-72*night)*veil;
    }
    pix[k]=r;pix[k+1]=g;pix[k+2]=b;pix[k+3]=255;
   }
  }
  b.putImageData(frame,0,0);ctx.imageSmoothingQuality='medium';ctx.drawImage(buf,0,0,W,H);
 };
}
