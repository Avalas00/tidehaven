import * as T from './three.module.min.js';
import {shrine as S} from './km-layout.js';

function masonry(color,set,tile,relief,role='stone'){
 const m=new T.MeshStandardMaterial({color,map:set?.color??null,normalMap:set?.normalgl??null,roughnessMap:set?.roughness??null,roughness:.91,normalScale:new T.Vector2(relief,relief)});
 m.userData.masonry=true;m.userData.stoneRole=role;
 m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
  #include <uv_vertex>
  vec4 kmStone=vec4(position,1.0);
  #ifdef USE_INSTANCING
  kmStone=instanceMatrix*kmStone;
  #endif
  kmStone=modelMatrix*kmStone;
  vec3 a=abs(normal);
  vec2 stoneUV=(a.y>a.z&&a.y>a.x?kmStone.xz:a.x>a.z?kmStone.zy:kmStone.xy)/${tile.toFixed(3)};
  #ifdef USE_MAP
  vMapUv=stoneUV;
  #endif
  #ifdef USE_NORMALMAP
  vNormalMapUv=stoneUV;
  #endif
  #ifdef USE_ROUGHNESSMAP
  vRoughnessMapUv=stoneUV;
  #endif
  `);
 };
 m.customProgramCacheKey=()=>('stoneUV'+tile);
 return m;
}
function trimmed(){
 const g=new T.BoxGeometry(1,1,1,4,2,4),p=g.getAttribute('position'),o=new T.Vector3(),a=new T.Vector3(),delta=new T.Vector3();
 for(let i=0;i<p.count;i++){
  o.fromBufferAttribute(p,i);
  a.set(T.MathUtils.clamp(o.x,-.437,.437),T.MathUtils.clamp(o.y,-.42,.42),T.MathUtils.clamp(o.z,-.437,.437));
  delta.copy(o).sub(a).normalize().multiplyScalar(.064);
  p.setXYZ(i,a.x+delta.x,a.y+delta.y,a.z+delta.z);
 }
 g.computeVertexNormals();return g;
}
export function buildShrine({add,B,Q,cv,tex,signage,line,scene,GPU,rand,pick,raw,shared}){
 const {wood,iron,slate,grass,jade,lanternGlow}=shared;
 const {x,gate,terrace,front,steps,tread,rise,width,back}=S;
 const top=steps*rise,kind=trimmed(),toriiPillar=new T.CylinderGeometry(.90,1,1,24);
 const grain=raw.shrinegranite??raw.concrete,wallRaw=raw.shrinewall??raw.brick;
 const slabs=[0xa09d91,0xb2ac9f,0xbdb6a9,0xa6a49b,0x8d9288,0x989a8e,0x84917b].map(c=>masonry(c,grain,1.09,.63));
 const block=[0x97968e,0x8c9189,0x7c837a,0xb0a799,0x797e72].map(c=>masonry(c,wallRaw,1.55,.80,'wall'));
 const grout=new T.MeshStandardMaterial({color:0x635f50,roughness:.96});
 const moss=[0x64774b,0x727b54,0x586b47].map(c=>new T.MeshStandardMaterial({color:c,roughness:.98}));
 const red=new T.MeshStandardMaterial({color:0x9c382e,roughness:.76});
 const redShade=new T.MeshStandardMaterial({color:0x682e27,roughness:.83});
 const bark=new T.MeshStandardMaterial({color:0x584d3a,roughness:.92});
 const hemp=new T.MeshStandardMaterial({color:0xbba575,roughness:.94});
 const paper=new T.MeshStandardMaterial({color:0xf0ead8,roughness:.9,side:T.DoubleSide});
 const paperWarm=new T.MeshStandardMaterial({color:0xe3bb80,roughness:.85,emissive:0xff9f50,emissiveIntensity:.29});
 const cedar=new T.MeshStandardMaterial({color:0x725039,roughness:.83});
 const trim=(m,xx,y,z,w,h,d,rot=0,shadow=false)=>add(kind,m,xx,y,z,w,h,d,rot,shadow);
 // The pavers are individual chipped stones, not one repeat of a flat quad.
 B(grout,x,.015,-31.8,5.05,.044,8.8,0,false);
 for(let row=0;row<13;row++){
  const z=-27.75-row*.645;
  for(let col=-3;col<=3;col++){
   const xx=x+col*.69+rand(-.019,.019),w=.653+rand(-.04,.039);
   trim(pick(slabs),xx,.054+rand(-.009,.007),z+rand(-.022,.023),w,.062,.591+rand(-.055,.035),rand(-.028,.028));
   if((row*7+col)%8===0)Q(pick(moss),xx+w*.45,.078,z+rand(-.22,.22),rand(.021,.068),.009,rand(.035,.093),0,false);
  }
 }
 for(let i=0;i<steps;i++){
  const z=front-(i+.5)*tread,y=(i+1)*rise;
  B(grout,x,y*.5-.006,z,5.06,y+.012,tread+.013,0,true);
  for(let col=-2;col<=2;col++){
   const stepMat=slabs[(i*4+col+7)%slabs.length];
   trim(stepMat,x+col*1.012,y-.046,z,1.0,.103,tread-.013,rand(-.009,.009),true);
   trim(stepMat,x+col*1.012,y-rise*.61,z+tread*.49,.988,rise*.93,.048,0,true);
   if((i+col+4)%4===0)Q(moss[(i+col+4)%moss.length],x+col*1.012+.46,y+.003,z-.058,.06,.008,.08,0,false);
  }
  for(const d of [-1,1])trim(pick(block),x+d*2.75,y*.49,z,.47,Math.max(.16,y),tread-.019,0,true);
 }
 if(GPU) B(grout,x,top*.5-.009,(back+terrace)*.5,width*2,top+.011,terrace-back,0,true);
 for(let row=0;row<33;row++){
  const z=terrace-.29-row*.675;
  for(let col=-10;col<=10;col++){
   const xx=x+col*.775+(row%2?.075:-.075);
   trim(pick(slabs),xx,top-.026+rand(-.013,.011),z,.735+rand(-.052,.033),.051,.634+rand(-.052,.019),rand(-.028,.027));
   if((row*29+col+41)%15===0)Q(pick(moss),xx+.33,top+.003,z+rand(-.24,.25),rand(.025,.081),.011,rand(.034,.096),0,false);
  }
 }
 for(const side of [-1,1]){
  const xx=x+side*width;
  for(let i=0;i<28;i++){
   const z=terrace-.43-i*.79;
   for(let row=0;row<3;row++){
    trim(pick(block),xx+.04*side,row*.32+.153,z+(row%2?.2:0),.51,.296,.742,rand(-.047,.048),true);
   }
   trim(pick(slabs),xx,top-.01,z,.67,.17,.783,0,true);
  }
  for(let i=0;i<7;i++){
   const xx=x+side*(2.72+(i+.5)*.814);
   for(let row=0;row<3;row++)trim(pick(block),xx+(row%2?side*.12:0),row*.32+.155,terrace-.083,.784,.295,.64,0,true);
   trim(pick(slabs),xx,top-.025,terrace-.073,.796,.178,.79,0,true);
  }
 }
 // Vermilion torii; sloped caps follow the top beam, not the pillars.
 for(const d of [-1,1]){
  const xx=x+d*2.08;
  trim(pick(slabs),xx,.165,gate,1.06,.33,1.08,0,true);
  trim(iron,xx,.37,gate,.69,.156,.68,0,true);
  if(GPU){add(toriiPillar,red,xx,2.40,gate,.275,4.12,.275,0,true);}
  else B(red,xx,2.4,gate,.53,4.12,.53,0,true);
  trim(redShade,xx,3.52,gate,.596,.102,.608,0,true);
 }
 trim(red, x,3.68,gate,5.98,.30,.39,0,true);
 trim(red, x,4.54,gate,6.35,.311,.564,0,true);
 trim(redShade,x,4.34,gate,5.73,.102,.466,0,true);
 for(let i=0;i<17;i++){
  const n=i-8, y=4.735+.192*(Math.abs(n)/8)**2;
  trim(slate,x+n*.428,y,gate,.466,.144,.751,0,true);
 }
 trim(wood,x,4.126,gate,.53,.606,.43,0,true);
 signage('潮見神社',1.31,.60,x,4.113,gate+.263,0,'#523328');
 if(GPU){
  for(let j=0;j<27;j++){
   const a=(j-13.5)*.151,b=a+.151;
   line(scene,hemp,[x+a,3.486+.13*(a/2.08)**2,gate+.23],[x+b,3.486+.13*(b/2.08)**2,gate+.23],.036);
  }
 }else B(hemp,x,3.487,gate+.234,4.05,.064,.053);
 for(const dx of [-1.43,-.48,.48,1.43]){
  B(paper,x+dx,3.36,gate+.285,.17,.248,.026,0,false);
  B(paper,x+dx-.052,3.214,gate+.286,.11,.129,.027,0,false);
 }
 function lantern(xx,y,z){
  trim(pick(slabs),xx,y+.08,z,.652,.16,.63,rand(-.1,.1),true);
  trim(pick(block),xx,y+.25,z,.44,.18,.436,0,true);
  trim(pick(slabs),xx,y+.49,z,.26,.36,.257,0,true);
  trim(pick(slabs),xx,y+.705,z,.48,.13,.49,0,true);
  B(paperWarm,xx,y+.88,z,.242,.30,.23,0,false);
  for(const a of [-1,1])for(const b of [-1,1])trim(pick(block),xx+a*.171,y+.897,z+b*.168,.081,.299,.081);
  trim(pick(block),xx,y+1.05,z,.61,.108,.593,0,true);
  trim(pick(slabs),xx,y+1.155,z,.48,.145,.457,0,true);
  trim(pick(block),xx,y+1.278,z,.16,.163,.17,0,true);
 }
 for(const d of [-1,1]){lantern(x+d*3.24,.0,-33.36);lantern(x+d*3.67,top,-42.62);lantern(x+d*3.67,top,-48.15);}
 signage('參道',.88,.59,x-3.15,.92,-29.85,.10,'#494335');
 trim(cedar,x-3.15,.492,-29.99,.081,1.04,.09);
 // Ema rack, offertory space, and a covered temizuya on the upper terrace.
 const emaX=x+5.7,emaZ=-46.4;
 for(const d of [-1,1]){trim(cedar,emaX+d*1.07,top+1.12,emaZ,.113,2.24,.12,0,true);trim(pick(slabs),emaX+d*1.07,top+.08,emaZ,.36,.166,.35);}
 trim(wood,emaX,top+2.25,emaZ,2.62,.114,.44,0,true);
 for(let row=0;row<3;row++){
  trim(hemp,emaX,top+1.81-row*.458,emaZ+.027,2.10,.037,.035);
  for(let c=-3;c<=3;c++){
   const xx=emaX+c*.272+rand(-.036,.032),yy=top+1.67-row*.461;
   trim(pick([hemp,cedar,paperWarm]),xx,yy,emaZ+.09,.208,.177,.025);
   B(redShade,xx,yy+.011,emaZ+.109,.11,.012,.009);
  }
 }
 const basinX=x-5.67,basinZ=-47.2;
 for(const d of [-1,1])for(const e of [-1,1])trim(wood,basinX+d*.97,top+1.15,basinZ+e*.65,.112,2.30,.126,0,true);
 trim(pick(block),basinX,top+.62,basinZ,1.76,.75,1.10,0,true);
 const filled=new T.MeshStandardMaterial({color:0x597971,roughness:.18,metalness:.21});
 B(filled,basinX,top+1.004,basinZ,1.49,.016,.82);
 for(const e of [-1,1]){trim(pick(slabs),basinX,top+1.036,basinZ+e*.488,1.78,.108,.138);trim(pick(slabs),basinX+e*.80,top+1.036,basinZ,.139,.108,1);}
 for(let j=-6;j<=6;j++)trim(slate,basinX+j*.209,top+2.33- .04*Math.abs(j)/6,basinZ,.223,.146,1.73,0,true);
 trim(wood,x,top+.41,-51.74,1.90,.79,.77,0,true);
 for(let i=-5;i<=5;i++)trim(cedar,x+i*.142,top+.841,-51.74,.106,.083,.64);
 // Continuous plinth and a low grove behind the main building.
 for(let j=-5;j<=5;j++)trim(slabs[(j+6)%slabs.length],x+j*.765,top+.045,-55.70,.754,.138,4.97,0,true);
 const forest=[0x58724f,0x688057,0x465e41,0x5c7753].map(c=>new T.MeshStandardMaterial({color:c,roughness:.94}));
 for(let j=0;j<14;j++){
  const tx=x-21+j*2.5+rand(-.48,.48),tz=-65.1+rand(-5.4,1.3),h=rand(3.0,6.8);
  B(bark,tx,h*.43,tz,.235,h*.95,.21,0,true);
  for(let i=0;i<7;i++){
   const a=i*2.399,rad=rand(.3,1.4);
   Q(pick(forest),tx+Math.cos(a)*rad,h*.61+rand(.25,2.6),tz+Math.sin(a)*rad,rand(.70,1.51),rand(.71,1.55),rand(.66,1.46),a,true);
  }
 }
 // Street walls: separate caps, worn joints and vegetation at ground contact.
 for(const [xx,zz,len,way] of [[-7.90,-18.42,7.5,0],[-26.1,5.34,6.4,0],[-28.1,-30.5,4.4,Math.PI/2],[-5.98,22.2,5.5,0]]){
  for(let i=0;i<Math.floor(len/.73);i++){
   const n=i*.73-len*.5+.365,sx=xx+Math.cos(way)*n,sz=zz-Math.sin(way)*n;
   for(let row=0;row<2;row++)trim(pick(block),sx+.12*Math.cos(way)*(row%2),.17+row*.29,sz-.12*Math.sin(way)*(row%2),.699,.266,.40,way,true);
   trim(pick(slabs),sx,.708,sz,.715,.147,.52,way);
   if(i%2===0){
    Q(pick(moss),sx,.087,sz+.24,rand(.11,.31),rand(.028,.083),.11,0,false);
    Q(pick([grass,moss[1],jade]),sx-.16,.69,sz-.26,.49,rand(.27,.47),.48,rand(0,3),false);
   }
  }
 }
 return {stoneSets:{slabs,block}};
}
