import {streetKit,placeStreet} from './street-kit.js';
import {attachSound} from './ambience.js';
import {closestBench,benchStep,shoreStart,lookoutSafe,lookoutWalkZ,lookoutRamp,exitPath,platformAt,railNames,outbound} from './km-walk.js';
import * as T from './three.module.min.js';
import {GLTFLoader} from './km-GLTFLoader.js';
import {lanes,strand} from './km-lanes.js';
import {loadBay,fleet} from './km-bay.js';
import {rainFilm,reflectionPass,batchStatic} from './km-rain.js';
import {loadSurfaces,flatSurface} from './textures.js';
import {compatibility} from './compat.js';
import {makeSky,waterSurface} from './km-shaders.js';
import {finishSand} from './km-shore.js';
import {buildEnvironment,addContactDecals} from './km-realism.js';
import {POI,pond,houses,seaEdge,slope,stateAt,room,shrine,shrineHall,shrineHeight} from './km-layout.js';
import {buildShrine} from './km-shrine.js';
import {station,bay,coastWalkX,railService,platformLevel,serviceCycle} from './km-rail-route.js';
import {buildStation,buildSeaside} from './km-station.js';
import {buildCarriage,trainX} from './km-carriage.js';

const $=id=>document.getElementById(id), canvas=$('view'), mobile=matchMedia('(pointer:coarse)').matches;
let gl=null;try{gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'});}catch{}
const GPU=!!gl;
const R=GPU?new T.WebGLRenderer({canvas,context:gl,antialias:true,powerPreference:'high-performance'}):compatibility(T);
if(!GPU){R.domElement.id='view';R.domElement.setAttribute('aria-label','相容模式可探索場景');canvas.replaceWith(R.domElement);}
R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.04;R.shadowMap.enabled=true;R.shadowMap.autoUpdate=false;R.shadowMap.needsUpdate=true;R.shadowMap.type=T.PCFSoftShadowMap;
const sc=new T.Scene(),cam=new T.PerspectiveCamera(59,1,.055,830);
sc.fog=new T.FogExp2(0xb4cbd2,.0061);
const light=new T.HemisphereLight(0xd5e9ff,0x716752,1.33),sun=new T.DirectionalLight(0xffecd2,2.87);sc.add(light,sun,sun.target);
sun.position.set(64,65,-48);sun.target.position.set(-1,0,-4);sun.castShadow=true;sun.shadow.mapSize.set(mobile?1536:2048,mobile?1536:2048);Object.assign(sun.shadow.camera,{left:-57,right:57,top:65,bottom:-64,near:1,far:156});sun.shadow.normalBias=.09;sun.shadow.bias=-.00029;
const atlasPromise=loadBay(GPU);
const neighborhoodPromise=streetKit(['tea','machiya','siding'],GPU);
let rng=387031;const r=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296),rand=(a,b)=>a+r()*(b-a),pick=a=>a[Math.floor(r()*a.length)],TAU=2*Math.PI;
const raw=await loadSurfaces(GPU,R.capabilities.getMaxAnisotropy(),{shrinewall:['color','normalgl','roughness'],shrinegranite:['color','normalgl','roughness'],beachdry:['color','normalgl','roughness'],beachwet:['color']});
const atlas=await atlasPromise;
const sky=makeSky(sc,atlas);
const environment=GPU?buildEnvironment(T,R,sc,atlas):null;
const mat=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const asphalt=flatSurface(mat(0xa6aaab,.87),raw.asphalt,1.62,.78),
 pave=flatSurface(mat(0xcbc5b8,.79),raw.paving,2.35,.63),
 grass=flatSurface(mat(0x9aab82,.94),raw.grass,1.37,.62),
 sand=flatSurface(mat(0xe9d6bc,.93),raw.beachdry?.color?raw.beachdry:raw.concrete,1.83,.77),
 concrete=flatSurface(mat(0xc9c4ae,.89),raw.concrete,3.17,.45);
const shoreClock={value:0}, sandLight={value:1};
const film=rainFilm(asphalt,atlas,shoreClock);
finishSand(sand,raw,shoreClock,sandLight,atlas);
const cream=mat(0xcac5b3), wood=mat(0x654532), iron=mat(0x414d50,.65,.67), black=mat(0x262c2c,.7), ballast=mat(0x817d72), sleeper=mat(0x756051), steel=mat(0x6c746f,.22,.85), rust=mat(0x665445,.78,.38), white=mat(0xe2ddd4,.84), yellow=mat(0xd9ab46), terrace=mat(0x9b9a8f), moss=mat(0x758366), stone=mat(0x797d78), slate=mat(0x434d50), jade=mat(0x9bad69);
const box=new T.BoxGeometry(), cy=new T.CylinderGeometry(1,1,1,12), rod=new T.CylinderGeometry(.78,1,1,9), sphere=new T.IcosahedronGeometry(1,1);
const batches=new Map(), proxy=[], dummy=new T.Object3D();
function add(geo,m,x,y,z,w,h,d,ry=0,shadow=true){
 if(!GPU){if([asphalt,pave,grass,ballast].includes(m)&&w>1.3&&d>1.3)return;proxy.push({x,y,z,w,h,d,ry,mat:m,geo:geo===cy||geo===rod?'cyl':geo===sphere?'sphere':'box'});return;}
 const k=geo.id+':'+m.id+':'+shadow;if(!batches.has(k))batches.set(k,{geo,m,shadow,list:[]});
 dummy.position.set(x,y,z);dummy.rotation.set(0,ry,0);dummy.scale.set(w,h,d);dummy.updateMatrix();batches.get(k).list.push(dummy.matrix.clone());
}
function B(m,x,y,z,w,h,d,ry=0,shadow=true){add(box,m,x,y,z,w,h,d,ry,shadow);}
function Q(m,x,y,z,rx,ry,rz,rot=0,shadow=true){add(sphere,m,x,y,z,rx,ry,rz,rot,shadow);}
function flush(){for(const {geo,m,shadow,list} of batches.values()){const o=new T.InstancedMesh(geo,m,list.length);list.forEach((a,i)=>o.setMatrixAt(i,a));o.castShadow=shadow;o.receiveShadow=true;sc.add(o);}}
function cv(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c;}
function tex(c){const a=new T.CanvasTexture(c);a.colorSpace=T.SRGBColorSpace;a.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());return a;}
function mesh(group,geo,m,x,y,z,wx=1,wy=1,wz=1){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(wx,wy,wz);o.receiveShadow=true;group.add(o);return o;}
function line(group,m,pa,pb,rr=.038){
 const a=new T.Vector3(...pa),b=new T.Vector3(...pb),d=b.clone().sub(a);
 const o=new T.Mesh(rod,m);o.position.copy(a).addScaledVector(d,.5);o.scale.set(rr,d.length(),rr);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());group.add(o);return o;
}
function polygon(m,points){
 if(!GPU){let x=0,y=0,z=0;for(const p of points){x+=p[0];y+=p[1];z+=p[2];}proxy.push({geo:'polygon',x:x/points.length,y:y/points.length,z:z/points.length,w:0,h:1,d:0,ry:0,mat:m,points});return;}
 const g=new T.BufferGeometry(),i=[];g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
 const a=points[0],b=points[1],c=points[2],n=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).cross(new T.Vector3().fromArray(c).sub(new T.Vector3().fromArray(a)));
 const uv=points.flatMap(([x,y,z])=>Math.abs(n.x)>Math.abs(n.y)&&Math.abs(n.x)>Math.abs(n.z)?[z*.49,y*.49]:[x*.41,(Math.abs(n.y)>Math.abs(n.z)?z:y)*.41]);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 for(let k=1;k<points.length-1;k++)i.push(0,k,k+1);g.setIndex(i);g.computeVertexNormals();
 m.side=T.DoubleSide;const o=mesh(sc,g,m,0,0,0);o.receiveShadow=true;o.castShadow=points.some(p=>p[1]>2.7);
}
function stationLine(s,m,a,b,r){
 if(GPU)return line(s,m,a,b,r);
 const dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dy,dz)||1,y=dz/d*r,z=-dy/d*r;
 polygon(m,[[a[0]-.01,a[1]+y,a[2]+z],[b[0]-.01,b[1]+y,b[2]+z],[b[0]-.01,b[1]-y,b[2]-z],[a[0]-.01,a[1]-y,a[2]-z]]);
}
const sandTiles=new T.BufferGeometry(),sv=[],uv=[],si=[];
for(let i=0;i<=118;i++){const z=-118+2*i;
 for(let j=0;j<=34;j++){const u=j/34,x=22+(seaEdge(z)-20.1)*u;const y=slope(x,z)-Math.max(0,x-seaEdge(z))*.037;sv.push(x,y,z);uv.push(x/2,z/2);if(i<118&&j<34){const a=i*35+j;si.push(a,a+35,a+1,a+1,a+35,a+36);}}
}
sandTiles.setAttribute('position',new T.Float32BufferAttribute(sv,3));sandTiles.setAttribute('uv',new T.Float32BufferAttribute(uv,2));sandTiles.setIndex(si);sandTiles.computeVertexNormals();mesh(sc,sandTiles,sand,0,0,0);
if(GPU)B(concrete,-15,-.13,0,73,.24,151,0,false);
B(terrace,21.1,-.113,0,1.7,.28,135,0,false);
B(asphalt,-17,.005,0,62,.056,7.5,0,false);B(asphalt,15.05,.012,0,7.42,.075,145,0,false);
B(asphalt,-29.2,.008,-18.6,4.1,.052,46.5,0,false);B(asphalt,-23,.008,19,46,.052,4.4,0,false);
for(const d of [-1,1]){
 B(pave,-18,.08,d*4.69,60.7,.195,1.4,0,false);
 B(pave,15.05+d*4.27,.098,0,1.55,.203,136,0,false);
 for(let z=-66;z<67;z+=1.55){
  B(terrace,15.05+d*3.65,.142,z,.20,.17,1.52,0,false);
  if(Math.abs(z)>6)B(white,15.05+d*3.13,.058,z,.07,.009,1.51,0,false);
 }
}
const chipped=tex(cv(256,256,(g,w,h)=>{g.fillStyle='#d3cec0';g.fillRect(0,0,w,h);for(let i=0;i<16500;i++){g.fillStyle=i%4===0?'#3737317e':'#716c5d50';g.fillRect(rand(0,w),rand(0,h),rand(.3,3.7),rand(.6,3.1));}}));
white.map=chipped;white.bumpMap=chipped;white.bumpScale=.04;
yellow.map=chipped;yellow.bumpMap=chipped;yellow.bumpScale=.039;
for(let z=-62;z<63;z+=4.25)if(Math.abs(z)>5)B(white,15.05,.059,z,.109,.012,2.31,0,false);
for(let i=-3;i<=3;i++){B(white,10.85,.061,i*.69,2.4,.011,.34,0,false);B(white,19.3,.061,i*.69,2.35,.011,.34,0,false);}
for(let x=-42;x<2;x+=2.2){B(white,x,.045,-3.46,2.15,.014,.087,0,false);B(white,x,.045,3.46,2.15,.014,.087,0,false);}
for(const x of [2.8,8.8])for(let z=-2.8;z<=2.9;z+=.22){B(yellow,x,.077,z,.47,.029,.197,0,false);for(const k of [-.12,0,.12])Q(yellow,x+k,.1,z,.027,.013,.025,0,false);}
for(let z=-64;z<=65;z+=6.2){B(iron,18.4,.054,z,.69,.044,.41,0,false);for(let k=-3;k<=3;k++)B(steel,18.4+k*.073,.082,z,.031,.019,.39,0,false);}
for(let i=0;i<240;i++){const z=rand(-65,65),x=rand(22.7,30.4);if(Math.abs(z)<4)continue;Q(pick([stone,terrace,sand]),x,slope(x,z)+.03,z,rand(.08,.41),rand(.04,.15),rand(.12,.45),rand(0,TAU),false);}

B(ballast,5.96,.045,0,3.22,.103,165,0,false);
for(let j=0;j<335;j++){const z=-81.6+j*.489;B(sleeper,5.96,.12,z,2.66,.14,.155,0,false);
 if(Math.abs(z)>3.45)for(const x of [5.14,6.77]){B(iron,x,.202,z,.28,.065,.19,0,false);B(rust,x+.1,.248,z,.061,.042,.061,0,false);}
}
for(const x of [5.14,6.77]){B(rust,x,.20,0,.101,.157,164,0,false);B(steel,x,.286,0,.081,.045,164,0,false);}
B(black,5.95,.166,0,3.08,.04,6.50,0,false);
for(const x of [4.45,7.49])B(terrace,x,.168,0,.19,.043,6.47,0,false);
for(let z=-65;z<=66;z+=12.5){
 add(cy,concrete,3.77,3.63,z,.15,7.25,.15,0,true);B(iron,5.69,6.69,z,4.23,.098,.105);
 for(const x of [4.8,6.77]){add(cy,iron,x,6.19,z,.047,1.05,.043,0,false);B(iron,x,5.59,z+4.7,.023,.030,12.85,0,false);}
 if(Math.abs(z)>6){B(iron,4.03,.51,z,.05,.8,.06,0,false);B(iron,4.03,.90,z+4.2,.05,.051,10.5,0,false);}
}
for(let z=-65;z<66;z+=3.5)if(Math.abs(z)>4){
 B(iron,20.55,.47,z,.095,.68,.1,0,false);B(iron,20.55,.83,z+1.42,.075,.057,3.17,0,false);B(iron,20.55,.53,z+1.42,.065,.049,3.17,0,false);
}
for(const edge of [-1,1]){
 let z=edge*26.5;
 for(let j=0;j<7;j++)B(terrace,21.97+j*.44,-j*.031,z,.47,.113,3.9,0,false);
}
const boards=[mat(0xe4d4b6,.73),mat(0x64909b,.53),mat(0xb3865b,.65)];
for(const [x,z] of [[23.2,18.2],[26.1,-20.2]]){
 for(const n of [-.57,.57])B(wood,x+n,.61,z,.12,1.06,.14);
 B(iron,x,.51,z,1.48,.15,.18);
 for(let j=0;j<3;j++)Q(boards[j],x-.49+j*.47,.98,z,.157,.89,.092,0,true);
}
const pondW=waterSurface(sc,{pond:true,...pond,atlas}),sea=waterSurface(sc,{atlas});
const sail=fleet(sc,GPU);
B(grass,pond.x,-.002,pond.z-.96,20.3,.228,15.62,0,false);
const rockPalette=[mat(0x686f62),mat(0x838478),mat(0x777d70),mat(0x92917f)];
for(let i=0;i<69;i++){
 const a=i/69*TAU,rad=rand(.985,1.09),x=pond.x+Math.cos(a)*pond.rx*rad,z=pond.z+Math.sin(a)*pond.rz*rad;
 Q(pick(rockPalette),x,rand(.095,.18),z,rand(.18,.67),rand(.11,.33),rand(.22,.64),a,true);
}
Q(grass,pond.x+.44,.081,pond.z-.43,1.7,.242,1.59,0,false);
for(let i=0;i<20;i++){const a=i*TAU/20;Q(pick(rockPalette),pond.x+.42+Math.cos(a)*1.59,.157,pond.z-.45+Math.sin(a)*1.49,rand(.12,.38),rand(.13,.27),rand(.12,.37),a,false);}
for(let i=0;i<18;i++){const a=rand(0,TAU),d=rand(.48,.92);const x=pond.x+Math.cos(a)*pond.rx*d,z=pond.z+Math.sin(a)*pond.rz*d;
 Q(pick([moss,jade]),x,.163,z,rand(.08,.19),.012,rand(.085,.17),a,false);}
if(!GPU){
 const mirror=mat(0x416961);
 Q(moss,pond.x+.44,.23,pond.z-.43,1.68,.10,1.57,0,false);
}
const bark=mat(0x695145,.92), twig=mat(0x77605a,.95);
const blossomAtlas=tex(cv(220,220,(g,w,h)=>{
 for(let k=0;k<116;k++){
  let a=r()*TAU,d=Math.sqrt(r())*95,x=110+Math.cos(a)*d,y=110+Math.sin(a)*d;
  if(r()<.30&&d>62)continue;
  const sz=rand(1.6,7.8),base=pick(['#f2c3cf','#ecb4c3','#fadbe0','#e9a4b8','#fff2ec','#bf8697','#ffc9d4']);g.fillStyle=base;
  for(let j=0;j<5;j++){const k=a+j*TAU/5;g.beginPath();g.ellipse(x+sz*.64*Math.cos(k),y+sz*.64*Math.sin(k),sz*.76,sz*.43,k,0,TAU);g.fill();}
  g.fillStyle=pick(['#9e687b','#e29ca3','#f9d0b1']);g.beginPath();g.arc(x,y,sz*.34,0,TAU);g.fill();
 }
}));
const bMat=new T.MeshStandardMaterial({map:blossomAtlas,alphaTest:.37,side:T.DoubleSide,color:0xffe9ea,emissive:0x694354,emissiveIntensity:.18,roughness:.94});
const bGeo=new T.PlaneGeometry(1,1), leaves=[];
function tree(x,z,scale){
 const top=.21, branch=[], tips=[];
 let point=[x,top,z],next=[x-.21*scale,top+2.35*scale,z+.33*scale];branch.push([point,next,.39*scale]);point=next;next=[x+.05*scale,top+4.47*scale,z+.26*scale];branch.push([point,next,.28*scale]);
 for(let i=0;i<11;i++){
  const a=i*2.399+rand(-.21,.21),h=rand(3.8,6.64)*scale,rad=rand(2.6,4.75)*scale;
  const p=[x+Math.cos(a)*rad*.58,top+h*.82,z+Math.sin(a)*rad*.58];branch.push([[x-.05,top+(2.3+i*.14)*scale,z+.2],p,rand(.091,.231)*scale]);
  const q=[x+Math.cos(a)*rad,top+h,z+Math.sin(a)*rad];branch.push([p,q,rand(.043,.096)*scale]);tips.push(q);
  for(let j=0;j<5;j++){const aa=a+rand(-1.20,1.20),rad2=rand(.62,2.19)*scale;
   const u=[q[0]+Math.cos(aa)*rad2,q[1]+rand(-.31,1.55)*scale,q[2]+Math.sin(aa)*rad2];branch.push([q,u,rand(.019,.039)*scale]);tips.push(u);}
 }
 tips.push([x,top+7.6*scale,z+.05]);
 if(GPU){
  for(const [p,q,th] of branch){const o=line(sc,th>.09?bark:twig,p,q,th);o.castShadow=th>.075;}
  for(const c of tips)for(let j=0;j<(mobile?7:13);j++){
   const a=rand(0,TAU),d=Math.sqrt(r())*1.09*scale;
   leaves.push([c[0]+Math.cos(a)*d,c[1]+rand(-.63,.65)*scale,c[2]+Math.sin(a)*d,rand(.47,1.71)*scale,rand(0,3.14),rand(0,TAU),rand(0,TAU)]);
  }
 }else{
  // A detailed drawn cutout is the inexpensive compatibility renderer’s canopy.
  const c=cv(720,580,(g,w,h)=>{
   g.lineCap='round';
   for(const [p,q,t] of branch){let a=360+(p[2]-z)*56/scale+(p[0]-x)*32/scale,b=560-(p[1]-.21)*62/scale,c=360+(q[2]-z)*56/scale+(q[0]-x)*32/scale,d=560-(q[1]-.21)*62/scale;
    g.lineWidth=Math.max(1,t*107/scale);g.strokeStyle=t>.15*scale?'#665044':'#7d6358';g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();}
   const atlas=blossomAtlas.image;
   tips.sort((a,b)=>a[1]-b[1]);
   for(const p of tips){const x2=360+(p[2]-z)*56/scale+(p[0]-x)*32/scale,y2=560-(p[1]-.21)*62/scale;
    for(let i=0;i<4;i++){const d=rand(37,103),x3=x2+rand(-39,31),y3=y2+rand(-28,30);g.drawImage(atlas,x3-d/2,y3-d/2,d,d);}}
  });
  proxy.push({geo:'sprite',x,y:4.83*scale+.1,z,w:11.7*scale,h:9.8*scale,d:1,mat:{map:{image:c}}});
 }
}
tree(pond.x+.42,pond.z-.43,1.25);tree(-7,-24,.67);tree(-21,24,.64);tree(-33,-10,.54);
if(GPU){
 const group=new T.InstancedMesh(bGeo,bMat,leaves.length);
 leaves.forEach(([x,y,z,q,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(q,q*.87,1);dummy.updateMatrix();group.setMatrixAt(i,dummy.matrix);});group.castShadow=true;group.receiveShadow=true;sc.add(group);
}
const blossom=mat(0xde9fb1,.87), petalGeo=new T.PlaneGeometry(.098,.155);blossom.side=T.DoubleSide;
const petalCount=mobile?78:144;const petals=new T.InstancedMesh(petalGeo,blossom,petalCount);const falling=Array.from({length:petalCount},()=>[rand(-7,7),rand(2.8,10),rand(-6,6),rand(.14,.40),r()*TAU]);if(GPU)sc.add(petals);
for(let i=0;i<235;i++){const x=pond.x+rand(-9,9),z=pond.z+rand(-7,7);if(((x-pond.x)/pond.rx)**2+((z-pond.z)/pond.rz)**2>1.08)Q(blossom,x,.145,z,rand(.022,.065),.008,rand(.016,.051),rand(0,TAU),false);}
for(const [x,z] of [[-21.9,-6.9],[-17.5,-17.7],[-8.4,-7.1]]){
 B(wood,x,.57,z,2.15,.116,.46);B(wood,x,.93,z-.205,2.14,.33,.10);
 for(const d of [-.77,.77])B(iron,x+d,.289,z,.090,.55,.38);
}
const lanternGlow=new T.MeshStandardMaterial({color:0xffe7b4,roughness:.65,emissive:0xeab078,emissiveIntensity:.44});
for(const [x,z] of [[-8.4,-6.7],[-22.8,-8.2],[-8.4,-16.4],[-19.8,-17.1],[-4.4,5.2]]){
 B(stone,x,.26,z,.31,.44,.31);B(iron,x,.56,z,.49,.21,.45);B(lanternGlow,x,.75,z,.31,.24,.31);B(stone,x,.93,z,.52,.137,.47);
}
for(let z=-61;z<62;z+=11){const x=19.89;add(cy,iron,x,2.65,z,.06,5.2,.06);B(iron,x-1.02,5.24,z,2.0,.087,.081);B(lanternGlow,x-1.86,5.21,z,.52,.087,.244);}
const carriage=buildCarriage({scene:sc,GPU,cv,tex});
const redLamp=new T.MeshStandardMaterial({color:0xab1f22,emissive:0xf13121,emissiveIntensity:0.25});
const gateData=[];
for(const [x,z,dir] of [[3.4,-3.58,1],[8.15,3.58,-1]]){
 add(cy,yellow,x,1.53,z,.115,3.05,.115,0,true);B(black,x,.22,z,.51,.45,.51);
 const piv=new T.Group();piv.position.set(x,1.04,z);sc.add(piv);
 for(let j=0;j<15;j++)mesh(piv,box,j%2?black:yellow,dir*(j*.385+.19),0,0,.385,.098,.095);
 gateData.push({piv,x,z,dir});
}
const font=new T.PlaneGeometry(1,1);
function signage(title,w,h,x,y,z,rot=0,bg='#255453'){
 const image=cv(480,138,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle='#b6b7a095';g.lineWidth=4;g.strokeRect(9,8,W-18,H-16);g.fillStyle='#f6edd5';g.font='bold 56px serif';g.textBaseline='middle';g.textAlign='center';
 const [t,u]=title.split('|');
 if(u){g.font='bold 63px system-ui';g.fillText(t,W*.5,H*.405,W-27);g.font='800 24px system-ui';g.fillText(u,W*.5,H*.762,W-30);}
 else g.fillText(t,W*.5,H*.52,W-30);});
 const mm=new T.MeshStandardMaterial({map:tex(image),side:T.DoubleSide,roughness:.72,emissive:0x8a714e,emissiveIntensity:.095});
 if(GPU){const obj=mesh(sc,font,mm,x,y,z,w,h,1);obj.rotation.y=rot;}
 else proxy.push({geo:'plane',m:mm,x,y,z,w,h,d:1,ry:rot,mat:mm});
}
signage('櫻潮線',2.08,.59,2.4,2.12,4.56,-Math.PI/2);
B(iron,2.4,1.07,4.57,.092,2.28,.098);
signage('花見茶屋',1.78,.43,-10.57,2.65,8.18,-Math.PI/2,'#55392e');
signage('七里海岸',1.89,.54,19.9,1.66,3.46,0,'#315354');
B(iron,19.9,.815,3.49,.064,1.71,.064);
signage('甘味　珈琲',1.02,.39,-10.48,1.98,5.63,-Math.PI/2,'#385954');
buildShrine({add,B,Q,cv,tex,signage,line,scene:sc,GPU,rand,pick,raw,shared:{wood,iron,slate,grass,jade,lanternGlow}});
buildStation({B,Q,line:stationLine,polygon,signage,scene:sc,GPU,cv,tex,raw,rand,pick});
buildSeaside({B,Q,polygon,raw,rand,pick,Qstone(...args){Q(...args);if(!GPU)proxy.at(-1).stone=true;}});
lanes({B,Q,scene:sc,line,polygon,GPU,signage,rand,pick,shared:{wood,iron,cream,white,black,redLamp,lanternGlow,yellow,terrace}});
strand({scene:sc,rand,pick,Q,GPU});
const previousCanopy=leaves.length;
tree(-9.18,35.74,.91);tree(-10.02,54.11,.81);
tree(shrine.x-6.4,-44.9,.68);tree(shrine.x+6.6,-41.73,.72);
if(GPU&&leaves.length>previousCanopy){
 const extra=leaves.slice(previousCanopy),mesh=new T.InstancedMesh(bGeo,bMat,extra.length);
 extra.forEach(([a,b,c,w,u,v,t],i)=>{dummy.position.set(a,b,c);dummy.rotation.set(u,v,t);dummy.scale.set(w,w*.87,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
 mesh.castShadow=true;mesh.receiveShadow=true;sc.add(mesh);
}
signage('潮見神社　參道',2.15,.60,-21.17,1.11,-14.8,0,'#544032');
B(wood,-21.17,.6,-15.0,.109,1.20,.102,0,true);
const catalog={ramen:'tea',house:'machiya',home:'siding'};
const neighborhood=await neighborhoodPromise;
const planned=houses.map(a=>({...a,ground:true,yaw:a.id==='ramen'&&a.x>-20?-Math.PI/2:a.yaw}));
const backups=[];
for(const a of planned){
 const task=placeStreet(neighborhood[catalog[a.id]],a,sc,proxy,()=>R.shadowMap.needsUpdate=true);
 if(GPU){task.then(ok=>{if(!ok){new GLTFLoader().loadAsync('./km-assets/'+a.id+'.glb').then(o=>applyModel(a,o.scene),()=>{});}});}
 else if(!await task)backups.push(a);
}
const pieces=[
 shrineHall,
 ...backups,
 {id:'car',x:16.64,z:-15.1,w:1.48,h:1.61,d:3.31,yaw:.14},
 {id:'truck',x:-10.7,z:3.64,w:1.47,h:1.64,d:3.40,yaw:-Math.PI*.5},
 {id:'car',x:16.75,z:19.4,w:1.49,h:1.61,d:3.32,yaw:Math.PI},
 {id:'woman',x:-11.85,z:49.1,w:.56,h:1.64,d:.36,yaw:-1.5},
 {id:'man',x:-10.54,z:41.8,w:.575,h:1.745,d:.39,yaw:-.31},
 {id:'woman',x:-7.0,z:5.5,w:.56,h:1.64,d:.36,yaw:1.5},
 {id:'man',x:-11.8,z:-5.20,w:.575,h:1.745,d:.39,yaw:.71},
 {id:'woman',x:19.61,z:16.4,w:.59,h:1.67,d:.38,yaw:1.42},
 {id:'man',x:15.85,z:-9.12,w:.56,h:1.74,d:.37,yaw:-1.04},
];
const loader=GPU?new GLTFLoader():null;
const defs={shrine:0xb49e7b,house:0x82634d,home:0xa69b86,ramen:0x715445,car:0x99cbb5,truck:0xbabcaf,woman:0xb7a185,man:0x424347};
const loadIds=[...new Set(pieces.map(o=>o.id))];
const vehicleAngles={};
const assetMap={},fallbackLoader=id=>{const im=new Image();im.src='./km-assets/'+id+'.webp';return im.decode().then(()=>im);};
const overlayMaterials={};
if(GPU)addContactDecals(T,sc,pieces,cv);
if(!GPU){
 // Different view angles from the very same GLBs. Do not block game startup.
 for(const id of ['car','truck']){
  const angles=vehicleAngles[id]=[];
  for(let i=0;i<8;i++){
   const im=new Image();im.src='./bay/'+id+i+'.webp';
   im.decode().then(()=>{angles[i]=im;}).catch(()=>{});
  }
 }
 await Promise.allSettled(loadIds.map(async id=>{assetMap[id]=await fallbackLoader(id);}));
}
function applyModel(a,scene){
 const root=scene.clone(true);
 const bb=new T.Box3().setFromObject(root),sz=bb.getSize(new T.Vector3()),ctr=bb.getCenter(new T.Vector3());
 if(!Number.isFinite(sz.length())||Math.min(sz.x,sz.y,sz.z)<.01)throw new Error('Invalid mesh extent '+a.id);
 const base=root.parent;root.position.sub(new T.Vector3(ctr.x,bb.min.y,ctr.z));
 const container=new T.Group();container.scale.set(a.w/sz.x,a.h/sz.y,a.d/sz.z);container.add(root);
 const outer=new T.Group();outer.add(container);outer.position.set(a.x,a.base??(a.ground?.13:.07),a.z);outer.rotation.y=a.yaw;outer.name=a.id;
 outer.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material?.map)o.material.map.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());}});
 sc.add(outer);
}
if(GPU){
 for(const id of loadIds)loader.loadAsync('./km-assets/'+id+'.glb').then(obj=>{
   for(const a of pieces.filter(p=>p.id===id))applyModel(a,obj.scene);
   R.shadowMap.needsUpdate=true;
 }).catch(err=>{console.warn('asset fallback',id,err);for(const a of pieces.filter(p=>p.id===id)){const m=mat(defs[id]);mesh(sc,box,m,a.x,(a.base??0)+a.h*.5,a.z,a.w,a.h,a.d);}});
}else for(const a of pieces){
 const image=assetMap[a.id];
 if(vehicleAngles[a.id]&&image)proxy.push({geo:'sprite',x:a.x,y:1.01,z:a.z,w:4.31,h:2.37,d:1,ry:a.yaw,angles:vehicleAngles[a.id],mat:{map:{image}},grounded:true,baseY:-.27});
 else if(image)proxy.push({geo:'sprite',x:a.x,y:a.h*.5+(a.base??.1),z:a.id==='shrine'?a.z+a.d*.30:a.z,w:a.h*image.width/image.height,h:a.h,d:1,mat:{map:{image}},grounded:true,baseY:a.id==='shrine'?1.105:a.ground?-.38:.033});
 else B(mat(defs[a.id]),a.x,(a.base??0)+a.h*.5,a.z,a.w,a.h,a.d);
}
flush();
if(GPU)batchStatic(T,sc);
const reflect=GPU?reflectionPass({scene:sc,renderer:R,cam,pond,pondWater:pondW,sea,road:asphalt,roadFilm:film,mobile}):null;
const sound=attachSound('coast',document.querySelector('#hud .right'));
const key=new Set();const pointer={id:null,x:0,y:0}, stick={id:null,x:0,y:0};
let quality=mobile?1:2,active=false,frame=0,startMS=0,prevMS=0,dusk=1,wanted=1,px=POI.beach.x,pz=POI.beach.z,yaw=POI.beach.yaw,pitch=-.10,step=0,zone='beach',lastClosed=false;
let coastAuto=false,coastSign=1,trip=false,serviceOffset=0,serviceTime=0,liveRail=railService(0),wx=0,wz=-.95;
let seated=null,eye=1.67,walkGuide=[],lastSafe=true,lastRailT=0,railRate=0,exitAt=null;
const mini=$('minimap').getContext('2d'), lift=new T.Vector3(), dayFog=new T.Color(0xb4cbd2), duskFog=new T.Color(0xc2a5a2);
const simView=[...proxy];
function resetControls(){key.clear();pointer.id=null;stick.id=null;stick.x=stick.y=0;$('stick').firstElementChild.style.transform='';}
function jump(p,fromUI){
 const spot=POI[p];if(!spot)return;coastAuto=false;walkGuide=[];seated=null;setTrip(false);px=spot.x;pz=spot.z;yaw=spot.yaw;pitch=p==='garden'?.14:p==='beach'?-.10:p==='coast'?-.08:p==='shrine'?.10:.015;step=0;zone=p;resetControls();
 document.querySelectorAll('[data-place]').forEach(b=>{if(b.dataset.place===p)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
 if(fromUI){$('loc').textContent=spot.label;tripHUD(liveRail);}
}
function scaleUI(){
 const d=GPU?Math.min(devicePixelRatio,Math.sqrt(3750000/(innerWidth*innerHeight)),photo?2.6:quality===2?2.0:quality===1?1.45:1):Math.min(devicePixelRatio,1.12);
 cam.fov=(photo?43:innerHeight>innerWidth?68:59);
 R.setPixelRatio(d);R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
}
let photo=false,photoTimer=null,dragStart;
function frameView(next){
 photo=next;$('hud').hidden=photo;
 resetControls();scaleUI();clearTimeout(photoTimer);
 $('photo-hint').hidden=!photo;
 if(photo)photoTimer=setTimeout(()=>$('photo-hint').hidden=true,2600);
}
$('photo').onclick=()=>frameView(true);
addEventListener('keydown',e=>{
 if(active&&!e.repeat&&(e.key.toLowerCase()==='c'||(photo&&e.key==='Escape')))frameView(!photo);
});
R.domElement.addEventListener('pointerdown',e=>{dragStart=[e.clientX,e.clientY];});
R.domElement.addEventListener('pointerup',e=>{
 if(photo&&dragStart&&Math.hypot(e.clientX-dragStart[0],e.clientY-dragStart[1])<6)frameView(false);
 dragStart=null;
});
addEventListener('resize',scaleUI);scaleUI();
$('quality').textContent=GPU?['省電','平衡','清晰'][quality]:'相容模式';$('quality').disabled=!GPU;
$('quality').onclick=()=>{quality=(quality+2)%3;$('quality').textContent=['省電','平衡','清晰'][quality];R.shadowMap.enabled=quality>0;R.shadowMap.needsUpdate=quality>0;scaleUI();};
$('light').onclick=()=>{wanted=1-wanted;$('light').textContent=wanted?'日景':'夕照';};
$('enter').onclick=()=>{
 sound.start();active=true;$('hud').hidden=false;$('welcome').hidden=true;
 jump('coast');px=shoreStart.x;pz=shoreStart.z;yaw=shoreStart.yaw;pitch=shoreStart.pitch;showHint('沿著海走，附近的長椅可以坐下。');tripHUD(liveRail);
};
document.querySelectorAll('[data-place]').forEach(b=>b.addEventListener('click',()=>jump(b.dataset.place,true)));
const coastAction=$('coast-action'),seatAction=$('seat-action'),walkExit=$('walk-exit');
const railAction=$('rail-action'), railLabel=$('rail-label'),railPanel=$('ride-panel'), railDock=$('ride-dock');
const coastNote=$('coast-note');let noteTime=0,lastStatus='';
function showHint(s){
 coastNote.textContent=s;coastNote.hidden=false;clearTimeout(noteTime);
 noteTime=setTimeout(()=>{coastNote.hidden=true;},3100);
}
function sitOrStand(){
 if(!active||trip)return;
 const next=benchStep(seated,closestBench(px,pz));
 if(!next)return;
 const wasSeated=seated;seated=next.seated;px=next.x;pz=next.z;
 resetControls();coastAuto=false;walkGuide=[];
 if(seated){yaw=seated.aim;pitch=-.025;showHint('坐下了。拖曳看海與天空；「取景」可藏起介面。');}
 else if(wasSeated)showHint('繼續散步');
 tripHUD(liveRail);
}
seatAction.onclick=sitOrStand;
addEventListener('keydown',e=>{
 if(photo||trip||!active||e.repeat||e.key.toLowerCase()!=='e')return;
 if(seated||closestBench(px,pz))sitOrStand();
});
coastAction.onclick=()=>{
 if(trip||seated)return;
 if(walkGuide.length){walkGuide=[];return;}
 const next=!coastAuto;
 if(next){
  resetControls();
  if(pz>=63)coastSign=-1;
  if(pz<=-65)coastSign=1;
  yaw=-Math.PI*.5-coastSign*.53;pitch=-.055;
 }
 coastAuto=next;tripHUD(liveRail);
};
walkExit.onclick=()=>{
 if(trip||seated)return;
 const near=platformAt(px,pz);
 if(!near)return;
 coastAuto=false;resetControls();walkGuide=exitPath(near,px,pz);
 showHint(railNames[near]+' → 海岸步道');
};
function aim(w){yaw=w==='sea'?-Math.PI/2:w==='land'?Math.PI/2:0;pitch=w==='cabin'?-.04:-.045;}
function setTrip(value){
 trip=value;railPanel.hidden=!value;
 document.querySelector('nav').hidden=value;
 $('stick').hidden=!mobile||!active||value||!!seated;
 exitAt=null;
 if(value){seated=null;coastAuto=false;walkGuide=[];resetControls();aim('sea');wx=0;wz=-.75;}
}
function platformNear(){return platformAt(px,pz);}
function nearEntrance(){return px>-23.2&&px<=.29&&Math.abs(pz-station.z)<8.2;}
function roomNow(x,z,rail){
 return room(x,z,serviceTime,.30,rail.closed,lookoutSafe(rail));
}
railAction.addEventListener('click',()=>{
 if(!active||trip||seated)return;
 walkGuide=[];coastAuto=false;
 const near=platformNear();
 if(!near&&nearEntrance()){
  px=3.64;pz=station.terminalZ-3.22;yaw=-Math.PI*.5;pitch=-.05;resetControls();tripHUD(liveRail);return;
 }
 if(!near)return;
 if(liveRail.stop===near&&liveRail.door>.1){
  setTrip(true);tripHUD(liveRail);return;
 }
 const target=near==='station'?1.3:35.3;
 serviceOffset+=((target-liveRail.p+serviceCycle)%serviceCycle);
 showHint('列車到站');
});
document.querySelectorAll('[data-ride]').forEach(b=>b.addEventListener('click',()=>aim(b.dataset.ride)));
function nextStop(ra){return ra.p<34?'bay':'station';}
function leaveRail(ra){
 const stop=ra.stop;setTrip(false);
 px=stop==='station'?3.54:2.49;pz=ra.z-3.22;
 yaw=stop==='bay'?-2.22:-1.05;pitch=-.045;resetControls();
 $('loc').textContent=railNames[stop];showHint(railNames[stop]+' · 可步行出站或搭回程');
 tripHUD(ra);
}
railDock.addEventListener('click',()=>{
 if(!trip)return;
 if(liveRail.stop&&liveRail.door>=.08){leaveRail(liveRail);return;}
 exitAt=exitAt?null:nextStop(liveRail);tripHUD(liveRail);
});
function tripHUD(ra){
 const near=platformNear();
 seatAction.hidden=!active||trip||(!seated&&!closestBench(px,pz));
 seatAction.textContent=seated?'起身':'坐下看海';
 const onEsplanade=px>=19.27&&px<=22.57;
 coastAction.hidden=!active||trip||!!seated||(!onEsplanade&&!walkGuide.length);
 coastAction.textContent=walkGuide.length||coastAuto?'停下':'沿岸慢走';
 walkExit.hidden=!active||trip||!near||!!seated||!!walkGuide.length;
 $('stick').hidden=!mobile||!active||trip||!!seated;
 const hint=$('hint');
 if(trip){
  railAction.hidden=true;
  const onPlatform=ra.stop&&ra.door>=.08;
  const destination=nextStop(ra);
  railDock.setAttribute('aria-pressed',String(!!exitAt));
  railDock.textContent=onPlatform?'在'+railNames[ra.stop]+'下車':exitAt?'取消預約下車':'預約'+railNames[destination]+'下車';
  const status=ra.stop?railNames[ra.stop]+' · 開往'+railNames[outbound(ra.stop)]:'開往'+railNames[destination]+' · 行駛中';
  if(status!==lastStatus){railLabel.textContent=status;lastStatus=status;}
  hint.hidden=true;
 }else{
  railAction.hidden=!active||!!seated||!!walkGuide.length||(!near&&!nearEntrance());
  if(!railAction.hidden)railAction.textContent=!near?'前往江之島站月台':ra.stop===near&&ra.door>.1?'上車往'+railNames[outbound(near)]:'等候電車（略過等候）';
  hint.hidden=!!seated;
 }
}
const movementKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift']);
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!active||!movementKeys.has(k))return;e.preventDefault();key.add(k);});
addEventListener('keyup',e=>key.delete(e.key.toLowerCase()));
addEventListener('blur',resetControls);
const input=R.domElement;
input.addEventListener('pointerdown',e=>{if(!active||pointer.id!==null)return;pointer.id=e.pointerId;pointer.x=e.clientX;pointer.y=e.clientY;input.setPointerCapture(e.pointerId);});
input.addEventListener('pointermove',e=>{if(e.pointerId!==pointer.id)return;const s=mobile?.0057:.0040;yaw-=(e.clientX-pointer.x)*s;pitch=T.MathUtils.clamp(pitch-(e.clientY-pointer.y)*s,-1.08,.94);pointer.x=e.clientX;pointer.y=e.clientY;});
const stickEl=$('stick');
function setStick(e){const rect=stickEl.getBoundingClientRect(),x=(e.clientX-rect.left-rect.width*.5)/37,y=(e.clientY-rect.top-rect.height*.5)/37,d=Math.max(1,Math.hypot(x,y));stick.x=x/d;stick.y=y/d;stickEl.firstElementChild.style.transform='translate('+stick.x*31+'px,'+stick.y*31+'px)';}
stickEl.addEventListener('pointerdown',e=>{if(stick.id!==null)return;stick.id=e.pointerId;stickEl.setPointerCapture(e.pointerId);setStick(e);});
stickEl.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)setStick(e);});
for(const ev of ['pointerup','pointercancel','lostpointercapture']){
 input.addEventListener(ev,e=>{if(pointer.id===e.pointerId)pointer.id=null;});
 stickEl.addEventListener(ev,e=>{if(stick.id!==e.pointerId)return;stick.id=null;stick.x=0;stick.y=0;stickEl.firstElementChild.style.transform='';});
}
function radar(rail){
 let s=1.05,mx=trip?cam.position.x:px,mz=trip?cam.position.z:pz,xx=x=>68+(x-mx)*s,zz=z=>47+(z-mz)*s;
 mini.fillStyle='#6d7969';mini.fillRect(0,0,136,94);
 mini.fillStyle='#315e6a';mini.beginPath();mini.moveTo(148,-4);for(let q=-5;q<=99;q+=3)mini.lineTo(xx(seaEdge(mz+(q-47)/s)),q);mini.lineTo(148,99);mini.fill();
 mini.fillStyle='#c6af8c';mini.fillRect(xx(20),0,18,94);
 mini.fillStyle='#475457';mini.fillRect(xx(11.3),0,8.3,94);mini.fillRect(0,zz(-3.75),xx(20),7.9);
 mini.fillStyle='#283c41';mini.fillRect(xx(4.9),0,2.0,94);mini.fillRect(xx(6.8),0,1.7,94);
 mini.fillStyle=rail.closed?'#e8a880':'#ffdeb9';mini.fillRect(xx(4.9),zz(-3.1),4.5,6.2);
 mini.fillStyle='#446a57';mini.beginPath();mini.ellipse(xx(pond.x),zz(pond.z),pond.rx*s,pond.rz*s,0,0,TAU);mini.fill();
 mini.fillStyle='#c8af8b';mini.fillRect(xx(shrine.x-2.4),zz(shrine.terrace),4.8*s,(shrine.gate-shrine.terrace+1.8)*s);
 mini.fillStyle='#a5815e';mini.fillRect(xx(shrine.x-shrine.width),zz(shrine.back),2*shrine.width*s,(shrine.terrace-shrine.back)*s);
 mini.fillStyle='#e7c9a4';mini.fillRect(xx(shrineHall.x-shrineHall.w*.45),zz(shrineHall.z-shrineHall.d*.42),shrineHall.w*.90*s,shrineHall.d*.84*s);
 mini.fillStyle='#757e74';mini.fillRect(xx(-8.4),zz(station.z-4.5),8.2*s,9*s);mini.fillRect(xx(-.75),zz(station.platformZ-station.platformHalf),5.09*s,station.platformHalf*2*s);
 mini.fillStyle='#579780';mini.fillRect(xx(-8.4),zz(station.z-1.1),2.6*s,2.2*s);
 mini.fillStyle='#e9bbca';mini.beginPath();mini.arc(xx(pond.x+.3),zz(pond.z-.4),3,0,TAU);mini.fill();
 mini.fillStyle='#a5a090';for(const a of houses)mini.fillRect(xx(a.x-a.d*.38),zz(a.z-a.w*.4),a.d*.76*s,a.w*.8*s);
 mini.save();mini.translate(68,47);mini.rotate(-yaw);mini.fillStyle='#fff7e4';mini.beginPath();mini.moveTo(0,-7);mini.lineTo(4.5,5);mini.lineTo(0,2);mini.lineTo(-4.5,5);mini.closePath();mini.fill();mini.restore();
 $('loc').textContent=seated?seated.name:trip?'電車車廂':platformNear()==='bay'?'濱海展望台':Math.abs(pz-station.z)<17&&px<12.75&&px>-23.3?'江之島站':px>19.25&&px<22.62?'湘南海岸步道':pz<-27&&Math.abs(px-shrine.x)<shrine.width+.9?'潮見神社':px>23?'七里沙灘':px<-7&&pz<-5?'鏡池櫻庭':px<8&&Math.abs(pz)<5?'櫻潮平交道':px>9?'海濱公路':'花見小路';
}
let shadowLight=-1;
function draw(ms){
 requestAnimationFrame(draw);
 if(!startMS)startMS=ms;const dt=Math.min(.083,(ms-(prevMS||ms))*.001);prevMS=ms;frame++;
 const gameT=(ms-startMS)*.001+1.25;
 serviceTime=gameT+serviceOffset;const rail=railService(serviceTime);
 const advance=serviceTime-lastRailT;
 railRate=advance>.001&&advance<.16?(rail.z-liveRail.z)/advance:0;lastRailT=serviceTime;liveRail=rail;
 dusk+=(wanted-dusk)*Math.min(1,dt*2.46);
 if(!trip&&rail.closed&&!lastClosed&&px>4.1&&px<7.7&&Math.abs(pz)<4.0)px=px<5.96?3.91:7.92;lastClosed=rail.closed;
 const safe=lookoutSafe(rail);
 if(!trip&&!safe&&lastSafe&&px>4.08&&px<7.72&&Math.abs(pz-lookoutWalkZ)<1.80){px=px<5.96?3.89:7.92;}
 lastSafe=safe;
 if(trip&&exitAt&&exitAt===rail.stop&&rail.door>.15)leaveRail(rail);
 let move=0;
 const f=T.MathUtils.clamp((key.has('w')||key.has('arrowup')?1:0)-(key.has('s')||key.has('arrowdown')?1:0)-stick.y,-1,1),l=T.MathUtils.clamp((key.has('d')||key.has('arrowright')?1:0)-(key.has('a')||key.has('arrowleft')?1:0)+stick.x,-1,1);
 if(trip){
  const scale=dt*2.14/Math.max(1,Math.hypot(f,l));
  wx=T.MathUtils.clamp(wx+(l*Math.cos(yaw)-f*Math.sin(yaw))*scale,-.61,.62);
  wz=T.MathUtils.clamp(wz+(-f*Math.cos(yaw)-l*Math.sin(yaw))*scale,-5.19,5.19);
 }else if(active&&!seated&&(Math.abs(f)+Math.abs(l)>.03)){
  const pace=key.has('shift')?6.35:3.55,scale=dt*pace/Math.max(1,Math.hypot(f,l)),dx=(l*Math.cos(yaw)-f*Math.sin(yaw))*scale,dz=(-f*Math.cos(yaw)-l*Math.sin(yaw))*scale;
  coastAuto=false;walkGuide=[];
  const ox=px,oz=pz;
  if(roomNow(px+dx,pz,rail))px+=dx;
  if(roomNow(px,pz+dz,rail))pz+=dz;
  move=Math.hypot(px-ox,pz-oz);
 }
 if(active&&!trip&&!seated&&(coastAuto||walkGuide.length)){
  const goal=walkGuide[0]??[coastWalkX,coastSign>0?64:-66],dx=goal[0]-px,dz=goal[1]-pz,delta=Math.hypot(dx,dz);
  const inc=Math.min(delta,dt*(walkGuide.length?3.18:2.14));
  if(delta<.035){
   if(walkGuide.length){walkGuide.shift();if(!walkGuide.length){yaw=-1.67;pitch=-.035;showHint('已抵達海岸步道');}}
   else coastAuto=false;
  }else if(roomNow(px+dx*inc/delta,pz+dz*inc/delta,rail)){
   px+=dx*inc/delta;pz+=dz*inc/delta;move+=inc;
   if(walkGuide.length){
    const angle=Math.atan2(-dx,-dz);
    yaw+=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw))*Math.min(1,dt*3.0);
   }
  }
 }
 step+=move;
 const level=seated?.eye??1.67;
 eye+=(level-eye)*Math.min(1,dt*8.4);
 const y=eye+slope(px,pz)+shrineHeight(px,pz)+Math.max(lookoutRamp(px,pz),platformLevel(px,pz))+(move>.0001?Math.sin(step*7.6)*.021:0);
 if(trip)cam.position.set(trainX+wx,2.042,rail.z+wz);else cam.position.set(px,y,pz);lift.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));cam.lookAt(lift.add(cam.position));
 sky.value=dusk;
 if(environment)environment(dusk);
 if(Math.abs(dusk-shadowLight)>.085||(shadowLight!==wanted&&Math.abs(dusk-wanted)<.015)){
  shadowLight=Math.abs(dusk-wanted)<.015?wanted:dusk;
  sun.position.set(57+43*shadowLight,75-54*shadowLight,-43+29*shadowLight);
  R.shadowMap.needsUpdate=true;
 }
 sc.fog.color.copy(dayFog).lerp(duskFog,dusk);sun.intensity=2.78-dusk*.21;light.intensity=1.37-dusk*.47;sc.environmentIntensity=.61-dusk*.22;sun.color.setRGB(1,1-.40*dusk,.85-.55*dusk);lanternGlow.emissiveIntensity=.46+1.93*dusk;
 shoreClock.value=gameT;sandLight.value=dusk;
 for(const w of [pondW,sea]){w.u.tm.value=gameT;w.u.dusk.value=dusk;}
 for(const g of gateData){g.piv.rotation.y=Math.PI*.5*g.dir;g.piv.rotation.z=g.dir*.5*Math.PI*(1-rail.drop);}
 redLamp.emissiveIntensity=rail.closed?(Math.sin(gameT*12)>0?2.2:.3):.12;
 carriage.update(rail);
 if(GPU){
  petals.visible=quality>0&&Math.hypot(px-pond.x,pz-pond.z)<41;
  if(petals.visible)for(let i=0;i<petalCount;i++){const [x,y,z,s,a]=falling[i],D=gameT*s, h=(y-D+120)%10;dummy.position.set(pond.x+x+Math.sin(gameT*.52+a)*1.23,h+.25,pond.z+z+Math.cos(gameT*.61+a)*1.01);dummy.rotation.set(a+D,gameT*.39,a+D*.76);dummy.scale.setScalar(.52+(i%5)*.11);dummy.updateMatrix();petals.setMatrixAt(i,dummy.matrix);}petals.instanceMatrix.needsUpdate=true;
  sail(gameT,sea.u);
  reflect(quality,frame,trip,dusk);
  R.render(sc,cam);
 }else {
  simView.length=proxy.length;for(const g of gateData){if(rail.drop>.7)simView.push({geo:'box',x:g.x,y:1.05,z:g.z+g.dir*2.7,w:.13,h:.13,d:5.45,ry:0,mat:yellow});}
  if(Math.abs(cam.position.z-rail.z)<72)for(const a of carriage.proxies)simView.push({...a,z:a.z+rail.z+(a.mover?.value??0)});
  sail(gameT,sea.u,simView);
  R.draw(cam,{night:dusk*.78,dusk,bay:atlas,clear:photo,peds:[],cars:[],objects:simView,pond,kmRaster:true,surfaces:raw,time:gameT});
 }
 if(frame%(GPU?6:2)===0){radar(rail);tripHUD(rail);}
 const crossing=rail.closed&&Math.abs(pz)<9,lookout=!safe&&Math.abs(pz-lookoutWalkZ)<5.4;
 $('signal').hidden=trip||!active||(!crossing&&!lookout)||Math.abs(px-5.9)>28;
 if(active){
  const sx=trip?cam.position.x:px,sz=trip?cam.position.z:pz;
  sound.update({t:gameT,shore:seaEdge(sz)-sx,wind:Math.min(1,sx/30),foot:dt?move/dt:0,sand:px>24,train:Math.hypot(trainX-sx,rail.z-3.10-sz),rail:railRate,traffic:61,aboard:trip,door:rail.door>.24,stop:rail.stop,warning:crossing||lookout,signal:Math.hypot(sx-5.70,lookout?sz-lookoutWalkZ:sz)});
 }
}
$('hint').textContent=mobile?'左側搖桿移動 · 拖曳轉向':'WASD 移動 · 拖曳轉向 · E 坐下／起身 · C 取景';
$('enter').disabled=false;$('enter').textContent='開始散步';
$('loading').textContent=GPU?'進入後播放海浪，可隨時靜音':'相容模式 · 海面與倒影會簡化，可隨時靜音';
requestAnimationFrame(draw);
