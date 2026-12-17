import {terrainRaster} from './km-raster.js';
import {harborTerrain} from './harbor-raster.js';
// Canvas 2D renderer for browsers without WebGL 2. Same map, collision, controls and traffic.
export function compatibility(T){
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{alpha:false});
 const up=new T.Vector3(0,1,0), eye=new T.Vector3(), forward=new T.Vector3(), right=new T.Vector3(), vertical=new T.Vector3();
 let ratio=1,W=0,H=0,F=0,night=0,horizon=0;
 const rgb=new T.Color(), raster=terrainRaster(), harbor=harborTerrain();
 const paveTint='#96938a',beachTint='#918573',shoreRail='#6f7978';
 const wet=document.createElement('canvas'),film=wet.getContext('2d',{willReadFrequently:true});
 const api={domElement:canvas,shadowMap:{},capabilities:{getMaxAnisotropy:()=>1},setClearColor(){},
 setPixelRatio(v){ratio=Math.min(v,1.27);},setSize(w,h){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);},
 draw(camera,options){
  W=canvas.width;H=canvas.height;F=H*.5/Math.tan(camera.fov*Math.PI/360);night=options.night;
  eye.copy(camera.position);camera.getWorldDirection(forward);right.crossVectors(forward,up).normalize();vertical.crossVectors(right,forward).normalize();
  horizon=H*.5+F*forward.y/Math.max(.1,Math.hypot(forward.x,forward.z));
  const sky=g.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,night>.5?'#132437':'#7a9aac');sky.addColorStop(.57,night>.5?'#48516b':'#e8bda0');sky.addColorStop(1,night>.5?'#65717b':'#ddad99');g.fillStyle=sky;g.fillRect(0,0,W,H);
  const h=Math.max(0,Math.min(H,horizon)),street=g.createLinearGradient(0,h,0,Math.max(h+.01,H));
  street.addColorStop(0,night>.5?'#505865':'#9d9e95');street.addColorStop(1,night>.5?'#1d2530':'#535b5e');g.fillStyle=street;g.fillRect(0,h,W,H-h);
  if(options.legacyTerrain)harbor(g,W,H,F,eye,forward,right,vertical,options);
  const reflection=options.kmRaster&&options.bay?.ready&&eye.x<26&&
   Math.min(Math.abs(eye.z),Math.abs(eye.x-15),Math.abs(eye.z-19),Math.abs(eye.x+29.2))<12;
  const lower=[];
  const mirrored=p=>view([p[0],.072-p[1],p[2]]);
  if(reflection){
   const w=Math.min(390,Math.round(W*.38)),h=Math.ceil(H/W*w);
   if(wet.width!==w||wet.height!==h){wet.width=w;wet.height=h;}
   film.setTransform(w/W,0,0,h/H,0,0);film.clearRect(0,0,W,H);
  }
  const ground=[], faces=[];
  const poly=(queue,pts,mat,light=1,texture=null,opacity=1)=>{const p=pts.map(view),range=p.map(v=>v[2]);if(Math.max(...range)<.2||Math.min(...range)>192)return;
   const dst=range.reduce((a,b)=>a+b)/range.length;
   const q=clip(p).map(project);if(q.length<3||!visible(q))return;
   if(reflection&&queue===faces&&dst>.32&&dst<52){
    const m=clip(pts.map(mirrored)).map(project);
    if(m.length>2&&visible(m))lower.push({m,dst,mat,light});
   }
   let mapped=texture&&range.every(v=>v>.25)?p.map(project):null;
   if(mapped?.length===3){const x0=Math.min(...mapped.map(v=>v[0])),x1=Math.max(...mapped.map(v=>v[0])),y0=Math.min(...mapped.map(v=>v[1])),y1=Math.max(...mapped.map(v=>v[1]));mapped=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];}
   queue.push({q,dst,mat,light,texture:mapped,opacity});
  };
  const coast=options.shore,time=options.time??0;
  if(!options.kmRaster&&coast&&eye.x>(options.coastNear??63)){
   const lo=Math.max(-210,eye.z-146),hi=Math.min(150,eye.z+146);const walk=options.coastWalkStart??131;
   for(let z=lo;z<hi;z+=4){
    const next=z+4,e0=coast(z),e1=coast(next),xDist=Math.max(0,e0-eye.x);
    const d=Math.sin(z*.092+time*.7);
    poly(ground,[[e0,-.03,z],[365,-.03,z],[365,-.03,next],[e1,-.03,next]],night>.5?'#45636d':'#4c8186',.69+d*.025);
    poly(ground,[[e0,.015,z],[e0+6,.015,z],[e1+6,.015,next],[e1,.015,next]],night>.5?'#567473':'#588e89',.89+d*.035);
    if(options.sandy&&z>=-90&&z<=90){
 poly(ground,[[walk,.018,z],[e0,.018,z],[e1,.018,next],[walk,.018,next]],'#c9b495',.99);
    }else if(z>=-164&&z<=82){
     poly(ground,[[131,.225,z],[e0-2,.225,z],[e1-2,.225,next],[131,.225,next]],paveTint,1);
     poly(ground,[[e0-2,.16,z],[e0-.29,.16,z],[e1-.29,.16,next],[e1-2,.16,next]],beachTint,.99);
    }
    if(xDist<65){
     // Small moving ribbons between the breakers and open water.
     for(let k=0;k<8;k++){
      const fx=3.9+k*4.7+.52*Math.sin(time*1.1+z*.063+k);
      const w1=.06+(k+1)*.016,len=1.3+(k%3)*.53,zz=z+.37*Math.sin(z*.715+k+time);
      const bright=.11+.14*Math.pow(.5+.5*Math.sin(time*1.9+z*.3+k*3.7),3);
      poly(ground,[[e0+fx,.012,zz],[e0+fx+w1,.012,zz],[coast(zz+len)+fx+w1,.012,zz+len],[coast(zz+len)+fx,.012,zz+len]],'#afc8c1',.86,null,bright);
     }
     for(let k=0;k<3;k++){
      const waterX=k*2.2+Math.sin(time*1.92+z*.19+k*.4)*.43+1.23,waterX2=k*2.2+Math.sin(time*1.92+next*.19+k*.4)*.43+1.23,waveW=.12+.07*Math.sin(z+time);
      if(Math.sin(z*.34+k*4+time*.8)>-.18)poly(ground,[[e0+waterX,.025,z],[e0+waterX+waveW,.025,z],[e1+waterX2+waveW,.025,next],[e1+waterX2,.025,next]],'#b8c9bb',.87-k*.14,null,.74-k*.19);
     }
    }
   }
  }
  // Perspective-mapped asphalt from the same surface pack along the active street.
  const roadTex=options.surfaces?.asphalt?.colorImage;
  if(!options.kmRaster&&!options.legacyTerrain&&roadTex&&(coast===undefined||eye.x<130)){
    const cell=4.15,dx=Math.floor(eye.x/cell)*cell,dz=Math.floor(eye.z/cell)*cell;
    const road={color:new T.Color(0x586366),map:{image:roadTex}};
    for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++){
     const x=dx+i*cell,z=dz+j*cell;
     if(x>=(options.coastWalkStart??130)||Math.abs((x+cell*.5-eye.x)*right.x+(z+cell*.5-eye.z)*right.z)>25)continue;
     if((x-eye.x)*forward.x+(z-eye.z)*forward.z<-5)continue;
     if(options.roadTest?!options.roadTest(x+cell/2,z+cell/2):(![-92,-46,0,46,92,126].some(k=>Math.abs(k-x)<6.3)&&![-157,-111,-65,-19,27,73].some(k=>Math.abs(k-z)<6.3)))continue;
     poly(ground,[[x,.008,z],[x+cell,.008,z],[x+cell,.008,z+cell],[x,.008,z+cell]],road,.67,roadTex,.62);
    }
  }
  for(const a of options.objects){
   const {x,y,z,w,h,d,ry,geo,mat}=a;if(geo==='plane'&&h<.55)continue;if(Math.hypot(x-eye.x,z-eye.z)>(options.kmRaster?178:135))continue;
   if(geo==='polygon'){poly(a.points.every(p=>p[1]<.23)?ground:faces,a.points,mat,.94,mat.userData?.masonry?mat.map?.image:null);continue;}
   if(geo==='sprite'){
    const heading=Math.atan2(eye.x-x,eye.z-z)-(ry??0);
    const count=a.angles?.length??8,index=((Math.round(heading*count/(Math.PI*2))%count)+count)%count;
    const picture=a.angles?.[index]??mat.map?.image;
    const p=view([x,y,z]);if(p[2]>.48){
     let [u,v]=project(p),ih=F*h/p[2],iw=F*w/p[2];
     if(a.baseY!==undefined){
       const pa=view([x,a.baseY,z]),pb=view([x,a.baseY+h,z]);
       if(pa[2]>.25&&pb[2]>.25){const [u0,v0]=project(pa),[u1,v1]=project(pb);ih=v0-v1;iw=ih*w/h;v=(v1+v0)/2;u=(u0+u1)/2;}
     }
     if(options.kmRaster||options.legacyTerrain){
      // Ground-contact shadows also support the compatibility mesh cutouts.
      const foot=view([x,a.angles?-.018:Math.max(.032,a.baseY??(y-h/2)),z]);
      if(foot[2]>.4){
       const [cx,cy]=project(foot),sx=a.architecture?F*a.footprint*.58/foot[2]:iw*(a.angles?.39:.59);
       if(sx>.9)ground.push({u:cx,v:cy,rx:sx,ry:Math.max(1.4,sx*(a.angles?.188:.205)),dst:foot[2],shadeOnly:true});
      }
      if(reflection&&p[2]<52){
       const b=mirrored([x,y,z]);
       if(b[2]>.33){const [X,Y]=project(b);lower.push({sprite:picture,x:X,y:Y,w:iw,h:ih,dst:p[2]});}
      }
     }
     if(u+iw>0&&u-iw<W&&v+ih>0&&v-ih<H)faces.push({sprite:picture,u,v,iw,ih,dst:p[2],grounded:a.grounded,architecture:a.architecture});}continue;
   }
   if(geo==='plane'){
    const dx=Math.cos(ry)*w/2,dz=-Math.sin(ry)*w/2;
    if((eye.x-x)*Math.sin(ry)+(eye.z-z)*Math.cos(ry)<0)continue;
    poly(faces,[[x-dx,y+h/2,z-dz],[x+dx,y+h/2,z+dz],[x+dx,y-h/2,z+dz],[x-dx,y-h/2,z-dz]],mat,.9,mat.map?.image);continue;
   }
   if(geo==='sphere'){
    const p=view([x,y,z]);if(p[2]>.4){const [u,v]=project(p),rx=F*w/p[2],ry=F*h/p[2];if(rx>1&&u+rx>0&&u-rx<W&&v+ry>0&&v-ry<H)faces.push({u,v,rx,ry,dst:p[2],mat,stone:a.stone,phi:x*158.1+z*73.9});}continue;
   }
   if(w<.13&&d<.13&&Math.hypot(x-eye.x,z-eye.z)>63)continue;
   geometry(a,mat);
  }
  for(const c of options.cars){const x=c.position.x,z=c.position.z,ry=c.rotation.y;
   if(Math.hypot(x-eye.x,z-eye.z)>120)continue;
   if(options.carAngles?.every(Boolean)&&options.carAngles.length===8){
    const po=view([x,.76,z]),foot=view([x,.034,z]),heading=Math.atan2(eye.x-x,eye.z-z)-ry;
    const index=((Math.round(heading*4/Math.PI)%8)+8)%8,picture=options.carAngles[index];
    if(po[2]>.65&&foot[2]>.4){
     const [u,v]=project(po),[fx,fy]=project(foot),wide=F*5.13/po[2],high=F*2.21/po[2];
     if(u+wide>0&&u-wide<W){
      ground.push({shadeOnly:true,u:fx,v:fy,rx:wide*.39,ry:wide*.075,dst:po[2]});
      faces.push({sprite:picture,u,v,iw:wide,ih:high,dst:po[2]});
     }
    }
    continue;
   }
   const color=c.children[0]?.material??'#47616b'; geometry({x,y:.59,z,w:1.85,h:.78,d:4.42,ry,geo:'box'},color);
   geometry({x,y:1.145,z,w:1.57,h:.38,d:1.77,ry,geo:'box'},'#425b68');
   for(const i of [-1,1])for(const j of [-1,1]){
    const u=x+Math.cos(ry)*i*.88+Math.sin(ry)*j*1.33,v=z-Math.sin(ry)*i*.88+Math.cos(ry)*j*1.33;
    geometry({x:u,y:.34,z:v,w:.28,h:.62,d:.62,ry,geo:'box'},'#222b2e');
   }
  }
  for(const p of options.peds){
   const {x,z}=p.g.position;if(Math.hypot(x-eye.x,z-eye.z)>110)continue;
   const v=view([x,1.05,z]);if(v[2]<.25)continue;const [a,b]=project(v),u=F/v[2];
   if(a<-u||a>W+u)continue;
   faces.push({dst:v[2],person:true,u:a,v:b,rx:u,mat:p.g.userData.clothing,ph:p.ph});
  }
  if(options.kmRaster){
   if(reflection){
    // Project the same moving proxies from the opposite side of the road plane.
    lower.sort((a,b)=>b.dst-a.dst);
    for(const a of lower){
     if(a.sprite?.width){
      film.save();film.translate(a.x,a.y);film.scale(1,-1);
      film.drawImage(a.sprite,-a.w/2,-a.h/2,a.w,a.h);film.restore();
     }else if(a.m){
      film.fillStyle=shade(a.mat,a.light,a.dst);film.beginPath();
      a.m.forEach(([x,y],i)=>i?film.lineTo(x,y):film.moveTo(x,y));film.closePath();film.fill();
     }
    }
    options.mirror=film.getImageData(0,0,wet.width,wet.height);
   }
   raster(g,W,H,F,eye,forward,right,vertical,options);
  }
  ground.sort((a,b)=>b.dst-a.dst||(a.opacity??1)-(b.opacity??1));ground.forEach(p=>paint(p));
  faces.sort((a,b)=>b.dst-a.dst);faces.forEach(p=>paint(p));
  function geometry(a,mat){
   const {x,y,z,w,h,d,ry,geo}=a,co=Math.cos(ry),si=Math.sin(ry),ww=geo==='cyl'?w*2:w,dd=geo==='cyl'?d*2:d;
   const corners=[[-ww/2,-dd/2],[ww/2,-dd/2],[ww/2,dd/2],[-ww/2,dd/2]];
   const bottom=corners.map(([u,v])=>[x+u*co+v*si,y-h/2,z-u*si+v*co]);const top=bottom.map(p=>[p[0],y+h/2,p[2]]);
   const isGround=h<.31&&y<.39;
   const mason=mat.userData?.masonry;
   const tx=mason&&Math.hypot(x-eye.x,z-eye.z)<26?mat.map?.image:null;
   if(eye.y>y+h/2)poly(isGround?ground:faces,top,mat,1.03,tx);
   else if((a.interior||a.h<.30&&y>2.8&&w>1.9&&d>5)&&eye.y<y-h/2)poly(faces,bottom,mat,.79,tx);

   if(a.skipSides)return;
   for(let ii=0;ii<4;ii++){const j=(ii+1)%4,A=bottom[ii],B=bottom[j];
    if((eye.x-A[0])*(B[2]-A[2])-(eye.z-A[2])*(B[0]-A[0])<=0)continue;
    if(Math.hypot(x-eye.x,z-eye.z)>70&&(w<.7||h<.8))continue;
    poly(isGround?ground:faces,[top[ii],top[j],B,A],mat,[.83,.71,.83,.94][ii],tx);
   }
  }
  function shade(m,l,d){
   if(typeof m==='string')rgb.set(m);else if(m.userData?.tint)rgb.set(m.userData.tint);else rgb.copy(m.color??rgb.set(0x828086));
   if(m.emissive&&m.emissiveIntensity>.2)rgb.lerp(m.emissive,night*.59);
   rgb.multiplyScalar(l*(1-.56*night));const fog=Math.max(0,Math.min(.8,(d-15)/175));
   rgb.r=rgb.r*(1-fog)+(.30-.19*night)*fog;rgb.g=rgb.g*(1-fog)+(.33-.20*night)*fog;rgb.b=rgb.b*(1-fog)+(.34-.17*night)*fog;
   return '#'+rgb.getHexString();
  }
  function paint(f){
   if(f.shadeOnly){
    g.save();g.translate(f.u,f.v);g.scale(f.rx,f.ry);
    const radial=g.createRadialGradient(0,0,0,0,0,1);
    radial.addColorStop(0,'#141821cf');radial.addColorStop(.64,'#181c2378');radial.addColorStop(1,'#0a161800');
    g.fillStyle=radial;g.fillRect(-1,-1,2,2);g.restore();return;
   }
   if(f.sprite){if(!f.sprite.width)return;g.save();g.filter=night>.2?'brightness('+(1-.41*night)+') sepia('+(night*.22)+')':'none';g.globalAlpha=1-Math.max(0,Math.min(.35,(f.dst-55)/230));g.drawImage(f.sprite,f.u-f.iw/2,f.v-f.ih/2,f.iw,f.ih);g.restore();return;}
   if(f.person){const {u,v,rx}=f;g.strokeStyle='#333c40';g.lineWidth=rx*.105;g.beginPath();g.moveTo(u,v+rx*.05);g.lineTo(u-rx*(.1+Math.sin(f.ph+performance.now()*.006)*.14),v+rx*.93);g.moveTo(u,v+rx*.06);g.lineTo(u+rx*(.1+Math.sin(f.ph+performance.now()*.006)*.14),v+rx*.93);g.stroke();g.fillStyle=shade(f.mat,.81,f.dst);g.fillRect(u-rx*.16,v-rx*.32,rx*.32,rx*.48);g.fillStyle='#ac8873';g.beginPath();g.ellipse(u,v-rx*.47,rx*.104,rx*.13,0,0,Math.PI*2);g.fill();return;}
   if(f.stone&&f.rx){
    const {u,v,rx,ry,phi}=f;
    const s=.52+.28*Math.cos(phi);
    const q=[[-.91,.26],[-.72,-.63],[-.12,-.98],[.50,-.71],[.98,-.18],[.91,.43],[.27,.67],[-.61,.51]].map(([a,b],i)=>[u+rx*a*(.92+.16*Math.sin(phi+i*3.44)),v+ry*b*(.87+.19*Math.cos(phi+i*.77))]);
    const light=g.createLinearGradient(u-rx*.36,v-ry,u+rx*.67,v+ry*.8);
    light.addColorStop(0,shade(f.mat,1.29+s*.3,f.dst));light.addColorStop(.42,shade(f.mat,.92+s*.14,f.dst));light.addColorStop(1,shade(f.mat,.50,f.dst));
    g.fillStyle=light;path(q);g.fill();return;
   }
   if(f.rx){const {u,v,rx,ry}=f;
   if(options.kmRaster&&rx>4&&ry>2){const gg=g.createRadialGradient(u-rx*.34,v-ry*.44,0,u,v,Math.max(rx,ry));gg.addColorStop(0,shade(f.mat,1.36,f.dst));gg.addColorStop(.59,shade(f.mat,.84,f.dst));gg.addColorStop(1,shade(f.mat,.49,f.dst));g.fillStyle=gg;}else g.fillStyle=shade(f.mat,.76,f.dst);g.beginPath();g.ellipse(u,v,rx,ry,0,0,Math.PI*2);g.fill();return;}
   const q=f.q;g.fillStyle=shade(f.mat,f.light,f.dst);g.globalAlpha=f.opacity??1;path(q);g.fill();g.globalAlpha=1;
   if(f.texture&&f.mat.map?.image?.width){
    const [A,B,C,D]=f.texture,tex=f.mat.map.image,span=Math.hypot(B[0]-A[0],B[1]-A[1]);if(span<3)return;
    const steps=f.mat.userData?.masonry?Math.max(1,Math.min(2,Math.round(span/54))):Math.max(1,Math.min(8,Math.round(span/27)));
    g.save();path(q);g.clip();g.globalAlpha=(f.opacity??1)*(1-night*.42)*(f.mat.userData?.masonry?.65:1);
    // Perspective approximation: subdivide textured facades along their width.
    for(let i=0;i<steps;i++){const s=i/steps,e=(i+1)/steps,AX=A[0]+(B[0]-A[0])*s,AY=A[1]+(B[1]-A[1])*s,BX=A[0]+(B[0]-A[0])*e,BY=A[1]+(B[1]-A[1])*e,DX=D[0]+(C[0]-D[0])*s,DY=D[1]+(C[1]-D[1])*s;
     if(Math.abs((BX-AX)*(DY-AY)-(BY-AY)*(DX-AX))<.03)continue;
     g.setTransform(BX-AX,BY-AY,DX-AX,DY-AY,AX,AY);g.drawImage(tex,tex.width*s,0,tex.width/steps,tex.height,0,0,1.03,1);
    }
    g.restore();
   }
  }
  function path(q){g.beginPath();g.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length;i++)g.lineTo(q[i][0],q[i][1]);g.closePath();}
 },
 };
 function view([x,y,z]){x-=eye.x;y-=eye.y;z-=eye.z;return [x*right.x+y*right.y+z*right.z,x*vertical.x+y*vertical.y+z*vertical.z,x*forward.x+y*forward.y+z*forward.z];}
 function clip(v){const o=[],near=.23;for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length];if(a[2]>=near)o.push(a);if((a[2]>=near)!==(b[2]>=near)){const t=(near-a[2])/(b[2]-a[2]);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near]);}}return o;}
 function project([x,y,z]){return [W*.5+x*F/z,H*.5-y*F/z];}
 function visible(q){return q.some(p=>p[0]>0)&&q.some(p=>p[0]<W)&&q.some(p=>p[1]>0)&&q.some(p=>p[1]<H);}
 return api;
}
