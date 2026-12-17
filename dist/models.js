import * as T from './three.module.min.js';

const tone=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const rubber=tone(0x1a1c1c,.88), treads=tone(0x252727,.9), chrome=tone(0xa6adb0,.26,.82);
const under=tone(0x171d20,.55,.2), fabric=tone(0x3f4241,.9), normalVec=new T.Vector3();
const headlamp=new T.MeshPhysicalMaterial({color:0xdde8ed,roughness:.19,clearcoat:1,emissive:0xffc889,emissiveIntensity:.75});
const taillamp=new T.MeshPhysicalMaterial({color:0x8b1019,roughness:.22,clearcoat:.7,emissive:0xda2733,emissiveIntensity:.72});
const windowMat=new T.MeshPhysicalMaterial({color:0x203742,roughness:.15,metalness:.38,clearcoat:1,clearcoatRoughness:.14,envMapIntensity:1.35});
const sphere=new T.SphereGeometry(1,18,13), cylinder=new T.CylinderGeometry(1,1,1,24);
const torus=new T.TorusGeometry(1,.27,12,44), rimGeo=new T.TorusGeometry(1,.075,9,34);
const box=new T.BoxGeometry(1,1,1);
function part(parent,geo,mat,x,y,z,w=1,h=1,d=1){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.receiveShadow=true;parent.add(o);return o;}
function rounded(parent,mat,x,y,z,w,h,d){return part(parent,sphere,mat,x,y,z,w*.5,h*.5,d*.5);}
function shapeGeo(rows,sections,around){
 const verts=[],indices=[],curves=[];
 for(let c=0;c<around;c++){
  const angle=Math.PI*2*c/around;const sin=Math.sin(angle),cos=Math.cos(angle);
  curves[c]=new T.CatmullRomCurve3(rows.map(([z,width,base,roof])=>{
   const X=Math.sign(cos)*Math.pow(Math.abs(cos),.59)*width;
   const Y=(Math.sign(sin)*Math.pow(Math.abs(sin),.76)+1)/2;
   return new T.Vector3(X,T.MathUtils.lerp(base,roof,Y),z);
  }),false,'centripetal');
 }
 for(let r=0;r<=sections;r++)for(let c=0;c<around;c++){
  const p=curves[c].getPoint(r/sections,normalVec);verts.push(p.x,p.y,p.z);
  if(r<sections){const a=r*around+c,b=r*around+(c+1)%around;indices.push(a,b,a+around,b,b+around,a+around);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
// Noses and tails are rounded longitudinal lofts; the distinct canopy is glass,
 // not windows cut into a painted box. The axes are x across, +z rearward.
const body=shapeGeo([[-2.36,.045,.42,.58],[-2.29,.58,.34,.72],[-2.15,.90,.29,.84],[-1.58,.98,.30,.93],[-.68,.962,.32,.94],[.35,.954,.33,.92],[1.41,.98,.32,.91],[2.18,.91,.34,.90],[2.31,.59,.38,.83],[2.36,.03,.51,.66]],30,32);
const canopy=shapeGeo([[-1.28,.63,.842,.855],[-.98,.74,.845,1.04],[-.63,.79,.854,1.31],[-.30,.755,.87,1.474],[.24,.736,.89,1.498],[.70,.73,.894,1.43],[1.12,.71,.889,1.16],[1.52,.625,.85,.868]],24,32);
const roofGeo=shapeGeo([[-.64,.51,1.327,1.345],[-.33,.62,1.46,1.488],[.23,.63,1.465,1.512],[.61,.58,1.415,1.451],[.82,.42,1.341,1.368]],18,26);
const bolts=new T.CylinderGeometry(1,1,1,8);
function attachWheel(g,x,z,detail){
 const hub=new T.Group();hub.position.set(x,.357,z);hub.rotation.y=Math.PI/2;g.add(hub);
 part(hub,torus,rubber,0,0,0,.281,.281,.408);
 part(hub,rimGeo,chrome,0,0,.081,.229,.229,.229);
 part(hub,rimGeo,chrome,0,0,-.081,.229,.229,.229);
 const disc=part(hub,cylinder,under,0,0,0,.20,.17,.20);disc.rotation.x=Math.PI/2;
 if(detail){
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const spoke=rounded(hub,chrome,Math.sin(a)*.112,Math.cos(a)*.112,.108,.038,.226,.027);spoke.rotation.z=-a;}
  const treadSet=new T.InstancedMesh(box,treads,20),o=new T.Object3D();
  for(let j=0;j<20;j++){const a=j*Math.PI/10;o.position.set(Math.sin(a)*.353,Math.cos(a)*.353,0);o.rotation.set(0,0,-a);o.scale.set(.03,.008,.17);o.updateMatrix();treadSet.setMatrixAt(j,o.matrix);}
  hub.add(treadSet);
 }
 hub.userData.wheel=true;return hub;
}
export function sedan(color,detail=false){
 const g=new T.Group(), paint=new T.MeshPhysicalMaterial({color,roughness:.295,metalness:.49,clearcoat:1,clearcoatRoughness:.12});
 part(g,body,paint,0,0,0);part(g,canopy,windowMat,0,0,0);part(g,roofGeo,paint,0,0,0);
 rounded(g,under,0,.505,-2.248,1.48,.168,.162);
 rounded(g,chrome,0,.52,-2.284,.97,.045,.054);
 rounded(g,under,0,.46,2.223,1.56,.16,.145);
 rounded(g,chrome,0,.665,2.337,.35,.117,.022);
 const wheels=[];
 for(const side of [-1,1]){
  const x=side*.95;for(const z of [-1.44,1.43])wheels.push(attachWheel(g,x,z,detail));
  const head=rounded(g,headlamp,side*.667,.761,-2.199,.438,.119,.243);head.rotation.y=side*.2;
  rounded(g,taillamp,side*.663,.747,2.218,.469,.126,.164);
  rounded(g,windowMat,side*.937,1.075,-.779,.232,.106,.225);
  rounded(g,paint,side*1.006,1.078,-.783,.172,.081,.208);
  for(const z of [-.23,.73])rounded(g,chrome,side*.959,.929,z,.036,.023,.135);
  const pillar=rounded(g,paint,side*.754,1.222,.255,.031,.469,.058);pillar.rotation.x=.19;
  rounded(g,under,side*.953,.493,0,.041,.161,1.39);
 }
 g.userData.wheels=wheels;
 return g;
}

const hairA=tone(0x251b16,.88),hairB=tone(0x4c3629,.87), eyeMat=tone(0x282324,.67);
const sole=tone(0x2c2d2a,.88);
const shirts=[0x535e6a,0xa59282,0x775c49,0x53695c,0x525b5f,0x795d68,0x9b845c];
const jeans=[0x414d57,0x47464b,0x675a48,0x414443];
const shoes=[0x2b2c2b,0x8a7c67,0x3d3f44,0x534036];
const skinColors=[0xbf9679,0x946349,0xaa7358,0xd0a68d,0xe0b793];
const jacketGeo=new T.LatheGeometry([[.10,0],[.159,.065],[.19,.20],[.186,.35],[.167,.43],[.083,.48],[.064,.50]].map(([x,y])=>new T.Vector2(x,y)),24);
function pivot(parent,x,y,z){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
export function person(i){
 const g=new T.Group(), skin=tone(skinColors[i%skinColors.length],.53), shirt=tone(shirts[i%shirts.length],.92), jeansMat=tone(jeans[i%jeans.length],.92), shoe=tone(shoes[i%shoes.length],.74);
 const hip=pivot(g,0,.925,0), upper=pivot(hip,0,.063,0);
 part(upper,jacketGeo,shirt,0,0,0,1.04,1,.69);
 rounded(upper,shirt,0,.371,0,.471,.153,.218);
 rounded(upper,jeansMat,0,.006,0,.317,.141,.194);
 const head=pivot(upper,0,.502,-.026);
 part(head,cylinder,skin,0,.009,0,.061,.146,.058);
 rounded(head,skin,0,.143,0,.175,.226,.169);
 rounded(head,i%3===0?hairB:hairA,0,.211,.023,.181,.122,.171);
 rounded(head,skin,0,.122,-.086,.039,.054,.042);
 for(const s of [-1,1]){
  rounded(head,skin,s*.083,.134,.001,.026,.058,.038);
  rounded(head,eyeMat,s*.037,.148,-.076,.023,.009,.012);
 }
 // Zippers, collars and a small bag break up the repeated silhouette.
 if(i%2===0){rounded(upper,under,0,.22,-.119,.012,.38,.013);rounded(upper,chrome,0,.355,-.128,.019,.023,.01);}
 if(i%4===0){rounded(upper,fabric,0,.22,.141,.286,.353,.16);for(const s of [-1,1])rounded(upper,fabric,s*.104,.26,-.105,.039,.302,.046);}
 const joints=[];
 for(const side of [-1,1]){
  const thigh=pivot(hip,side*.091,0,0);
  rounded(thigh,jeansMat,0,-.188,0,.161,.51,.172);
  const shin=pivot(thigh,0,-.43,0);
  rounded(shin,jeansMat,0,-.176,0,.124,.45,.126);
  const foot=pivot(shin,0,-.413,-.048);
  rounded(foot,sole,0,-.022,-.046,.125,.045,.253);
  rounded(foot,shoe,0,.013,-.051,.118,.079,.232);
  const arm=pivot(upper,side*.207,.377,0);arm.rotation.z=side*.115;
  rounded(arm,shirt,0,-.122,0,.112,.288,.119);
  const wrist=pivot(arm,0,-.252,0);
  rounded(wrist,shirt,0,-.119,0,.093,.264,.099);
  rounded(wrist,skin,0,-.273,0,.067,.127,.059);
  joints.push({thigh,shin,arm,wrist,foot,side});
 }
 g.userData.clothing=shirt;
 const stride=(phase,distance)=>{
  const f=distance<34?1:.43;
  hip.position.y=.925+Math.abs(Math.sin(phase))*.038*f;
  hip.rotation.y=Math.sin(phase)*.073*f;upper.rotation.y=-Math.sin(phase)*.093*f;
  head.rotation.y=Math.sin(phase*.36+i)*.11*f;
  for(const j of joints){const u=phase+(j.side===1?Math.PI:0),wave=Math.sin(u);j.thigh.rotation.x=wave*.43*f;j.shin.rotation.x=Math.max(0,-wave)*.76*f;j.foot.rotation.x=-j.shin.rotation.x*.38;j.arm.rotation.x=-wave*.31*f;j.wrist.rotation.x=-.16-Math.max(0,wave)*.24*f;}
 };
 return {g,stride};
}
