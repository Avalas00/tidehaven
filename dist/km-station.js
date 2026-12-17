import {benches,lookoutWalkZ,lookoutRamp} from './km-walk.js';
import * as T from './three.module.min.js';
import {station,bay,coastWalkX} from './km-rail-route.js';
import {seaEdge,slope} from './km-layout.js';
import {flatSurface} from './textures.js';

export function buildStation({B,Q,line,polygon,signage,scene,GPU,cv,tex,raw,rand,pick}){
 const {x,z,platformX,platformY,platformZ,platformHalf}=station;
 const M=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const plaster=M(0xe2ded4,.84),madeWood=M(0x454138,.89),roof=M(0x47474a,.80),metal=M(0x929791,.54,.46),
  window=M(0x405453,.24,.45),base=M(0xb3ac9f,.96),shade=M(0x2b322e),white=M(0xe8e4d5),yellow=M(0xd9bc57,.85),
  gate=M(0x468268,.61),green=M(0x1d7b63,.70),trackBed=M(0x77746a),rail=M(0x7a898a,.18,.78),rust=M(0x6a4c39,.74),timber=M(0x736051);
 const slab=flatSurface(M(0xbcb8ae),raw.paving,2.20,.64);
 slab.userData.masonry=true;
 const wall=flatSurface(M(0xc1b39f),raw.shrinegranite??raw.concrete,1.4,.4);
 wall.userData.masonry=true;
 const plant=[M(0x617143),M(0x809064),M(0x536342)];
 const warm=new T.MeshStandardMaterial({color:0xfff3d1,emissive:0xffe4ac,emissiveIntensity:.92});
 const board=M(0x344640);
 const weathered=tex(cv(384,384,(g,w,h)=>{
   g.fillStyle='#cfcdc0';g.fillRect(0,0,w,h);
   for(let i=0;i<350;i++){const X=rand(0,w),Y=rand(0,h),a=rand(10,40);const p=g.createRadialGradient(X,Y,0,X,Y,a);p.addColorStop(0,i%3?'#63594711':'#f7eee024');p.addColorStop(1,'#8c786c00');g.fillStyle=p;g.fillRect(X-a,Y-a,a*2,a*2);}
   for(let i=0;i<4300;i++){g.fillStyle=i%4?'#6c67515c':'#fff7db78';g.fillRect(rand(0,w),rand(0,h),rand(.3,2.5),rand(.5,3.0));}
 }));
 plaster.map=weathered;plaster.bumpMap=weathered;plaster.bumpScale=.032;plaster.userData.masonry=true;
 // Grain and tile seams read at walking distance, no facade photo overlay.
 const lumber=tex(cv(384,512,(g,w,h)=>{
  g.fillStyle='#8b7961';g.fillRect(0,0,w,h);
  for(let i=0;i<465;i++){
   const x=(i*51.854)%w,y=(i*i*1.176)%h,yy=33+i%137;
   g.strokeStyle=i%4===0?'#d7bd8d54':'#322a224c';g.lineWidth=.4+i%5*.26;
   g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+3,y+yy*.28,x-3,y+yy*.63,x+2,y+yy);g.stroke();
  }
 }));
 madeWood.map=lumber;madeWood.bumpMap=lumber;madeWood.bumpScale=.017;madeWood.userData.masonry=true;
 const tile=tex(cv(512,384,(g,w,h)=>{
  g.fillStyle='#54514d';g.fillRect(0,0,w,h);
  for(let j=-1;j<9;j++)for(let i=-1;i<9;i++){
   const xx=i*64+(j%2)*32,yy=j*48,c=46+((i*i*41+j*j*23+i*j*33)%38+38)%38;
   const line=g.createLinearGradient(xx,yy,xx+55,yy+49);
   line.addColorStop(0,'rgb('+[c+19,c+18,c+16]+')');line.addColorStop(.61,'rgb('+[c,c,c+3]+')');line.addColorStop(1,'rgb('+[c+11,c+10,c+9]+')');
   g.fillStyle=line;g.fillRect(xx+1,yy+1,63,47);g.fillStyle='#241e1ab0';g.fillRect(xx+1,yy+46,63,2);
  }
  for(let i=0;i<3700;i++){g.fillStyle=i%5?'#ddd0ac15':'#17181763';g.fillRect((i*19.214)%w,(i*i*.524)%h,.7+(i%3)*.5,1);}
 }));
 tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(1.1,1.3);
 roof.map=tile;roof.bumpMap=tile;roof.bumpScale=.049;roof.color.setHex(0xb7aca3);roof.userData.masonry=true;
 const metalDrain=M(0x514b43,.56,.57), glassTrim=M(0x7b8479,.40,.55), mortar=M(0x77746b,.91);
 const pane=tex(cv(300,384,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,'#778a8b');grad.addColorStop(.48,'#68797b');grad.addColorStop(.51,'#38474b');grad.addColorStop(1,'#303939');g.fillStyle=grad;g.fillRect(0,0,w,h);
  g.fillStyle='#a6afa131';g.beginPath();g.moveTo(0,h*.36);g.lineTo(w,h*.05);g.lineTo(w,h*.23);g.lineTo(0,h*.53);g.fill();
  g.fillStyle='#e7d6ac9c';g.fillRect(w*.21,h*.77,w*.56,3);
  for(let i=0;i<18;i++){g.fillStyle=['#8a6c49','#b6a078','#84776c','#a98258'][i%4];const x=w*.21+i*w*.031,y=h*.77-(i%4+3)*3;g.fillRect(x,y,4+i%4,h*.77-y);}
 }));
 window.map=pane;window.color.setHex(0x92a2a7);window.userData.masonry=true;
 const stationCap=(text,ww,hh,xx,yy,zz,bg='#1d7862')=>signage(text,ww,hh,xx,yy,zz,-Math.PI/2,bg);
 // A-gate hall: exposed gable, white panels and timber diagonals, with the
 // real facade's turquoise-green station sign and the entrance left open.
 const ridge=7.23,eave=3.27,half=5.05,frontX=x,farX=x+7.56;
 polygon(plaster,[[frontX,eave,z-half],[frontX,eave,z+half],[frontX,ridge,z]]);
 polygon(plaster,[[farX,eave,z+half],[farX,eave,z-half],[farX,ridge,z]]);
 for(const s of [-1,1]){
  polygon(roof,[[frontX-.52,ridge+.16,z],[farX+.48,ridge+.16,z],[farX+.48,eave+.04,z+s*(half+.42)],[frontX-.52,eave+.04,z+s*(half+.42)]]);
  for(let j=0;j<16;j++){
   const u=(j+.5)/16,zz=z+s*u*(half+.415),yy=ridge+.18-u*(ridge-eave+.12);
   B(j%3===0?metal:roof,(frontX+farX)*.5,yy,zz,8.49,.037,.085,0,false);
  }
  B(madeWood,(farX+frontX)*.5,3.272,z+s*(half+.15),8.68,.225,.197,0,true);
  B(plaster,(farX+frontX)*.5,1.70,z+s*(half-.09),7.62,3.28,.18,0,true);
  B(madeWood,frontX+.077,1.685,z+s*(half-.20),.223,3.33,.238,0,true);
  const A=[frontX-.038,eave+.10,z+s*(half+.11)], P=[frontX-.038,ridge+.025,z];
  line(scene,madeWood,A,P,.12);line(scene,metal,[frontX-.14,eave+.09,z+s*(half+.17)],[frontX-.14,ridge+.13,z],.076);
  line(scene,madeWood,[frontX-.071,eave+.22,z+s*.20],[frontX-.071,5.67,z+s*2.02],.061);
  line(scene,madeWood,[frontX-.071,5.08,z+s*2.71],[frontX-.071,5.08,z+s*.07],.067);
  // Rain gutters with drain shoes and divided facade glazing.
  B(metalDrain,(frontX+farX)*.5-.035,3.232,z+s*(half+.405),8.73,.106,.121,0,true);
  B(metalDrain,frontX-.14,1.63,z+s*(half-.069),.069,3.22,.075,0,true);
  B(metalDrain,frontX-.22,.12,z+s*(half-.069),.23,.080,.074,0,false);
  const wZ=z+s*3.79;
  B(plaster,frontX+.04,.47,wZ,.20,.92,2.09,0,true);
  B(window,frontX+.11,1.94,wZ,.098,1.68,1.73,0,false);
  for(const u of [-.87,0,.87])B(glassTrim,frontX-.01,1.94,wZ+u,.100,1.75,.052,0,false);
  for(const y of [1.10,1.93,2.77])B(glassTrim,frontX-.01,y,wZ,.10,.062,1.79,0,false);
  B(mortar,frontX-.016,1.067,wZ,.223,.070,1.91,0,true);
 }
 B(madeWood,frontX-.045,3.31,z,.248,.193,10.25,0,true);
 B(madeWood,frontX-.085,5.22,z,.11,3.75,.164,0,true);
 for(const s of [-1,1]){
  B(shade,frontX-.081,6.12,z+s*.37,.102,.83,.54,0,false);
  for(let j=0;j<7;j++)B(metal,frontX-.143,5.78+j*.104,z+s*.37,.017,.024,.49,0,false);
 }
 stationCap('江ノ島駅|ENOSHIMA STA.',2.87,1.28,frontX-.219,4.24,z,'#4a967f');
 stationCap('1　藤沢方面',2.3,.51,frontX+.29,2.70,z-.04,'#425840');
 B(slab,-12.05,.046,z,7.30,.091,10.31,0,false);
 for(let i=0;i<12;i++)for(let j=-8;j<=8;j++){
  const a=-15.37+i*.61,b=z+j*.606+(i%2?.068:0);
  B(i%3===0&&j%4===0?base:slab,a,.095,b,.587,.025,.56,0,false);
 }
 B(base,-3.91,.078,z,8.73,.156,9.75,0,false);
 for(let i=-9;i<=9;i++)B(yellow,-3.65,.172,z+i*.43,.55,.029,.35,0,false);
 for(let i=-2;i<=2;i++){
  const p=z+i*1.37;
  B(gate,-2.89,.61,p,.91,1.13,.38,0,true);B(shade,-2.89,1.192,p,.73,.11,.36,0,false);
  B(warm,-3.14,1.252,p,.14,.011,.146,0,false);B(metal,-3.363,.71,p,.029,.31,.284,0,false);
 }
 B(green,frontX-.74,.695,z+4.52,.21,1.38,.61,0,true);stationCap('入口',.56,.33,frontX-.86,1.16,z+4.53,'#32806a');
 // Side annexes frame the reference, using original geometry and no photo overlay.
 for(const s of [-1,1]){
  const b=z+s*7.9;
  B(s<0?plaster:shade,-8.21,1.58,b,7.1,3.12,5.15,0,true);
  B(roof,-8.4,3.21,b,7.71,.184,5.61,0,true);
  for(let j=-2;j<=2;j++){const zz=b+j*.81;
   B(window,-11.78,1.62,zz,.08,1.94,.717,0,false);
   B(madeWood,-11.82,1.60,zz+.42,.084,2.01,.083,0,false);
  }
  stationCap(s<0?'江ノ電グッズ':'珈琲',2.72,.51,-11.88,2.91,b,s<0?'#32674f':'#4f4235');
  const rim=b-s*2.604;
  for(let k=0;k<4;k++){
   const xx=-10.4+k*1.35;
   B(window,xx,1.69,rim,1.187,1.94,.066,0,false);
   B(madeWood,xx+.63,1.7,rim,.082,2.07,.081,0,false);
   B(base,xx,.64,rim,1.12,.18,.17,0,false);
  }
 }
 for(let j=0;j<4;j++){
  const b=z-5.2-j*.59;
  B(pick([green,ironPalette(j),white]),-11.95,.68,b,.43,1.28,.51);
  B(window,-12.19,.884,b,.039,.66,.39,0,false);
  B(warm,-12.221,.91,b-.073,.024,.23,.13,0,false);
 }
 function ironPalette(j){return j===0?M(0xac6344):M(0x5d8196);}
 // Two side platforms and the passing loop per the operator's public plan.
 for(const [px,w,n] of [[platformX,5.17,1],[11.73,2.41,2]]){
  B(wall,px,platformY*.49,platformZ,w,platformY*.97,platformHalf*2,0,true);
  B(slab,px,platformY-.035,platformZ,w-.07,.096,platformHalf*2,0,false);
  const edge=px+(n===1?1:-1)*(w*.5-.36);
  for(let j=0;j<92;j++)B(yellow,edge,platformY+.036,platformZ-platformHalf+.21+j*.362,.32,.034,.302,0,false);
  for(let d=-1;d<=1;d+=2)B(white,px+d*(w*.5-.043),platformY+.014,platformZ,.069,.018,platformHalf*2,0,false);
  const canopyX=px-(n===1?1:-1)*.29;
  B(roof,canopyX,3.58,platformZ-1.30,w+.34,.13,20.1,0,true);
  B(madeWood,canopyX,3.34,platformZ-1.3,.14,.14,20.2,0,true);
  for(let j=0;j<5;j++){
   const zz=platformZ-10+j*4.2;
   B(madeWood,canopyX,2.06,zz,.111,2.68,.113,0,true);B(warm,canopyX,3.48,zz,.222,.061,1.39,0,false);
  }
  for(let j=0;j<15;j++){
   const zz=platformZ-10.73+j*1.42;
   B(madeWood,canopyX,3.427,zz,w+.30,.073,.083,0,true);
   if(j%3===0)for(const dir of [-1,1])B(metalDrain,canopyX+dir*(w*.5+.17),3.475,zz,.069,.058,4.31,0,false);
  }
  for(let j=0;j<2;j++){
   const zz=platformZ+j*7-4.5;
   B(woodBench(),px+(n===1?-.56:.20),1.13,zz,.67,.087,2.01,0,true);
   B(metal,px+(n===1?-.56:.20),.927,zz,.52,.39,1.34,0,false);
  }
  signage(n===1?'1　江ノ島':'2　江ノ島',2.25,.60,px,2.62,platformZ-3,0,'#226950');
 }
 function woodBench(){return timber;}
 B(trackBed,9.06,.036,platformZ,2.69,.108,43.0,0,false);
 for(let j=0;j<82;j++)B(timber,9.06,.135,23.1+j*.51,2.48,.11,.145,0,false);
 for(const a of [-.815,.815]){B(rust,9.06+a,.200,platformZ,.102,.145,43,0,false);B(rail,9.06+a,.287,platformZ,.081,.039,43,0,false);}
 for(let j=0;j<6;j++){
  B(slab,-.77+j*.234,.351+j*.053,platformZ, .255,.103,6.95,0,false);
  if(j===0)B(slab,-.92,.132,platformZ,.38,.162,6.95,0,false);
 }
 // Pacific-side exit is a compact fictional connection to the existing map.
 for(let i=0;i<19;i++)for(let j=-2;j<=2;j++)B(slab,-2.5+i*1.21,.048,63.5+j*.463,1.14,.095,.415,0,false);
 B(wall,bay.x,.35,bay.z,3.29,.69,15.0,0,true);
 B(slab,bay.x,.696,bay.z,3.23,.064,14.93,0,false);
 B(yellow,4.05,.75,bay.z,.29,.032,14.6,0,false);
 B(roof,1.73,3.30,bay.z,2.23,.12,7.9,0,true);
 for(const v of [-3.2,3.2])B(madeWood,1.73,1.98,bay.z+v,.126,2.52,.127,0,true);
 signage('濱海展望台',2.21,.56,1.63,2.65,bay.z+3.42,0,'#2b675a');
 // Fully walkable ramp at the north end and interlocked seaward crossing.
 for(let i=0;i<12;i++){
  const z=-56+.134+i*.267,hh=lookoutRamp(bay.x,z);
  B(slab,bay.x,(hh-.093)*.5,z,3.19,Math.max(.11,hh+.096),.269,0,false);
 }
 for(let i=0;i<21;i++){
  const x=1.71+i*.985;
  for(let j=-2;j<=2;j++)B(slab,x,.038,lookoutWalkZ+j*.435,.964,.073,.429,0,false);
 }
 for(const x of [3.73,8.25]){
  B(metal,x,.57,lookoutWalkZ-1.367,.09,1.13,.09);
  signage('海岸步道',1.07,.29,x,1.20,lookoutWalkZ-1.37,-Math.PI/2,'#36524c');
 }
 signage('海岸步道',2.03,.38,1.76,2.18,62.20,Math.PI,'#36524c');
 // Enopico-inspired little birds line the forecourt.
 for(let i=0;i<4;i++){
  const xx=-13.1-i*.59, zz=z-4.46;
  B(ironPalette(0),xx,.45,zz,.048,.86,.05,0,true);
  Q(i%2?green:base,xx,.953,zz,.096,.11,.062,0,true);Q(metal,xx-.052,1.029,zz,.064,.066,.058,0,true);
  Q(yellow,xx-.107,1.023,zz,.027,.018,.026,0,false);
 }
 return {stone:slab};
}

export function buildSeaside({B,Q,polygon,raw,rand,pick,Qstone=Q}){
 const M=(color,roughness=.9)=>new T.MeshStandardMaterial({color,roughness});
 const paving=flatSurface(M(0xc4c4b5),raw.paving,2.31,.60);
 const cap=M(0xada993),iron=M(0x596967,.62),timber=M(0x6d5541),salt=M(0xe0cda4);
 const shoreColors=[M(0x5e5c51),M(0x8d8171),M(0xaaa089),M(0xc5b5a0),M(0xd8c8ac),M(0x74766a)];
 const wrack=[M(0x5e5944),M(0x796746),M(0x647154)];
 for(let j=0;j<98;j++){
  const z=-67.5+j*1.39;
  B(paving,coastWalkX,.047,z,2.54,.104,1.41,0,false);
  B(cap,22.53,.016,z,.24,.202,1.42,0,false);
  if(j%4===0&&Math.abs(z)>5&&Math.abs(Math.abs(z)-26.5)>3){
   B(iron,22.10,.483,z,.064,.73,.077,0,true);
   B(iron,22.10,.824,z+2.78,.059,.055,5.52,0,false);
  }
 }
 for(const {x,z} of benches){
  B(paving,22.79,.012,z,4.58,.119,5.45,0,false);
  for(let n=0;n<5;n++)B(timber,x-.233+n*.119,.536,z,.106,.071,1.96,0,true);
  for(let n=0;n<4;n++)B(timber,x-.26-n*.018,.710+n*.088,z,.083,.069,1.96,0,true);
  for(const a of [-.76,.76]){
   B(iron,x,.28,z+a,.386,.492,.098);B(iron,x-.31,.647,z+a,.043,.74,.095);
   B(iron,x+.04,.744,z+a,.416,.052,.095);
  }
 }
 for(const z of [-52,-25.6,0,26,53]){
  for(let j=0;j<7;j++){const x=22.66+j*.421;B(j%2?cap:paving,x,slope(x,z)+.045,z,.438,.118,2.7,0,false);}
 }
 for(let i=0;i<480;i++){
  const z=rand(-68,69),d=rand(.79,9.2),x=seaEdge(z)-d;
  if(Math.sin(z*.27+d*.90)<-.37&&i%4!==0)continue;
  const a=rand(.049,.238),s=pick(shoreColors);
  Qstone(s,x,slope(x,z)+a*.14,z,a,a*rand(.21,.48),a*rand(.66,1.51),rand(0,3.14),false);
  if(i%11===0){const x2=x-.41,z2=z+.27;Q(salt,x2,slope(x2,z2)+.012,z2,.043,.018,.031,rand(0,4),false);}
 }
 for(let i=0;i<80;i++){
  const z=rand(-63,65),x=seaEdge(z)-rand(3.2,8.2);
  if(Math.sin(z*.174)<-.09)continue;
  Q(pick(wrack),x,slope(x,z)+.018,z,rand(.043,.14),.020,rand(.11,.26),rand(0,4),false);
 }
 for(const az of [-39,19,43]){
  for(let i=0;i<25;i++){
   const z=az+i*.41+((i%2)*.21-.10),x=27.3+i*.45+Math.sin(i*.3)*.60, yy=slope(x,z)+.006;
   polygon(pick(shoreColors),[[x-.095,yy,z-.09],[x+.066,yy,z-.12],[x+.154,yy-.003,z+.014],[x+.042,yy,z+.07],[x-.11,yy,z+.048]]);
  }
 }
}
