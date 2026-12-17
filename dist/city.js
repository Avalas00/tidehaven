import {attachSound} from './ambience.js';
import {streetKit,placeStreet,plate} from './street-kit.js';
import * as T from './three.module.min.js';
import {Reflector} from './Reflector.js';
import {compatibility} from './compat.js';
import {sedan,person} from './models.js';
import {loadSurfaces,flatSurface} from './textures.js';
import {sea,shore,shorelineGLSL,boardwalkEnd,piers,pierAt,coastLimit,pierEnd} from './coast.js';
const $=id=>document.getElementById(id);
const touch=matchMedia('(pointer:coarse)').matches;
const initialCanvas=document.createElement('canvas');
const config={antialias:true,powerPreference:'high-performance'};
let ctx=null;try{ctx=initialCanvas.getContext('webgl2',config);}catch{}
const isWebGL=!!ctx;
const renderer=isWebGL?new T.WebGLRenderer({canvas:initialCanvas,context:ctx,...config}):compatibility(T);
const cpuObjects=[];
const architecturePromise=streetKit(['brickworks','marina','saltworks'],isWebGL);
const paintedSky=isWebGL?null:plate('./bay/day.webp');
const sedanPlates=isWebGL?null:Promise.all(Array.from({length:8},(_,i)=>plate('./street-kit/sedan'+i+'.webp')));
const sound=attachSound('harbor',$('actions'));
const loading=loadSurfaces(isWebGL,renderer.capabilities.getMaxAnisotropy());
renderer.domElement.id='city';document.body.prepend(renderer.domElement);
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
renderer.setClearColor(0x93a5a8);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(66,1,.075,620);
scene.fog=new T.FogExp2(0xa5b2b1,.0048);
const ambient=new T.HemisphereLight(0xdceafd,0x9c8375,2.1);scene.add(ambient);
const sun=new T.DirectionalLight(0xffd0a1,3.0);
sun.position.set(-78,62,-50);sun.target.position.set(-4,0,-41);
sun.castShadow=true;sun.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);
Object.assign(sun.shadow.camera,{left:-96,right:96,top:100,bottom:-100,near:.2,far:265});
sun.shadow.normalBias=.095;sun.shadow.bias=-.00027;scene.add(sun,sun.target);
let seed=794303;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const pick=a=>a[Math.floor(random()*a.length)], rr=(a,b)=>a+(b-a)*random(), TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const m=(hex,roughness=.75,metalness=0)=>new T.MeshStandardMaterial({color:hex,roughness,metalness});
const mats={concrete:m(0x92948d),curb:m(0xc3b8a0),dark:m(0x293333),lane:m(0xb8b8a6),yellow:m(0xbe9a59),iron:m(0x313b3a,.46,.55),leaf1:m(0x3a5438),leaf2:m(0x667044),leaf3:m(0x465b3b),wood:m(0x604739),roof:m(0x635f58),trim:m(0x767973),black:m(0x202529,.92),sand:m(0x9d8e7a),rail:m(0x6c797b,.3,.61),grass:m(0x5b7045),lamp:new T.MeshStandardMaterial({color:0xffdfb5,emissive:0xffb363,emissiveIntensity:.15})};
const surfaces=await loading;
const harborKit=await architecturePromise;
const cityBackdrop=await paintedSky;
const carAngles=await sedanPlates;
flatSurface(mats.concrete,surfaces.paving,2.4,.6);
flatSurface(mats.grass,surfaces.grass,1.4,.72);
flatSurface(mats.sand,surfaces.concrete,2.9,.55);
mats.concrete.color.set(0xb1afa3);mats.grass.color.set(0x9da68b);mats.sand.color.set(0xab9a7f);
const whiteReference=new T.DataTexture(new Uint8Array([185,181,176,255]),1,1);whiteReference.needsUpdate=true;
const levelNormal=new T.DataTexture(new Uint8Array([128,128,255,255]),1,1);levelNormal.needsUpdate=true;
const boxGeo=new T.BoxGeometry(1,1,1);
const gCylinder=new T.CylinderGeometry(1,1,1,8), gSphere=new T.IcosahedronGeometry(1,1);
const instanceSets=new Map(), transform=new T.Object3D();
function inst(geo,mat,x,y,z,w,h,d,ry=0,shadow=true){
 const key=geo.id+':'+mat.id+':'+shadow;
 if(!isWebGL){cpuObjects.push({x,y,z,w,h,d,ry,geo:geo===boxGeo?'box':geo===gCylinder?'cyl':geo===gSphere?'sphere':'plane',mat});return;}
 if(!instanceSets.has(key))instanceSets.set(key,{geo,mat,matrices:[],shadow});
 transform.position.set(x,y,z);transform.rotation.set(0,ry,0);transform.scale.set(w,h,d);transform.updateMatrix();
 instanceSets.get(key).matrices.push(transform.matrix.clone());
}
function box(mat,x,y,z,w,h,d,ry=0,shadow=true){inst(boxGeo,mat,x,y,z,w,h,d,ry,shadow);}
function solid(geo,mat,parent,x,y,z,w,h,d){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function flush(){for(const {geo,mat,matrices,shadow} of instanceSets.values()){
 const o=new T.InstancedMesh(geo,mat,matrices.length);matrices.forEach((m,i)=>o.setMatrixAt(i,m));o.castShadow=shadow;o.receiveShadow=true;scene.add(o);
}instanceSets.clear();}
function makeCanvas(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);return c;}
function tex(c){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{night:{value:0}},vertexShader:`
varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`,fragmentShader:`
varying vec3 p;uniform float night;
float h(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(p);float y=max(d.y,0.);vec3 top=mix(vec3(.22,.42,.57),vec3(.014,.032,.07),night);vec3 horizon=mix(vec3(.88,.66,.50),vec3(.09,.135,.19),night);vec3 c=mix(horizon,top,pow(clamp(y,0.,1.),.54));vec3 sd=normalize(vec3(-.74,.24,-.42));float sun=max(dot(sd,d),0.);c+=vec3(.8,.33,.08)*pow(sun,9.)*(1.-night)*.42;c+=vec3(4.,2.,.78)*smoothstep(.99976,.99995,sun)*(1.-night);
vec2 q=d.xz/(.28+max(d.y,0.))*4.3;float cloud=n(q)*.55+n(q*2.1)*.26+n(q*4.7)*.13+n(q*9.3)*.06;float mask=smoothstep(.54,.75,cloud)*smoothstep(.01,.23,y)*.7;c=mix(c,mix(vec3(.92,.77,.68),vec3(.105,.12,.155),night),mask);c+=vec3(.44,.53,.7)*night*smoothstep(.998,.9997,h(floor(d.xz/max(.25,d.y+.65)*540.)))*smoothstep(.1,.5,y);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const sky=new T.Mesh(new T.SphereGeometry(505,30,16),skyMat);sky.position.y=-38;sky.frustumCulled=false;scene.add(sky);
const shader={
 uniforms:{color:{value:new T.Color()}, tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},uTime:{value:0},uNight:{value:0},uReflect:{value:1},asphaltColor:{value:surfaces.asphalt.color??whiteReference},asphaltNormal:{value:surfaces.asphalt.normalgl??levelNormal},asphaltRough:{value:surfaces.asphalt.roughness??whiteReference}},
 vertexShader:`uniform mat4 textureMatrix;varying vec4 vRef;varying vec3 vWorld;void main(){vRef=textureMatrix*vec4(position,1.);vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform sampler2D asphaltColor,asphaltNormal,asphaltRough;uniform float uTime,uNight,uReflect;varying vec4 vRef;varying vec3 vWorld;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float ns(vec2 v){vec2 q=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);}

 ${shorelineGLSL}
 void main(){vec2 p=vWorld.xz;if(p.x>coast(p.y)-.35)discard;float dst=length(cameraPosition-vWorld);float f=pow(1.-abs(normalize(cameraPosition-vWorld).y),3.);
 float grain=mix(hash(floor(p*55.)),.5,smoothstep(10.,52.,dst));
 vec2 texUV=p/2.22;vec3 tar=texture2D(asphaltColor,texUV).rgb;vec3 ag=texture2D(asphaltNormal,texUV).rgb*2.-1.;
 float grit=texture2D(asphaltRough,texUV).g;
 float patches=ns(p*.27)*.63+ns(p*1.7)*.27+ns(p*5.)*.10;float puddle=smoothstep(.50,.755,patches-grit*.10+.05);
 float repair=smoothstep(.64,.78,ns(p*vec2(1.1,.34)))*.18;
 vec2 rinse=vec2(sin(p.y*3.+p.x*.6+uTime*1.1),sin(p.y*2.2-p.x*.39-uTime*.9));
 vec2 du=rinse*.00083 + ag.xy*.0018*(1.-puddle);
 vec2 uv=vRef.xy/vRef.w+du;
 vec3 ref=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
 vec3 normal=normalize(vec3(ag.x*.41,ag.z,ag.y*.41));float light=.67+.45*max(0.,dot(normal,normalize(vec3(-.61,.63,-.42))));
 vec3 base=(tar*1.06+vec3(.013,.020,.024))*light*(.76+.36*patches+.19*grain-repair);
 base=mix(base,base*vec3(.34,.48,.64),uNight);
 float reflection=clamp((.045+(.11+.51*f)*puddle)*uReflect,0.,.69);
 vec3 c=mix(base*(1.-.16*puddle),ref,reflection);
 vec3 farCol=mix(vec3(.51,.55,.53),vec3(.08,.106,.16),uNight);c=mix(c,farCol,(1.-exp(-dst*dst*.000018))*.76);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`};
const floor=new Reflector(new T.PlaneGeometry(940,940),{shader,textureWidth:touch?448:768,textureHeight:touch?448:768,multisample:0,clipBias:.0008});
floor.rotation.x=-Math.PI/2;floor.position.set(10,.005,-58);scene.add(floor);
const water=sea(floor.material,floor);scene.add(water.mesh);
const refRender=floor.onBeforeRender;let detail=touch?1:2,frame=0,refDirty=true;
floor.onBeforeRender=function(...args){if(detail && (refDirty||frame%(detail===2?2:4)===0)){const was=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;water.mesh.visible=false;try{refRender.apply(this,args);}finally{water.mesh.visible=true;renderer.shadowMap.autoUpdate=was;}refDirty=false;}};
const canvasRefs=[];
function envCanvas(side){return makeCanvas(128,128,(g,w,h)=>{
 let gg=g.createLinearGradient(0,0,0,h);gg.addColorStop(0,side===3?'#526268':'#56788d');gg.addColorStop(.53,'#e4c6a8');gg.addColorStop(1,'#526164');g.fillStyle=gg;g.fillRect(0,0,w,h);
 if(side!==2&&side!==3){g.fillStyle='#7d8e93';for(let x=0;x<w;){const a=4+random()*15;const b=rr(10,34);g.fillRect(x,76-b,a,b+10);x+=a+2;}}
});}
for(let i=0;i<6;i++)canvasRefs.push(envCanvas(i));
const envRaw=new T.CubeTexture(canvasRefs);envRaw.colorSpace=T.SRGBColorSpace;envRaw.needsUpdate=true;
if(isWebGL){const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromCubemap(envRaw).texture;pm.dispose();}scene.environmentIntensity=.72;
const facadeMats=[], wallHues=['#9b745f','#c5b8a4','#806f63','#a9a497','#768a8b','#af9b84','#976f55','#556c6d'];
function facade(ci,cols,rows){
 const k=ci+':'+cols+':'+rows;
 if(facadeMats[k])return facadeMats[k];
 const ww=160*cols,hh=128*rows;
 const glow=makeCanvas(ww,hh,(g,w,h)=>{g.fillStyle='#000';g.fillRect(0,0,w,h);});
 const map=tex(makeCanvas(ww,hh,(g,w,h)=>{
  const ge=glow.getContext('2d'),metal=ci===4||ci===7,clay=ci===0||ci===2||ci===6,tint=wallHues[ci];
  g.fillStyle=tint;g.fillRect(0,0,w,h);
  const raw=(clay?surfaces.brick:surfaces.concrete).colorImage;
  if(raw){
   g.save();g.globalAlpha=clay?.66:.45;
   const unit=clay?173:244;
   for(let j=-15;j<h;j+=unit)for(let i=-14;i<w;i+=unit)g.drawImage(raw,i,j,unit,unit);
   g.globalCompositeOperation='multiply';g.globalAlpha=.46;g.fillStyle=tint;g.fillRect(0,0,w,h);g.restore();
  }
  if(metal)for(let x=0;x<w;x+=17){g.fillStyle='#2b39393d';g.fillRect(x,0,1,h);g.fillStyle='#d2d5c42c';g.fillRect(x+1,0,2,h);}
  for(let i=0;i<700;i++){
   g.fillStyle=i%5===0?'#75614440':'#31312c18';
   g.fillRect((i*67.152+ci*7)%w,(i*i*43.11+ci*23.4)%h,1+i%11,3+i%9);
  }
  for(let r=0;r<rows;r++)for(let s=0;s<cols;s++){
   const street=r===rows-1;
   const u=160*s, v=128*r;
   const style=(ci+(s%3===0?1:0))%5;
   const W=(street&&ci!==2)?121:style===0?92:style===1?104:style===2?86:style===3?110:75;
   const H=street?88:style===0?73:style===1?62:style===2?83:style===3?58:68;
   const x=u+(160-W)*.5,y=v+18+(street?17:r%2*3);
   const shadow=g.createLinearGradient(x,y-8,x,y+H+8);
   shadow.addColorStop(0,'#29272ad5');shadow.addColorStop(.7,'#34383687');shadow.addColorStop(1,'#ab9b8654');
   g.fillStyle=shadow;g.fillRect(x-8,y-8,W+16,H+16);
   g.fillStyle=ci%2?'#a89b88':'#707b76';g.fillRect(x-3,y-3,W+6,H+6);
   const reflection=g.createLinearGradient(x,y,x+W*.44,y+H);
   reflection.addColorStop(0,metal?'#6a8992':'#687794');reflection.addColorStop(.38,'#73868a');
   reflection.addColorStop(.62,clay?'#485a5c':'#55666b');reflection.addColorStop(1,'#344246');g.fillStyle=reflection;g.fillRect(x,y,W,H);
   // Old building, sky and passing mass reflected with distinct breaks per pane.
   g.fillStyle='#c5d1cb24';g.beginPath();g.moveTo(x,y+H*.13);g.lineTo(x+W,y+H*.06);g.lineTo(x+W,y+H*.18);g.lineTo(x,y+H*.35);g.fill();
   g.fillStyle='#2c444644';g.fillRect(x,y+H*.63,W,H*.37);
   g.fillStyle='#cad4c332';
   for(let j=1;j<4;j++)g.fillRect(x+j*W/4,y+H*(.63-j%2*.077),W*.16,H*.18+j);
   if((s+2*r+ci)%6===1){
    const blind=g.createLinearGradient(x,y,x,y+H);blind.addColorStop(0,'#7e7465');blind.addColorStop(1,'#9b8c72');
    g.fillStyle=blind;g.fillRect(x+2,y+2,W-4,H*.63);
    for(let j=5;j<H*.63;j+=5){g.fillStyle=j%2===0?'#544b425c':'#ded1b752';g.fillRect(x+2,y+j,W-4,.6);}
    ge.fillStyle='#80664a';ge.fillRect(x+3,y+3,W-7,H-7);
   }
   g.fillStyle='#343b3a';g.fillRect(x+W*.48,y,2,H);
   if(style!==3)g.fillRect(x,y+H*.63,W,2.7);
   g.fillStyle='#bcc2ad57';g.fillRect(x+W*.48+2,y,1,H);g.fillRect(x-5,y+H+3,W+10,3);
   g.fillStyle='#514a4144';g.fillRect(x-5,y+H+6,W+10,2);
  }
  for(let r=0;r<rows;r++){
   g.fillStyle='#292b2a3c';g.fillRect(0,r*128,w,3);g.fillStyle='#c8c4b532';g.fillRect(0,r*128+3,w,2);
  }
 }));
 const mat=new T.MeshStandardMaterial({map,roughness:ci===4||ci===7?.44:.79,bumpMap:map,bumpScale:.044,metalness:ci===4?.11:.042,emissive:0xffffff,emissiveMap:tex(glow),emissiveIntensity:.045});
 mat.userData.tint=wallHues[ci];facadeMats[k]=mat;return mat;
}
const colliders=[];
function bounds(x,z,w,d){colliders.push([x-w/2,z-d/2,x+w/2,z+d/2]);}
const plane=new T.PlaneGeometry(1,1);
const signCache={};
function sign(text,color){let k=text+color;if(!signCache[k])signCache[k]=new T.MeshStandardMaterial({map:tex(makeCanvas(512,100,(g,w,h)=>{
 g.fillStyle=color;g.fillRect(0,0,w,h);g.strokeStyle='#efdbc59c';g.lineWidth=2;g.strokeRect(6,6,w-12,h-12);
 g.fillStyle='#fff3d7';g.font='bold 42px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2,w-40);
 })),roughness:.55,emissive:new T.Color(color),emissiveIntensity:.16});return signCache[k];}
function slab(x,z,w,d){box(mats.concrete,x,.095,z,w,.22,d,0,false);}
const windowGlass=[m(0x576b73,.17,.40),m(0x4d6263,.24,.43),m(0x6a7780,.25,.40)];
const stucco=[m(0xbbb3a0),m(0x9a8b78),m(0xb0aa9b)];for(const a of stucco)flatSurface(a,surfaces.concrete,2.71,.41);
const visor=[m(0x466058,.59,.12),m(0x8a4e45,.76),m(0x3b525d,.66),m(0x96765d,.69)];
function building(x,z,w,d,levels,ci,front=1,shop=''){
 const h=levels*3.27,variant=(Math.abs(Math.round((x+z)*43))+ci)%5;
 const facadeAt=(Y,W,D,L)=>{
  const H=L*3.27, cx=Math.max(2,Math.round(W/3.53)),cz=Math.max(2,Math.round(D/3.4));
  box(variant%2?mats.roof:stucco[ci%3],x,Y+H*.5,z,W-.065,H,D-.065);
  const cv=facade(ci,cx,L),cv2=facade(ci,cz,L);
  for(const s of [-1,1]){
   inst(plane,cv,x,Y+H*.5,z+s*D*.5,W,H,1,s===1?0:Math.PI,false);
   inst(plane,cv2,x+s*W*.5,Y+H*.5,z,D,H,1,s*Math.PI*.5,false);
   const faceZ=z+s*(D*.5+.036);
   const faceX=x+s*(W*.5+.036);
   for(let k=0;k<L;k++){
    const yy=Y+k*3.27+.65;const exterior=ci===0||ci===2||ci===6;
    if(exterior||variant===2){
     box(stucco[ci%3],x,yy-.11,faceZ,W,.093,.17,0,false);
     box(stucco[ci%3],faceX,yy-.11,z,.17,.093,D,0,false);
    }
    // Small, actual window sill projections on the first three floors.
    if(k<3&&s===front)for(let j=0;j<cx;j++){
     box(variant<2?mats.trim:stucco[ci%3],x+((j+.5)/cx-.5)*W,yy,faceZ,W/cx*.67,.109,.36,0,false);
    }
   }
   for(const j of [-1,1]){
    box(variant<3?stucco[ci%3]:mats.iron,x+j*(W*.5-.071),Y+H*.5,faceZ,.144,H,.125,0,false);
    box(variant<3?stucco[ci%3]:mats.iron,faceX,Y+H*.5,z+j*(D*.5-.071),.126,H,.145,0,false);
   }
  }
 };
 const land=.205, setback=levels>=4&&variant%2===1;
 const lower=setback?levels-1:levels;
 facadeAt(land,w,d,lower);
 const lowerY=land+3.27*lower;
 if(setback){
  box(mats.trim,x,lowerY+.09,z,w+.24,.23,d+.23);
  facadeAt(lowerY,w*.77,d*.72,1);
 }
 const volW=setback?w*.77:w,volD=setback?d*.72:d;
 for(const s of [-1,1]){
  box(variant%3?stucco[ci%3]:mats.iron,x,land+h+.235,z+s*volD*.5,volW+.23,.48,.28);
  box(variant%3?stucco[ci%3]:mats.iron,x+s*volW*.5,land+h+.235,z,.28,.48,volD+.23);
  box(mats.trim,x,land+h+.49,z+s*volD*.5,volW+.30,.058,.388,0,false);
 }
 const v=variant*.28;
 box(mats.roof,x+volW*.17,land+h+.58,z-volD*.14,volW*.24,1.10+v,volD*.23);
 if(variant%2===0||levels>5){
  for(let i=0;i<2;i++){
   const u=x-.69+i*.99,zz=z+volD*.212;
   box(mats.iron,u,land+h+.42,zz,.85,.68,1.02);box(mats.rail,u,land+h+.43,zz+.52,.71,.45,.037,0,false);
   for(let r=0;r<6;r++)box(mats.dark,u,land+h+.21+r*.074,zz+.544,.65,.019,.031,0,false);
  }
  box(mats.iron,x+volW*.21,land+h+1.43,z,.082,2.88,.081,0,false);
  box(mats.iron,x+volW*.21,land+h+2.72,z,.79,.041,.063,0,false);
 }
 if(shop){
  const s=front,zz=z+s*d*.5;
  box(variant%2?stucco[ci%3]:mats.dark,x,1.803,zz,w*.94,3.08,.22);
  for(let i=-1;i<=1;i++){
   const sx=x+i*w*.276;
   box(windowGlass[(ci+i+4)%3],sx,1.82,zz+s*.167,w*.249,2.47,.062,0,false);
   for(let r=-1;r<=1;r++){
    box(mats.iron,sx+r*w*.118,1.86,zz+s*.235,.089,2.61,.079,0,false);
   }
   box(mats.trim,sx,.59,zz+s*.212,w*.255,.12,.078,0,false);
   box(mats.trim,sx,2.67,zz+s*.212,w*.254,.063,.073,0,false);
   box(mats.iron,sx,1.24,zz+s*.22,w*.251,.047,.09,0,false);
  }
  const shade=visor[ci%4];
  box(shade,x,3.1,zz+s*.634,w*.92,.20,1.33,0,true);
  const title=sign(shop,['#354e4d','#593d37','#3b4d55','#584b39'][ci%4]);
  inst(plane,title,x,3.35,zz+s*.188,w*.62,.53,1,s>0?0:Math.PI,false);
  for(let i=-1;i<=1;i++)box(mats.iron,x+i*w*.35,3.29,zz+s*.78,.08,.47,.11,0,false);
  for(let i of [-1,1]){
   box(mats.iron,x+i*w*.437,.64,zz+s*.84,1.01,1.00,.66);
   inst(gSphere,ci%2?mats.leaf1:mats.leaf3,x+i*w*.437,1.27,zz+s*.84,.53,.60,.49);
   box(mats.trim,x+i*w*.437,.22,zz+s*.84,1.08,.154,.70);
  }
 }
 bounds(x,z,w,d);
}
const landmarkJobs=[];
function landmark(id,x,z,w,d,levels,ci,front,shop,yaw){
 if(!harborKit[id])return false;
 const turned=Math.abs(Math.sin(yaw))>.65;
 const a={id,x,z,w:turned?d:w,d:turned?w:d,h:id==='saltworks'?8.5:id==='marina'?13.23:10.66,yaw,base:.207};
 // The preserved-lot collider is smaller than the front steps and overhang.
 bounds(x,z,w*.935,d*.937);
 const kit=harborKit[id];
 if(isWebGL){
  placeStreet(kit,a,scene,cpuObjects,()=>{renderer.shadowMap.needsUpdate=true;refDirty=true;}).then(ok=>{if(!ok){building(x,z,w,d,levels,ci,front,shop);flush();}});
 }else landmarkJobs.push(placeStreet(kit,a,scene,cpuObjects,()=>{}));
 const face=turned?(yaw>0?1:-1):0;
 const title=sign(shop,id==='marina'?'#3e5a56':id==='saltworks'?'#4b6060':'#5b4238');
 const side=turned?1:Math.cos(yaw)>0?1:-1;
 const outX=turned?x+face*(w*.5+.035):x;
 const outZ=turned?z:z+side*(d*.5+.035);
 inst(plane,title,outX,3.84,outZ,Math.min(6.3,{saltworks:a.w,marina:a.w*.74,brickworks:a.w}[id]*.70),.52,1,yaw,false);
 return true;
}
function tree(x,z,s=1){
 box(mats.curb,x,.26,z,2.25,.18,2.25,0,false);box(mats.sand,x,.37,z,1.85,.08,1.85,0,false);
 inst(gCylinder,mats.wood,x,1.65*s,z,.14*s,3.2*s,.14*s);
 for(let j=0;j<8;j++){const a=j*2.399;const r=j===0?0:rr(.38,1.32)*s;
 inst(gSphere,pick([mats.leaf1,mats.leaf2,mats.leaf3]),x+Math.cos(a)*r,(3.2+rr(-.35,1.1))*s,z+Math.sin(a)*r,rr(.84,1.45)*s,rr(.67,1.3)*s,rr(.82,1.4)*s,a);}
}
function lamp(x,z,dir=1){inst(gCylinder,mats.iron,x,2.85,z,.062,5.5,.062);box(mats.iron,x+dir*.46,5.59,z,1.05,.075,.075);box(mats.lamp,x+dir*.89,5.53,z,.36,.115,.22,0,false);}
function bench(x,z){box(mats.wood,x,.55,z,2,.13,.55);box(mats.wood,x,.88,z-.24,2,.36,.1);for(const j of [-.73,.73])box(mats.iron,x+j,.28,z,.09,.56,.4);}
const paintTex=tex(makeCanvas(256,256,(g,w,h)=>{
 g.fillStyle='#ede5c9';g.fillRect(0,0,w,h);
 for(let i=0;i<4590;i++){
  const x=rr(0,w),y=rr(0,h),px=rr(1,4);
  g.fillStyle=i%3===0?'#6d675c68':'#a6a0955a';g.fillRect(x,y,px,rr(1,3));
 }
}));
mats.lane.map=paintTex;mats.lane.bumpMap=paintTex;mats.lane.bumpScale=.035;
mats.yellow.map=paintTex;mats.yellow.bumpMap=paintTex;mats.yellow.bumpScale=.035;
const metalGrate=m(0x505553,.74,.34);
function grate(x,z,ry){
 box(mats.iron,x,.035,z,.79,.055,.45,ry,false);
 for(let i=-3;i<=3;i++){const d=i*.091;box(metalGrate,x+Math.cos(ry)*d,.068,z-Math.sin(ry)*d,.048,.021,.387,ry,false);}
}
const streetX=[-92,-46,0,46,92,126],streetZ=[-157,-111,-65,-19,27,73];
const shops=['PORT COFFEE','潮汐書店','MORNING BAKERY','和海食堂','BAY MOTORS','MARINA HOTEL','港口市場','海角唱片','SEAWALL PRINT','NORTH PIER'];
for(const x of streetX)for(const z of streetZ)if(x!==126){grate(x-4.66,z+6.2,0);grate(x+4.66,z-6.2,0);}
const pockets=new Set(['2:3','4:2','0:1']);
for(let i=0;i<streetX.length-1;i++)for(let j=0;j<streetZ.length-1;j++){
 const a=streetX[i],b=streetX[i+1],c=streetZ[j],d=streetZ[j+1],x=(a+b)/2,z=(c+d)/2,w=b-a-10.5,depth=d-c-10.5;
 slab(x,z,w,depth);for(const s of [-1,1]){
 box(mats.curb,x,.14,z+s*(depth/2-.09),w,.16,.19,0,false);box(mats.curb,x+s*(w/2-.09),.14,z,.19,.16,depth,0,false);
 }
 if(pockets.has(i+':'+j)){
  box(mats.grass,x,.18,z,w-3,.13,depth-4);
  box(mats.curb,x,.25,z,w-4,.09,2.8);
  box(mats.curb,x,.25,z,2.8,.09,depth-4);
  for(const dx of [-1,1])for(const dz of [-1,1])tree(x+dx*(w*.29),z+dz*depth*.29,1.16);
  bench(x-4,z+2);bench(x+4,z-2);
 }else{
  for(const side of [-1,1])for(const col of [-1,1]){
   const hero=(i===1&&j===3&&side===1&&col===1)?['saltworks','港灣修造所',Math.PI/2]:
    (i===1&&j===2&&side===1&&col===1)?['brickworks','紅磚市場',0]:
    (i===2&&j===2&&side===1&&col===-1)?['marina','海灣旅寓',0]:
    (i===1&&j===2&&side===-1&&col===-1)?['brickworks','潮汐書店',Math.PI/2]:
    (i===4&&j===3&&side===1&&col===1)?['saltworks','白塔鹽倉',Math.PI/2]:null;
   if(random()<.12&&!hero){tree(x+col*(w*.247),z+side*depth*.27,1.1);continue;}
   const wi=w*.43-rr(.1,1.5),de=depth*.38-rr(.0,2.1);
   const high=(i>=2&&i<=3&&j<3);const levels=high?Math.floor(rr(4,9)):Math.floor(rr(2,6));
   const xx=x+col*w*.238,zz=z+side*depth*.25,ci=Math.floor(rr(0,8)),shop=random()>.43?pick(shops):'';
   if(!hero||!landmark(hero[0],xx,zz,wi,de,levels,ci,side,hero[1],hero[2]))building(xx,zz,wi,de,levels,ci,side,shop);
  }
  tree(x-w*.43,z+depth*.46,.86);tree(x+w*.43,z-depth*.46,.95);
 }
 for(const s of [-1,1]){lamp(x+w*.33,z+s*(depth*.5-1),s);lamp(x-w*.32,z+s*(depth*.5-1),-s);}
 // sidewalk brick joints
 for(let u=-depth/2+2;u<depth/2;u+=2.15){box(mats.trim,x+w*.484,.209,z+u,.5,.008,.022,0,false);box(mats.trim,x-w*.484,.209,z+u,.5,.008,.022,0,false);}
}
for(const x of streetX)for(let z=-151;z<72;z+=4.3)if(streetZ.every(v=>Math.abs(v-z)>5.4)){box(mats.yellow,x,.033,z,.083,.013,1.87,0,false);box(mats.lane,x-4.68,.029,z,.055,.009,4.3,0,false);box(mats.lane,x+4.68,.029,z,.055,.009,4.3,0,false);}
for(const z of streetZ)for(let x=-86;x<132;x+=4.3)if(streetX.every(v=>Math.abs(v-x)>5.4)){box(mats.lane,x,.026,z,1.86,.014,.087,0,false);}
for(const x of streetX)for(const z of streetZ)if((Math.round(x+z)%3)!==0||x===0){
 for(let k=-3;k<=3;k++){box(mats.lane,x+k*1.16,.045,z-5.45,.64,.02,2.4,0,false);box(mats.lane,x-5.45,.044,z+k*1.16,2.4,.02,.64,0,false);}
}
const rockM=[m(0x5f5a4e),m(0x797467),m(0x4e5753),m(0x716c61)];
const grassM=[m(0x617540,.94),m(0x788553,.96),m(0x495832,.97),m(0x8b9261,.96)];
const grassBlade=new T.PlaneGeometry(1,1);
for(const mat of grassM)mat.side=T.DoubleSide;
function tuft(x,y,z,size){
 for(let k=0;k<4;k++)inst(grassBlade,pick(grassM),x+rr(-.15,.15)*size,y+rr(.08,.15)*size,z+rr(-.15,.15)*size,rr(.017,.037)*size,rr(.16,.42)*size,1,k*.83+rr(0,.7),false);
}
for(const [i,j] of [[2,3],[4,2],[0,1]])for(let t=0;t<81;t++){
 const x=(streetX[i]+streetX[i+1])/2+rr(-11,11),z=(streetZ[j]+streetZ[j+1])/2+rr(-13,13);
 tuft(x,.24,z,rr(.75,1.15));
}
function strip(left,right,y,z1,z2,mat){
 const p1=left(z1),p2=right(z1),p3=right(z2),p4=left(z2);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([p1,y,z1,p2,y,z1,p3,y,z2,p4,y,z2],3));
 geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geo.setIndex([0,2,1,0,3,2]);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;scene.add(mesh);
}
for(let z=-163;z<82;z+=3.35){
 const next=Math.min(82,z+3.35),zc=(z+next)/2,sx=shore(zc);
 if(isWebGL){
  strip(()=>131.2,boardwalkEnd,.225,z,next,mats.concrete);
  strip(boardwalkEnd,q=>shore(q)-.31,.16,z,next,mats.sand);
 }
 if(piers.every(p=>Math.abs(zc-p)>5.0)){
  const railX=boardwalkEnd(zc)-.38, railYaw=-Math.atan2(shore(next)-shore(z),next-z);
  box(mats.rail,railX,.805,zc,.064,1.13,.085,0,false);
  box(mats.rail,railX,1.38,zc,.086,.075,3.55,railYaw,false);
  box(mats.rail,railX,1.04,zc,.049,.045,3.52,railYaw,false);
  for(let j=0;j<4;j++){
   const rz=zc+rr(-1.6,1.6),rx=shore(rz)+rr(-1.42,.48);
   inst(gSphere,pick(rockM),rx,.095,rz,rr(.32,.87),rr(.19,.62),rr(.28,.87),rr(0,TAU),true);
  }
 }
 if(isWebGL&&z<75&&z>-159){
  for(let j=0;j<4;j++){const q=zc+rr(-.7,.7);tuft(boardwalkEnd(q)+rr(.08,1.0),.18,q,rr(.76,1.45));}
 }
}
for(let z=-157;z<76;z+=17){const x=132.3;lamp(x,z,1);bench(x+1,z+4);if(z%3!==0)tree(x+.5,z+8,.70);}
const woodGrain=tex(makeCanvas(256,512,(g,w,h)=>{
 g.fillStyle='#806a54';g.fillRect(0,0,w,h);for(let i=0;i<840;i++){g.fillStyle=random()<.5?'#30272038':'#c4a0816a';g.fillRect(rr(0,w),rr(0,h),rr(1,5),rr(4,111));}
 for(let x=0;x<w;x+=43){g.fillStyle='#483a2d';g.fillRect(x,0,2,h);g.fillStyle='#9d8063';g.fillRect(x+2,0,2,h);}
}));
const decking=new T.MeshStandardMaterial({map:woodGrain,bumpMap:woodGrain,bumpScale:.045,roughness:.89,color:0xb7a895});
for(const z of piers){
 const x0=shore(z)-4,x1=pierEnd(z)+.72,w=x1-x0;
 box(decking,(x0+x1)*.5,.272,z,w,.55,4.6);
 for(let x=x0+.45;x<x1;x+=.39)box(mats.wood,x,.55,z,.021,.013,4.52,0,false);
 for(let x=x0+1;x<x1;x+=3.55)for(const q of [-1,1]){inst(gCylinder,mats.wood,x,.12,z+q*1.96,.18,1.55,.18);box(mats.iron,x,.87,z+q*2.19,.074,.67,.074,0,false);box(mats.rail,x+1.2,1.19,z+q*2.19,2.6,.065,.071,0,false);}
}
const beaconWalls=m(0xd3c7aa),beaconStripe=m(0x893e39),beaconGlass=m(0x468892,.16,.66);
const beaconCore=new T.MeshStandardMaterial({color:0xffda99,emissive:0xffa040,emissiveIntensity:1.7});
const lighthouseX=pierEnd(piers[1])-1.12, lighthouseZ=piers[1], lightCyl=new T.CylinderGeometry(1,1,1,28);
bounds(lighthouseX,lighthouseZ,2.43,2.43);
for(let i=0;i<8;i++)inst(isWebGL?lightCyl:gCylinder,i%3===2?beaconStripe:beaconWalls,lighthouseX,(i+.5)*1.30+.55,lighthouseZ,1.35-i*.064,1.31,1.35-i*.064);
inst(gCylinder,mats.iron,lighthouseX,11.14,lighthouseZ,1.4,.25,1.4);
inst(gCylinder,beaconGlass,lighthouseX,11.9,lighthouseZ,.81,1.4,.81);
inst(gCylinder,beaconCore,lighthouseX,12,lighthouseZ,.38,.58,.38);
inst(gCylinder,beaconStripe,lighthouseX,12.79,lighthouseZ,1.05,.26,1.05);
inst(gCylinder,mats.iron,lighthouseX,13.11,lighthouseZ,.09,.58,.09);
const buoyM=m(0xa65937,.64);
for(let i=0;i<14;i++){const z=-148+i*16.4,x=shore(z)+rr(8.0,17.2);inst(gSphere,buoyM,x,.15,z,.29,.34,.29,0,false);}
for(let i=0;i<19;i++)box(mats.grass,rr(-230,-109),-1.7,rr(-206,95),rr(9,28),rr(2.1,6.4),rr(9,31),rr(0,2),false);
const hillM=[m(0x57676c),m(0x66777a),m(0x526567)];
for(let i=0;i<25;i++)inst(gSphere,pick(hillM),rr(-275,206),rr(-19,-10),rr(-277,-218),rr(28,68),rr(15,33),rr(18,43),rr(0,3),false);
const carColors=[0x405e6b,0x9f513f,0xb5b0a2,0x546f70,0x907559,0x303c45];
function car(color,detail=false){const g=sedan(color,detail);scene.add(g);return g;}
const parked=[];
for(let j=0;j<18;j++){let x=pick(streetX.slice(0,5))+pick([-3.49,3.49]),z=rr(-145,65);if(!streetZ.every(v=>Math.abs(v-z)>8))continue;const c=car(pick(carColors));c.position.set(x,0,z);c.rotation.y=pick([0,Math.PI]);parked.push(c);}
const playerCar=car(0x415c68,true);playerCar.position.set(-3.15,0,10);playerCar.rotation.y=0;
const traffic=[];
for(let j=0;j<6;j++){const c=car(carColors[(j+2)%carColors.length]); const x=streetX[j]+(j%2?1.8:-1.8);c.position.set(x,0,(-159+j*37)%224);c.rotation.y=j%2?Math.PI:0;traffic.push([c,j%2?1:-1,rr(4,7)]);}
function pedestrian(i){
 const {g,stride}=person(i);scene.add(g);
 return {g,stride,x:i%7===0?133:streetX[i%5]+(i%2?6.05:-6.05),z:rr(-138,64),dir:i%2?1:-1,speed:rr(.55,1.25),ph:rr(0,TAU)};
}
const pedestrians=Array.from({length:touch?12:22},(_,i)=>pedestrian(i));
await Promise.all(landmarkJobs);flush();
let running=false,night=0,nightGoal=0,yaw=.06,pitch=-.03,drive=false,carSpeed=0, walkPhase=0, firstTime=0, photo=false,photoOrigin=null;
const player={x:.8,z:16,dist:0};
const roadBounds={x0:-98,x1:136,z0:-162,z1:79};
const held=new Set();const pointer={id:null,x:0,y:0},stick={id:null,x:0,y:0};
const skyColorDay=new T.Color(0xa5b2b1),skyColorNight=new T.Color(0x344760),sunDay=new T.Color(0xffd0a1),sunNight=new T.Color(0x89a9da);
const gMap=$('map').getContext('2d');
function clearPointer(){held.clear();stick.id=null;stick.x=stick.y=0;$('knob').style.transform='';pointer.id=null;}
function pass(x,z,r){
 const edge=drive?131.08:coastLimit(z,r);
 if(x<roadBounds.x0+r||x>edge-r||z<roadBounds.z0+r||z>roadBounds.z1-r)return false;
 for(const [x0,z0,x1,z1] of colliders)if(x>x0-r&&x<x1+r&&z>z0-r&&z<z1+r)return false;
 return true;
}
function movement(x,z,dx,dz,r){
 if(pass(x+dx,z,r))x+=dx;
 if(pass(x,z+dz,r))z+=dz;
 return [x,z];
}
function walkHeight(x,z){const pier=pierAt(z);if(pier!==undefined&&x>shore(pier)-4)return .55;if(x>131)return .225;const avenueX=streetX.some(n=>Math.abs(x-n)<5.28),avenueZ=streetZ.some(n=>Math.abs(z-n)<5.28);return !avenueX&&!avenueZ?.22:0;}
function district(x,z){return pierAt(z)!==undefined&&x>shore(z)-3.8?'白塔棧橋':x>112?'岩灣海岸':z<-90?'北碼頭':x<-23?'舊城街區':x>35?'港口市場':z>31?'南岸公園':'港灣大道';}
const allCars=[playerCar,...parked,...traffic.map(x=>x[0])];
function drawMap(){
 const cx=player.x,cz=player.z,dim=140,s=1.09;gMap.fillStyle='#162c36';gMap.fillRect(0,0,dim,dim);
 const mx=x=>70+(x-cx)*s,mz=z=>70+(z-cz)*s;
 gMap.fillStyle='#2b5567';gMap.beginPath();gMap.moveTo(150,0);
 for(let y=0;y<=140;y+=4)gMap.lineTo(mx(shore(cz+(y-70)/s)),y);
 gMap.lineTo(150,140);gMap.closePath();gMap.fill();
 gMap.strokeStyle='#c2aa83';gMap.lineWidth=2;
 for(const z of piers){gMap.beginPath();gMap.moveTo(mx(shore(z)-3),mz(z));gMap.lineTo(mx(pierEnd(z)),mz(z));gMap.stroke();}
 gMap.fillStyle='#354650';for(const x of streetX)gMap.fillRect(mx(x)-4,0,8,dim);for(const z of streetZ)gMap.fillRect(0,mz(z)-4,Math.min(140,mx(136)),8);
 gMap.fillStyle='#617378';for(const [x0,z0,x1,z1] of colliders)if(Math.abs(x0-cx)<95&&Math.abs(z0-cz)<95)gMap.fillRect(mx(x0),mz(z0),(x1-x0)*s,(z1-z0)*s);
 if(!drive){gMap.fillStyle='#98bec6';gMap.fillRect(mx(playerCar.position.x)-2,mz(playerCar.position.z)-3,4,6);}
 gMap.save();gMap.translate(70,70);gMap.rotate(-yaw);gMap.fillStyle='#ffd6a5';gMap.beginPath();gMap.moveTo(0,-8);gMap.lineTo(5,5);gMap.lineTo(0,2);gMap.lineTo(-5,5);gMap.closePath();gMap.fill();gMap.restore();
 gMap.font='bold 12px system-ui';gMap.fillStyle='#e2ecea';gMap.fillText('N',8,13);
 $('loc').textContent=(drive?Math.round(Math.abs(carSpeed)*3.6)+' km/h · ':'')+district(cx,cz);
}
function status(s){$('flash').textContent=s;clearTimeout(status.timer);status.timer=setTimeout(()=>$('flash').textContent='',1800);}
function nearCar(){return Math.hypot(playerCar.position.x-player.x,playerCar.position.z-player.z)<7.4;}
function useVehicle(){
 if(!running)return;
 if(drive){
  let x=playerCar.position.x+Math.cos(playerCar.rotation.y)*2.35,z=playerCar.position.z-Math.sin(playerCar.rotation.y)*2.35;
  if(!pass(x,z,.35)){x=playerCar.position.x-Math.cos(playerCar.rotation.y)*2.35;z=playerCar.position.z+Math.sin(playerCar.rotation.y)*2.35;}
  if(!pass(x,z,.35)){status('旁邊沒有下車空間');return;}
  drive=false;carSpeed=0;player.x=x;player.z=z;yaw=playerCar.rotation.y;pitch=-.03;status('步行模式');
 }else if(nearCar()){drive=true;carSpeed=0;yaw=playerCar.rotation.y;pitch=-.09;status(touch?'左搖桿開車、向後煞車':'W 加速 · S 煞車／倒車 · E 下車');}
 else status('靠近起點的藍灰色轎車即可上車');
}
function reset(){drive=false;carSpeed=0;player.x=.8;player.z=16;player.dist=0;yaw=.06;pitch=-.03;playerCar.position.set(-3.15,0,10);playerCar.rotation.y=0;if(running)status('回到港灣大道');}
function resize(){camera.fov=photo?53:66;renderer.setPixelRatio(detail===2?Math.min(devicePixelRatio,1.75):detail===1?Math.min(devicePixelRatio,1.28):.92);renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();refDirty=true;}
addEventListener('resize',resize);resize();
$('quality').textContent=isWebGL?['省電','平衡','清晰'][detail]:'相容模式';
$('quality').disabled=!isWebGL;
$('quality').addEventListener('click',()=>{detail=(detail+2)%3;$('quality').textContent=['省電','平衡','清晰'][detail];floor.material.uniforms.uReflect.value=detail?1:0;renderer.shadowMap.enabled=!!detail;renderer.shadowMap.needsUpdate=!!detail;resize();status(['省電：關閉即時反射','平衡畫質','清晰畫質'][detail]);});
$('time').addEventListener('click',()=>{nightGoal=1-nightGoal;$('time').textContent=nightGoal?'日景':'入夜';refDirty=true;});
function goCoast(){
 if(!running)return;
 drive=false;carSpeed=0;clearPointer();player.x=boardwalkEnd(-51)-2.3;player.z=-51;player.dist=0;yaw=-2.12;pitch=-.065;refDirty=true;
 status('岩灣海岸 · 沿步道可走到白塔棧橋');
}
$('coast').addEventListener('click',goCoast);
$('reset').addEventListener('click',reset);$('ride').addEventListener('click',useVehicle);
$('start').addEventListener('click',()=>{sound.start();running=true;$('cover').hidden=true;$('touch').hidden=!touch;status(touch?'左搖桿移動，拖曳街景轉向':'按 WASD 移動，拖曳街景轉向');});
function photoMode(on){photo=on;$('ui').style.visibility=on?'hidden':'';clearPointer();resize();}
$('phase').onclick=()=>photoMode(true);
addEventListener('keydown',e=>{if(running&&!e.repeat&&(e.key.toLowerCase()==='c'||photo&&e.key==='Escape'))photoMode(!photo);});
renderer.domElement.addEventListener('pointerdown',e=>{if(photo)photoOrigin=[e.clientX,e.clientY];});
renderer.domElement.addEventListener('pointerup',e=>{if(photo&&photoOrigin&&Math.hypot(e.clientX-photoOrigin[0],e.clientY-photoOrigin[1])<6)photoMode(false);photoOrigin=null;});
const keys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','e','r',' ']);
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!running||!keys.has(k))return;e.preventDefault();if(e.repeat&&k==='e')return;if(k==='e')useVehicle();if(k==='r')reset();held.add(k);});
addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));addEventListener('blur',clearPointer);
renderer.domElement.addEventListener('pointerdown',e=>{if(!running||pointer.id!==null)return;pointer.id=e.pointerId;pointer.x=e.clientX;pointer.y=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});
renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==pointer.id)return;const d=touch?.006:.0043;yaw-=(e.clientX-pointer.x)*d;pitch=clamp(pitch-(e.clientY-pointer.y)*d,-1.1,.89);pointer.x=e.clientX;pointer.y=e.clientY;});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(ev,e=>{if(e.pointerId===pointer.id)pointer.id=null;});
const moveStick=e=>{const b=$('touch').getBoundingClientRect(),x=(e.clientX-(b.left+b.width/2))/43,y=(e.clientY-(b.top+b.height/2))/43,d=Math.max(1,Math.hypot(x,y));stick.x=x/d;stick.y=y/d;$('knob').style.transform='translate('+Math.round(stick.x*35)+'px,'+Math.round(stick.y*35)+'px)';};
$('touch').addEventListener('pointerdown',e=>{if(stick.id!==null)return;e.preventDefault();stick.id=e.pointerId;$('touch').setPointerCapture(e.pointerId);moveStick(e);});
$('touch').addEventListener('pointermove',e=>{if(e.pointerId===stick.id)moveStick(e);});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('touch').addEventListener(ev,e=>{if(e.pointerId===stick.id){stick.id=null;stick.x=stick.y=0;$('knob').style.transform='';}});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();clearPointer();$('cover').hidden=false;$('notice').textContent='3D 畫面暫停。請重新載入頁面以繼續。';$('start').disabled=true;});
function animate(ms){
 requestAnimationFrame(animate);const dt=Math.min(.05,(ms-(firstTime||ms))/1000);firstTime=ms;frame++;
 night+=(nightGoal-night)*Math.min(1,dt*2.25);
 skyMat.uniforms.night.value=night;floor.material.uniforms.uTime.value=ms/1000;floor.material.uniforms.uNight.value=night;
 water.update(ms*.001,night,detail?1:0,camera);
 sun.intensity=3.1-2.65*night;sun.color.copy(sunDay).lerp(sunNight,night);ambient.intensity=2.05-1.36*night;scene.environmentIntensity=.82-.36*night;scene.fog.color.copy(skyColorDay).lerp(skyColorNight,night);
 mats.lamp.emissiveIntensity=.13+2.5*night;for(const k in facadeMats)facadeMats[k].emissiveIntensity=.07+1.75*night;
 let f=(held.has('w')||held.has('arrowup')?1:0)-(held.has('s')||held.has('arrowdown')?1:0)-stick.y;
 let s=(held.has('d')||held.has('arrowright')?1:0)-(held.has('a')||held.has('arrowleft')?1:0)+stick.x;
 f=clamp(f,-1,1);s=clamp(s,-1,1);
 const xPre=player.x,zPre=player.z;
 if(running&&drive){
  const c=playerCar;
  if(f>.08)carSpeed+=dt*7.4*f;
  else if(f<-.08)carSpeed+=dt*(carSpeed>0?18:5.5)*f;
  else carSpeed*=Math.pow(.49,dt);
  if(held.has(' '))carSpeed*=Math.pow(.015,dt);
  carSpeed=clamp(carSpeed,-6,19);c.rotation.y-=s*dt*clamp(Math.abs(carSpeed)*.18,.0,1.49)*(carSpeed<0?-1:1);
  const dx=-Math.sin(c.rotation.y)*carSpeed*dt,dz=-Math.cos(c.rotation.y)*carSpeed*dt;
  const [nx,nz]=movement(c.position.x,c.position.z,dx,dz,1.1);
  if(Math.hypot(nx-c.position.x,nz-c.position.z)+.03<Math.hypot(dx,dz))carSpeed*=.3;
  c.position.set(nx,.045,nz);player.x=nx;player.z=nz;for(const w of c.userData.wheels)w.rotation.z-=carSpeed*dt/.35;
  if(pointer.id===null){const dYaw=Math.atan2(Math.sin(c.rotation.y-yaw),Math.cos(c.rotation.y-yaw));yaw+=dYaw*Math.min(1,dt*3.9);}
  const cx=player.x+Math.sin(yaw)*6.4,cz=player.z+Math.cos(yaw)*6.4;
  const camClear=pass(cx,cz,.12);
  camera.position.set(camClear?cx:player.x,camClear?3.01:1.46,camClear?cz:player.z);
  camera.lookAt(player.x-Math.sin(yaw)*5,1.17+pitch*5,player.z-Math.cos(yaw)*5);
 }else{
  const speed=(held.has('shift')?7:4.1)*dt/(Math.max(1,Math.hypot(f,s)));
  const dx=(s*Math.cos(yaw)-f*Math.sin(yaw))*speed,dz=(-f*Math.cos(yaw)-s*Math.sin(yaw))*speed;
  if(running){[player.x,player.z]=movement(player.x,player.z,dx,dz,.34);player.dist+=Math.hypot(dx,dz);}
  walkPhase+=(clamp(Math.hypot(f,s),0,1)-walkPhase)*Math.min(1,dt*8);
  const h=1.66+walkHeight(player.x,player.z)+Math.sin(player.dist*5)*walkPhase*.033;
  camera.position.set(player.x,h,player.z);
  camera.lookAt(player.x-Math.sin(yaw)*Math.cos(pitch),h+Math.sin(pitch),player.z-Math.cos(yaw)*Math.cos(pitch));
 }
 for(const [c,dir,speed] of traffic){c.position.z+=dt*speed*dir;if(c.position.z>81)c.position.z=-162;if(c.position.z<-162)c.position.z=81;}
 for(const a of pedestrians){a.z+=dt*a.speed*a.dir;if(a.z>72)a.z=-154;if(a.z<-154)a.z=72;a.g.position.set(a.x,walkHeight(a.x,a.z),a.z);a.g.rotation.y=a.dir===1?Math.PI:0;const dist=Math.hypot(a.x-player.x,a.z-player.z);if(isWebGL){a.g.visible=dist<(touch?70:104);if(a.g.visible&&(dist<30||frame%3===0))a.stride(a.ph+ms*.007*Math.max(.7,a.speed),dist);}}
 $('tip').hidden=!running||drive||!nearCar()||touch;$('tip').textContent='E · 駕駛藍灰色轎車';
 $('ride').hidden=!touch||!running||(!drive&&!nearCar());$('ride').textContent=drive?'下車':'上車';
 if(frame%5===0)drawMap();
 if(running&&frame%3===0){
  const distance=shore(player.z)-player.x;
  const nearest=traffic.reduce((best,[c])=>Math.min(best,Math.hypot(player.x-c.position.x,player.z-c.position.z)),72);
  sound.update({t:ms*.001,shore:distance,traffic:nearest,speed:drive?(Math.abs(carSpeed)<.2?.4:carSpeed):0,foot:drive||!dt?0:Math.hypot(player.x-xPre,player.z-zPre)/dt,wind:distance<27?.7:.24});
 }
 if(isWebGL)renderer.render(scene,camera);
 else renderer.draw(camera,{night,peds:pedestrians,cars:allCars,objects:cpuObjects,shore,surfaces,time:ms/1000,legacyTerrain:true,clear:photo,cityBackdrop,carAngles});
}
drawMap();requestAnimationFrame(animate);$('start').disabled=false;$('start').textContent='進入城市';$('notice').textContent=(touch?'手機：左下搖桿移動 · 拖曳畫面轉向':'電腦：WASD／方向鍵移動 · 滑鼠拖曳轉向')+(isWebGL?'':'｜相容模式使用較輕量的光影');
