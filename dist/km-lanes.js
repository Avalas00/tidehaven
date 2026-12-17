// Small-scale cues that anchor the view: insulators, live warning bulbs, local
// shopfronts, overhead service cables, and shells at their actual world scales.
import * as T from './three.module.min.js';
import {station} from './km-rail-route.js';
import {seaEdge,slope} from './km-layout.js';

export function lanes({B,Q,scene,line,polygon,GPU,signage,rand,pick,shared}){
 const {wood,iron,cream,white,black,redLamp,lanternGlow,yellow,terrace}=shared;
 const varnish=new T.MeshStandardMaterial({color:0x774938,roughness:.59});
 const leaf=[0x405639,0x71804a,0x8a955c,0x4c6f42].map(color=>new T.MeshStandardMaterial({color,roughness:.93}));
 const asphaltPatch=new T.MeshStandardMaterial({color:0x555856,roughness:.75});
 const unlit=new T.MeshStandardMaterial({color:0x391914,roughness:.45});
 function cable(from,to,sag,r=.013,m=iron){
  const n=sag?10:1;
  function point(t){return from.map((v,i)=>v+t*(to[i]-v)-(i===1?4*t*(1-t)*sag:0));}
  for(let j=0;j<n;j++){
   const a=point(j/n),b=point((j+1)/n);
   if(GPU)line(scene,m,a,b,r);
   else{
    const axis=Math.abs(a[1]-b[1])>.5?2:1;
    const shift=(p,d)=>p.map((k,i)=>i===axis?k+r*d:k);
    polygon(m,[shift(a,-1),shift(b,-1),shift(b,1),shift(a,1)]);
   }
  }
 }
 const poles=[-38.9,-21.5,-3.4,10.3];
 for(const [i,x] of poles.entries()){
  const z=-4.09;
  B(terrace,x,3.54,z,.17,7.1,.172,0,true);
  B(iron,x,6.60,z,.11,.08,1.56);
  B(iron,x,5.74,z,.09,.10,1.23);
  for(let j=0;j<5;j++){
   const dz=[-.63,-.02,.63,-.27,.28][j],y=j<3?6.81:5.96;
   for(const k of [0,.06,.12])B(cream,x,y-k,z+dz,.086,.044,.11,0,false);
   if(i>0)cable([poles[i-1],y,z+dz],[x,y,z+dz],.44+.048*j);
  }
  for(const y of [5.1,4.8,4.5,.36,.78,1.2])B(y>4?iron:yellow,x,y,z,.204,.073,.21,0,false);
  if(i%2){
   B(iron,x,5.02,z-.22,.39,.80,.37);B(black,x,5.44,z-.22,.43,.05,.43);
   cable([x,4.96,z],[x,3.86,z-.17],.054,.017);
   B(iron,x,3.83,z-.17,.095,.19,.32);
  }
 }
 // Service mast and the insulators that terminate the overhead drop.
 B(terrace,-4.41,2.83,7,.153,5.68,.153);
 B(iron,-4.41,5.39,7,.67,.087,.095);
 for(let i=0;i<3;i++){
  B(cream,-4.6+i*.19,5.48,7,.087,.14,.092);
  cable([-3.4,6.81,-4.12+i*.32],[-4.6+i*.19,5.51,7.0],.55,.012);
 }
 B(iron,-4.68,3.38,7,.62,.07,1.98);
 for(const d of [-1,1])B(iron,-4.95,3.21,7+d*.74,.056,.45,.06);
 B(wood,-7.12,2.921,5.4,3.12,.127,.13);
 for(const d of [-1,1])B(wood,-7.12+d*1.49,1.49,5.4,.104,2.88,.104);
 for(const [x,z,s] of [[3.4,-3.58,1],[8.15,3.58,-1]]){
  for(let j=0;j<7;j++)B(black,x,1.01+j*.26,z,.236,.128,.24,0,false);
  B(iron,x,2.52,z,.18,.43,.95);
  for(const d of [-1,1]){
   B(black,x,2.52,z+d*.24,.275,.36,.38);
   Q(unlit,x-.152,2.52,z+d*.24,.026,.176,.176);
   Q(redLamp,x-.185,2.52,z+d*.24,.023,.123,.123);
   B(black,x-.23,2.692,z+d*.24,.27,.025,.34,0,false);
   const a=[x-.03,3.14,z-.49*d],b=[x-.03,3.93,z+.49*d];
   cable(a,b,0,.087,black);
   for(let j=0;j<3;j++){
    const vec=t=>a.map((p,i)=>p+(b[i]-p)*t);
    cable(vec(j*.333+.032),vec(j*.333+.202),0,.09,yellow);
   }
  }
  B(iron,x,.61,z-s*.26,.39,.93,.35);
  B(cream,x-.04,.67,z-s*.26,.42,.77,.29);
 }
 // A few low streaks of traffic paint break up the broad mirror, as in #503.
 for(let j=0;j<13;j++)B(white,1.35,.046,-2.88+j*.46,.257,.007,.439,0,false);
 for(const x of [-12.8,-6.91,-2.28]){
  B(asphaltPatch,x,.037,2.86,.67,.006,.67,0,false);
  for(let i=0;i<9;i++)B(iron,x,.045,2.86-.26+i*.065,.557,.013,.028,0,false);
 }
 for(let j=0;j<18;j++)B(terrace,-17.73+j*1.016,.126,-3.875,1.003,.172,.162,0,false);

 function planter(x,z,len){
  B(varnish,x,.231,z,.69,.41,len,0,true);
  for(const j of [-1,1])B(wood,x+j*.325,.459,z,.076,.081,len+.12);
  B(black,x,.45,z,.59,.038,len-.03);
  for(let i=0;i<17;i++){
   const dx=rand(-.2,.2),dz=rand(-len*.44,len*.44),h=rand(.13,.35);
   Q(pick(leaf),x+dx,.46+h*.64,z+dz,rand(.12,.25),h,.19,0,false);
   if(i%3===0)Q(i%2?cream:varnish,x+dx,.456+h*1.43,z+dz,.077,.051,.082,0,false);
  }
 }
 for(const side of [-1,1]){
  const z=station.z+side*4.20;
  planter(-9.61,z,1.76);
  // The roof casts a visual lintel and readable signage into the forecourt.
  B(wood,-8.66,3.215,z-side*.39,.49,.081,2.34);
  B(lanternGlow,-8.64,3.12,z-side*.39,.095,.067,.80,0,false);
  B(iron,-8.71,2.978,z-side*.39,.087,.039,.79,0,false);
 }
 signage('きっぷ｜乗車券',1.42,.314,-8.69,2.665,station.z-3.80,-Math.PI/2,'#365043');
 signage('精算所',1.35,.314,-8.69,2.665,station.z+3.80,-Math.PI/2,'#365043');
 signage('改札口　のりば',2.02,.41,-6.77,2.79,station.z,-Math.PI/2,'#243c3c');
 for(const z of [station.z-.75,station.z+.75])B(iron,-6.77,3.052,z,.03,.294,.032);
 for(const [x,z] of [[-5.29,5.84],[-8.6,5.86],[-2.4,-4.85]])planter(x,z,1.24);
 for(let j=0;j<4;j++){
  const x=-7.39+j*.49,z=5.40;
  B(iron,x,2.68,z,.053,.403,.045);
  Q(lanternGlow,x,2.39,z,.157,.237,.14);
  for(const y of [2.587,2.17])B(black,x,y,z,.20,.046,.184,0,false);
 }
}

// Pebble cross-sections from the superellipsoid treatment in #545.
// MIT Copyright (c) 2026 petergpt and contributors. See bay/LICENSE-MIT.txt.
export function strand({scene,rand,pick,Q,GPU}){
 const w=10,h=6,xyz=[],tri=[];
 const shape=(v,p)=>Math.sign(v)*Math.abs(v)**p;
 for(let i=0;i<=h;i++)for(let j=0;j<w;j++){
  const lat=(i/h-.5)*Math.PI,t=j/w*2*Math.PI,d=Math.max(.0001,Math.cos(lat))**.62;
  const x=d*shape(Math.cos(t),.684);
  const z=d*shape(Math.sin(t),.744)*(1+.14*x);
  xyz.push(x+.023*Math.cos(6*z),shape(Math.sin(lat),.62)+.087*Math.sin(3*x+z)+.071*z,z);
  if(i<h){
   const a=i*w+j,b=i*w+(j+1)%w;
   tri.push(a,a+w,b,b,a+w,b+w);
  }
 }
 const pebble=new T.BufferGeometry();
 pebble.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 pebble.setIndex(tri);pebble.computeVertexNormals();
 const colours=[0x625040,0x484843,0x777674,0x978677,0xbcafa1,0xe7d8b8];
 const mats=colours.map(color=>new T.MeshStandardMaterial({color,roughness:.50}));
 const stones=[];
 for(let k=0;k<135;k++){
  const center=k<10?17+rand(-5.8,5.8):rand(-67,67);
  const offset=rand(.84,2.15)+.45*Math.sin(center*.41);
  for(let j=0;j<5;j++){
   const z=center+rand(-.51,.51),x=seaEdge(z)-offset-rand(-.17,.29);
   const a=rand(.014,.054),c=pick(mats),y=slope(x,z)+a*.14;
   if(GPU)stones.push({x,y,z,w:a,h:a*rand(.25,.49),d:a*rand(.56,1.41),angle:rand(0,6.28),color:c.color});
   else if(j<3)Q(c,x,y,z,a,a*.32,a*.87,0,false);
  }
 }
 if(GPU){
  const m=new T.InstancedMesh(pebble,new T.MeshStandardMaterial({roughness:.47}),stones.length);
  const t=new T.Object3D();
  stones.forEach((s,i)=>{
   t.position.set(s.x,s.y,s.z);t.rotation.y=s.angle;t.scale.set(s.w,s.h,s.d);t.updateMatrix();
   m.setMatrixAt(i,t.matrix);m.setColorAt(i,s.color);
  });
  m.receiveShadow=true;m.castShadow=true;scene.add(m);
 }
}
