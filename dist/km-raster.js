import {horizons} from './km-bay.js';
import {runup} from './km-shore.js';
// CPU compatibility background: ray/project the same coastline and pond instead
// of replacing them with flat color cards. All foreground objects stay navigable.
export function terrainRaster(){
 const c=document.createElement('canvas'),g=c.getContext('2d');
 const cache=new WeakMap();
 function pixels(img){
  if(!img||!img.width)return null;
  if(cache.has(img))return cache.get(img);
  const u=document.createElement('canvas');u.width=u.height=192;
  const p=u.getContext('2d',{willReadFrequently:true});p.drawImage(img,0,0,192,192);const a=p.getImageData(0,0,192,192).data;cache.set(img,a);return a;
 }
 // Smaller copies of the C++-baked fields keep the CPU renderer below the
 // texture budget of a full WebGL path. Cache them across frames.
 let cached;
 function unpack(atlas){
  if(!atlas?.ready)return null;
  if(cached)return cached;
  const pull=(key,w,h)=>{
   const a=document.createElement('canvas');a.width=w;a.height=h;
   const b=a.getContext('2d',{willReadFrequently:true});
   b.imageSmoothingQuality='high';b.drawImage(atlas[key].image,0,0,w,h);
   return {w,h,p:b.getImageData(0,0,w,h).data};
  };
  return cached={
   day:pull('day',3072,768),dusk:pull('dusk',3072,768),
   island:pull('island',1280,400),ridge:pull('ridge',1536,224),
   wash:pull('wash',512,512),road:pull('asphalt',512,512)
  };
 }
 function field(x,z){return ((Math.floor(z*512)&511)*512+(Math.floor(x*512)&511))*4;}
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const tab=new Float32Array(4096);for(let i=0;i<tab.length;i++)tab[i]=Math.sin(i*2*Math.PI/4096);
 const sn=x=>tab[(x*651.8986|0)&4095],cs=x=>sn(x+1.570796);
 const sh=z=>45.1+2.3*sn(z*.065)+1.4*sn(z*.14);
 // Small static noise lattice: irregular wind and cloud masses without
 // repeated sine stripes or a noise texture fetch from the network.
 const noise=new Float32Array(4096);let seed=872423;
 for(let i=0;i<noise.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise[i]=seed/4294967296;}
 function n2(x,z){
  const a=Math.floor(x),b=Math.floor(z);let u=x-a,v=z-b;u*=u*(3-2*u);v*=v*(3-2*v);
  const j=(b&63)*64,k=((b+1)&63)*64,i=a&63,h=(a+1)&63;
  const f=noise[j+i]*(1-u)+noise[j+h]*u,g=noise[k+i]*(1-u)+noise[k+h]*u;
  return f*(1-v)+g*v;
 }
 function sample(a,x,z,scale){
  if(!a)return 125;const u=x*scale,v=z*scale;
  const i=((u-Math.floor(u))*192|0),j=((v-Math.floor(v))*192|0);
  return a[(j*192+i)*4+1];
 }
 return function fill(out,W,H,focal,eye,forward,right,up,o){
  const large=Math.min(o.clear?1024:778,Math.max(455,Math.round(W*(o.clear?.94:.67)))),tall=Math.max(230,Math.round(large*H/W));
  if(c.width!==large||c.height!==tall){c.width=large;c.height=tall;}
  const dat=g.createImageData(large,tall),p=dat.data,time=o.time??0,night=o.night??0;
  const texA=pixels(o.surfaces.asphalt.colorImage),texP=pixels(o.surfaces.paving.colorImage),texG=pixels(o.surfaces.grass.colorImage),texS=pixels(o.surfaces.beachdry?.colorImage??o.surfaces.concrete.colorImage),texWet=pixels(o.surfaces.beachwet?.colorImage);
  const pond=o.pond;
  const set=unpack(o.bay),mirror=o.mirror;
  const twilight=o.dusk??night;
  const seaColor=[74+twilight*19,130-twilight*45,152-twilight*68];
  // World-space view ray. Perspective drift of the two shore silhouettes
  // remains visible from inside the moving train.
  let skyR=0,skyG=0,skyB=0;
  function skyline(rx,dy,rz,ox,oy,oz){
   const u=.5+Math.atan2(rz,rx)*.159154943;
   const a=Math.max(0,Math.min(1,dy/Math.sqrt(rx*rx+rz*rz+dy*dy)));
   const v=1-Math.asin(a)*.63661977;
   const ix=(Math.min(767,v*768|0)*3072+Math.min(3071,u*3072|0))*4;
   const day=set.day.p,dusk=set.dusk.p;
   skyR=day[ix]+(dusk[ix]-day[ix])*twilight;
   skyG=day[ix+1]+(dusk[ix+1]-day[ix+1])*twilight;
   skyB=day[ix+2]+(dusk[ix+2]-day[ix+2])*twilight;
   // A narrow sun, not a bright white patch attached to the screen.
   if(a<.117&&twilight>.01){
    const glow=Math.max(0,1-Math.hypot((u-.4833)*6.283,a-.0391)*18);
    const s=twilight*(glow**4*80+(glow>.892?103:0));skyR+=s;skyG+=s*.79;skyB+=s*.54;
   }
   if(rx<.09||a>.31)return;
   function layer(card,tex,fog){
    const t=(card.x-ox)/rx;if(t<=0)return;
    const i=(oz+rz*t-card.z)/card.w+.5,j=1-(oy+dy*t+.69)/card.h;
    if(i<0||i>=1||j<0||j>=1.017)return;
    const k=((Math.min(tex.h-1,j*tex.h|0))*tex.w+(i*tex.w|0))*4;
    const opacity=tex.p[k+3]/255;if(opacity===0)return;
    const f=fog+.081*j,b=1-f;
    const r=tex.p[k]*(1-.31*twilight)*b+(179+72*twilight)*f;
    const g=tex.p[k+1]*(1-.455*twilight)*b+(208-52*twilight)*f;
    const bl=tex.p[k+2]*(1-.427*twilight)*b+(232-125*twilight)*f;
    skyR+=(r-skyR)*opacity;skyG+=(g-skyG)*opacity;skyB+=(bl-skyB)*opacity;
   }
   layer(horizons.ridge,set.ridge,.065);layer(horizons.island,set.island,.13);
  }
  const F=focal*large/W, ratio=H/W*large/tall;
  for(let j=0;j<tall;j++){
   let v=(tall*.5-j)*ratio/F;
   const dy=forward.y+up.y*v, dx=forward.x+up.x*v,dz=forward.z+up.z*v;
   for(let i=0;i<large;i++){
    const u=(i-large*.5)/F,rx=dx+right.x*u,rz=dz+right.z*u,k=(j*large+i)*4;
    let R,G,B;
    if(dy>-.002&&set){skyline(rx,dy,rz,eye.x,eye.y,eye.z);R=skyR;G=skyG;B=skyB;}
    else if(dy>-.002){
     const a=clamp(dy*1.4,0,1),sky1=Math.pow(a,.49),q=rx/(.21+Math.max(0,dy)),kz=rz/(.21+Math.max(0,dy));
     const body=.65*n2(q*2.2-7,kz*1.8+3)+.25*n2(q*7.4,kz*5.7)+.10*n2(q*19.1,kz*17.);
     const mask=clamp((body-.49)*3.9,0,.80)*clamp(a*13,0,1),sh=clamp((body-.57)*2.1,0,.23);
     const highlight=Math.max(0,1-Math.hypot(rx-.88,rz+.46,dy-.14));
     R=(221-111*sky1+night*(29-12*sky1))*(1-mask)+mask*(250-sh*104)+27*highlight**25;
     G=(231-68*sky1-night*(38-20*sky1))*(1-mask)+mask*(248-sh*94-night*22)+14*highlight**25;
     B=(235-30*sky1-night*20)*(1-mask)+mask*(244-sh*79-night*29);
    }else{
     let d=Math.min(490,-eye.y/dy),x=eye.x+rx*d,z=eye.z+rz*d,co=sh(z);
     const water=x>co-1.25||d>465;
     if(water||x>22) {const yy=water?-.682+.037*runup(z,time,sn):-.69*clamp((x-22)/(co-22),0,1);d=Math.min(490,(yy-eye.y)/dy);x=eye.x+rx*d;z=eye.z+rz*d;co=sh(z);}
     const dep=x-co,run=x>39&&x<52?runup(z,time,sn):0;
     const wash=dep+run+(Math.abs(dep)<1.9?.161*(n2(z*4.15-time*.31,x*2.1+time*.69)-.5)+.213*(n2(z*1.76+time*.19,x*1.61)-.5):0);
     if(wash>0||d>465){
      // #545: a moving thin layer above a fixed bed, three foam bands and
      // small capillary disturbances. The distant chop fades with footprint.
      const chop=n2(x*.41+time*.39,z*.58),texture=n2(x*1.69+time*.58,z*2.22);
      let f0=chop,f1=texture,mist=chop;
      if(set){
       const img=set.wash.p,k=field(x*.155+time*.103,z*.216-time*.008);
       f0=img[k]/255;f1=img[k+1]/255;
       mist=img[field(z*.49+time*.011,x*.43+time*.164)]/255;
      }
      const w0=sn(x*.743+z*.156+time*1.124),w1=sn(x*1.455-z*.651+time*1.881);
      const w2=sn(x*2.835+z*1.12+time*2.745);
      const crest=sn(dep*1.23+time*2.02+f1*2.08+sn(.29*z+.49*time)*.37);
      const salt=(f0-.5)*1.9+.43*(mist-.5),a=wash+.33*salt;
      let foam=0;
      if(wash<14){
       const bell=x=>Math.exp(-x*x);
       const lace=bell((a-.18)*3.32)+.54*bell((a-.94)*2.47)+.284*bell((a-1.76)*1.68);
       const lip=clamp((lace+.64*salt+.32*(f1-.5)-.55)*3.8,0,1);
       const tail=clamp((crest+.42*salt-.78)*3.9,0,1)*clamp((wash-1.1)/1.5,0,1)*clamp((14-wash)/10,0,1);
       foam=clamp(lip+.87*tail+.4*clamp((.12-wash)/.09,0,1),0,.95);
      }
      const deep=clamp(dep/38,0,1),hz=clamp(d*.0018,0,.76);
      const ripple=(w0*.20+w1*.16+w2*.15+(f0-.5)*1.78+(mist-.5)*1.1)*clamp(1-d*.006,0,1);
      const breeze=ripple*21;
      const reflect=clamp(1+dy*1.55+ripple*.061,0,1)**3;
      const glare=clamp(1-Math.abs(rz+.105*rx)*2.84,0,1);
      const glitter=(Math.max(0,texture+w0*.23+w1*.17-.64)**2*139+23*Math.max(0,ripple))*(.25+.75*twilight);
      R=(47-19*deep+33*reflect+breeze)*(1-hz)+seaColor[0]*hz;
      G=(137-50*deep+29*reflect+breeze-twilight*44)*(1-hz)+seaColor[1]*hz;
      B=(140-20*deep+28*reflect+breeze-twilight*58)*(1-hz)+seaColor[2]*hz;
      if(set&&reflect>.025){
       const off=Math.max(.001,Math.abs(-dy+.179*ripple));
       skyline(rx,off,rz+.035*(f1-.5),x,-.69,z);
       const f=(.31+twilight*.295)*reflect;
       R+=(skyR-R)*f;G+=(skyG-G)*f;B+=(skyB-B)*f;
      }
      const sunTrail=twilight*glare**3*clamp(.5+ripple*1.48,0,1)**4*clamp(1+d*(-.0015),0,1);
      R+=glitter+164*sunTrail+11*twilight;G+=glitter*.86+92*sunTrail;B+=glitter*.61+27*sunTrail;
      const thin=clamp(1-wash*.79,0,1)*.68;
      R+=(146-R)*thin;G+=(123-G)*thin;B+=(108-B)*thin;
      const lift=31*salt;
      R+=(231+lift-R)*foam;G+=(246-34*twilight+lift-G)*foam;B+=(246-64*twilight+lift-B)*foam;
     }else if(x>=22){
      const near=clamp(1-d*.019,0,1);
      const flex=n2(x*1.25,z*.94);
      const waveRun=sn(z*2.17+x*.23)*.12+sn(z*.7)*.37;
      const wet=clamp(1+(dep+waveRun)/6.35,0,1),sheen=clamp(1+wash*.54,0,1);
      const small=sample(texS,x*.78+.046*flex,z*.64+.18*x,.85)-142;
      const coarse=sample(texS,z*.36-x*.19,x*.57+z*.27,.72)-142;
      const grain=(n2(x*127.6,z*88.7)-.5)*23+(n2(x*281.7,z*340.6)-.5)*19;
      const veins=n2(z*7.1,dep*28+sn(z*4)+flex),rib=sn(dep*13.86+z*2.57+1.75*flex);
      const damp=sample(texWet,x+.2*z,z,.74)-125;
      const deep=sn(dep*2.42+sn(z*.79)*.78);
      const ripple=near*(grain+small*.35+coarse*.32+(veins-.5)*9+rib*3.5+damp*.27*wet);
      const grit=(flex-.5)*10+deep*6+ripple;
      R=178+grit+twilight*6-wet*38;G=164+grit-twilight*16-wet*28;B=141+grit-twilight*19-wet*23;
      if(sheen>.01){
       const rs=clamp(1-Math.abs(rz+.105*rx)*5-.18*rib,0,1);
       const trace=sheen*(.64+.26*veins+.067*deep);
       R+=trace*(21+36*twilight+29*rs);G+=trace*(31+14*twilight+23*rs);
       B+=trace*(42+3*twilight+17*rs);
      }
     }else{
      const pz=(z-pond.z)/pond.rz,pp=(x-pond.x)/pond.rx,inpond=pp*pp+pz*pz<1;
      const inpark=Math.abs(x-pond.x)<10.3&&Math.abs(z-pond.z+.96)<7.81;
      let ca,gr;
      if(inpond&&(x-pond.x-.44)**2+(z-pond.z+.43)**2>2.55){
       const n0=sn(x*7+z*5.4-time*1.7)*.58+sn(x*13.7-z*9.5+time*2.3)*.24,
       f=clamp((1-Math.abs(dy)*3)*.68,0,.61),corner=clamp((pp*pp+pz*pz)*.95,0,1);
       const a0=11*n0+4*sn(z*1.14-x*.6);
       R=43+49*f+15*corner+a0;G=100+37*f+14*corner+a0;B=81+48*f+a0;
      }else if(inpark){
       ca=sample(texG,x,z,.79);gr=sn(x*20.4+z*34.8)*3;
       R=92+ca*.30+gr;G=113+ca*.42+gr;B=67+ca*.26+gr;
      }else if(Math.abs(z)<3.72||Math.abs(x-15)<3.75||(Math.abs(x+29.2)<1.95&&z<-4.6)||Math.abs(z-19)<2.19){
       ca=sample(texA,x,z,.74);gr=(sn(x*37+z*29)*3.1+sn(x*67-z*49)*2.4)*clamp(1-d*.024,0,1);
       const tar=42+ca*.45+gr+sn(x*.73+z*.32)*3.4;
       R=tar;G=tar+2;B=tar+4;
       if(set){
        const uv=field(x*.125,z*.125),slab=set.road.p;
        const pool=slab[uv]/255,b=.97-.36*pool;
        R*=b;G*=b;B*=b;
        if(mirror&&pool>.009){
         const du=slab[uv+1]/255-.5,dv=slab[uv+2]/255-.5;
         const X=clamp((i/large+du*.046)*mirror.width|0,0,mirror.width-1);
         const Y=clamp((j/tall+dv*.083)*mirror.height|0,0,mirror.height-1);
         const sample=(Y*mirror.width+X)*4;
         const wet=clamp((.068+.932*clamp(1+dy,0,1)**5)*(.24+.72*pool+du*.27),0,.66);
         const strength=wet*mirror.data[sample+3]/255;
         R+=(mirror.data[sample]-R)*strength;G+=(mirror.data[sample+1]-G)*strength;B+=(mirror.data[sample+2]-B)*strength;
         const spec=(1-mirror.data[sample+3]/255)*wet;
         R+=spec*(75+70*twilight);G+=spec*98;B+=spec*(135-73*twilight);
        }
       }
      }else{
       ca=sample(texP,x,z,.45);gr=sn(x*16.5+z*5.2)*2;
       R=108+ca*.35+gr;G=106+ca*.35+gr;B=97+ca*.34+gr;
      }
      if(x>4.4&&x<7.6&&Math.abs(z)>3.35){const gg=sample(texP,x,z,2.4)*.43+sn(x*21+z*29)*6;R=64+gg;G=63+gg;B=57+gg;}
      const fog=Math.min(.57,d*.0046);
      R=R*(1-fog)+183*fog;G=G*(1-fog)+190*fog;B=B*(1-fog)+187*fog;
     }
    }
    if(!set&&rx>.2&&dy>-.008&&dy<.101){
      const a=rz/rx+.36,lo=Math.max(0,1-Math.abs(a)/.24),hi=Math.max(0,1-Math.abs(a+.055)/.105);
      const b=.039*lo**.55+.027*hi**1.11+.0038*sn(a*94)*lo;
      const w=lo>0?clamp((b-dy)*F*.86,0,1):0;
      if(w>.01){const light=clamp(dy/b,0,1);R=R*(1-w)+(91+17*light+night*18)*w;G=G*(1-w)+(128+14*light-night*14)*w;B=B*(1-w)+(133+9*light-night*10)*w;}
    }
    if(dy<-.002&&rx<.33&&twilight>.01){R*=1-.055*twilight;G*=1-.19*twilight;B*=1-.21*twilight;}
    p[k]=R;p[k+1]=G;p[k+2]=B;p[k+3]=255;
   }
  }
  g.putImageData(dat,0,0);out.drawImage(c,0,0,W,H);
 };
}
