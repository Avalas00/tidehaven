import * as T from './three.module.min.js';
import {shoreGLSL} from './km-shore.js';
import {bayUniforms,waves} from './km-bay.js';
// Baked, right-handed upper hemispheres. Positive azimuth faces +Z from +X.
// Unlike a camera-locked backdrop, the two relief layers shift at different
// rates from the shore, a moving carriage and the reflected camera.
export const skyGLSL=`
uniform float hasBay;
uniform sampler2D bay_day,bay_dusk,bay_island,bay_ridge,bay_wash;
uniform vec4 islandRect,ridgeRect;
float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+1.),f.x),f.y);}
float sqr(float f){return f*f;}
float bell(float f){return exp(-f*f);}
vec3 sunDir(float dusk){return normalize(mix(vec3(.552,.741,-.384),vec3(.9937,.0391,-.1047),dusk));}
vec3 relief(vec3 color,vec3 ray,vec3 origin,vec4 card,sampler2D im,float dusk,float fog){
 float t=(card.x-origin.x)/max(.01,ray.x);
 vec2 uv=(origin.zy+ray.zy*t-vec2(card.y,-.69))/card.zw+vec2(.5,0.);
 if(uv.x<.0||uv.x>1.||uv.y<-.015||uv.y>1.)return color;
 vec4 ink=texture2D(im,uv);
 vec3 air=mix(vec3(.70,.815,.91),vec3(.985,.61,.42),dusk);
 vec3 body=ink.rgb*mix(vec3(1.),vec3(.69,.545,.573),dusk);
 body=mix(body,air,fog+.081*(1.-uv.y));
 return mix(color,body,ink.a);
}
vec3 skies(vec3 ray,float dusk,vec3 origin){
 float y=clamp(ray.y,0.,1.);
 float alignSun=max(0.,dot(ray,sunDir(dusk)));
 if(hasBay<.5){
  vec3 hi=mix(vec3(.11,.33,.62),vec3(.06,.14,.34),dusk);
  vec3 lo=mix(vec3(.70,.82,.88),vec3(1.,.52,.32),dusk);
  return mix(lo,hi,pow(y,.54))+vec3(.61,.49,.28)*pow(alignSun,31.);
 }
 vec2 uv=vec2(.5+atan(ray.z,ray.x)*.159154943,asin(y)*.63661977);
 // Mask distant terrain ONLY after sampling the actual sky, so water sees it too.
 vec3 displayRGB=mix(texture2D(bay_day,uv).rgb,texture2D(bay_dusk,uv).rgb,dusk);
 float a=pow(alignSun,690.)*.18+smoothstep(.999966,.999986,alignSun)*.85;
 displayRGB+=a*vec3(1.,.72,.39)*(.18+.82*dusk);
 if(ray.x>.08&&ray.y<.31){
  displayRGB=relief(displayRGB,ray,origin,ridgeRect,bay_ridge,dusk,.065);
  displayRGB=relief(displayRGB,ray,origin,islandRect,bay_island,dusk,.13);
 }
 return pow(max(displayRGB,vec3(.0)),vec3(2.2));
}`;
export function makeSky(scene,atlas){
 const sm=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{dusk:{value:0},...bayUniforms(atlas)},vertexShader:`
 varying vec3 d;
 void main(){
  d=position;
  vec4 h=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
  gl_Position=h.xyww;
 }`,fragmentShader:`
 varying vec3 d;uniform float dusk;${skyGLSL}
 void main(){gl_FragColor=vec4(skies(normalize(d),dusk,cameraPosition),1.);
 #include <colorspace_fragment>
 }`});
 const sk=new T.Mesh(new T.SphereGeometry(2,32,16),sm);sk.frustumCulled=false;
 sk.renderOrder=-100;scene.add(sk);
 return sm.uniforms.dusk;
}
const swellCode=waves.map(([a,x,z,t])=>'('+a+'*sin(dot(p,vec2('+x+','+z+'))+t*'+t+'))').join('+');
const slopeCode=waves.map(([a,x,z,t])=>'('+a+'*vec2('+x+','+z+')*cos(dot(p,vec2('+x+','+z+'))+t*'+t+'))').join('+');
const ripple=`
 ${shoreGLSL}
 float wave(vec2 p,float t){return ${swellCode};}
`;
export function waterSurface(scene,{pond=false,x=0,z=0,rx=0,rz=0,atlas}={}){
 const g=pond?new T.PlaneGeometry(rx*2,rz*2,10,10):new T.PlaneGeometry(58,236,125,198);
 g.rotateX(-Math.PI/2);g.translate(pond?x:62,pond?.154:-.69,pond?z:0);
 const distant=pond?null:new T.PlaneGeometry(812,1220,86,135);
 if(distant){distant.rotateX(-Math.PI/2);distant.translate(497,-.69,0);}
 const u={tm:{value:0},dusk:{value:0},isPond:{value:pond?1:0},ellipse:{value:new T.Vector4(x,z,rx||1,rz||1)},
 reflectMap:{value:null},reflectMatrix:{value:new T.Matrix4()},reflectOn:{value:0},boat0:{value:new T.Vector4()},boat1:{value:new T.Vector4()},...bayUniforms(atlas)};
 const m=new T.ShaderMaterial({uniforms:u,toneMapped:false,vertexShader:`
 varying vec3 wp;uniform float tm,isPond;${ripple}
 void main(){
  wp=position;
  float edge=wp.x-shore(wp.z),splash=runup(wp.z,tm),a=edge+splash;
  // Only the dense near field displaces: the coarse extensions join at zero.
  float fade=(1.-smoothstep(84.,91.,wp.x))*(1.-smoothstep(99.,118.,abs(wp.z)));
  float wind=mix(smoothstep(.0,7.,a)*fade,.028,isPond);
  wp.y+=wave(wp.xz,tm)*wind;
  if(isPond<.5)wp.y+=.012+splash*.036*(1.-smoothstep(0.,6.,abs(a)))+.044*exp(-((a-.50)/.58)*((a-.50)/.58));
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,fragmentShader:`
 varying vec3 wp;uniform float tm,dusk,isPond,reflectOn;uniform vec4 ellipse,boat0,boat1;
 uniform sampler2D reflectMap;uniform mat4 reflectMatrix;
 ${skyGLSL}${ripple}
 vec2 slopes(vec2 p,float t){return ${slopeCode};}
 // The wake widens behind a live hull, even while the camera is stationary.
 float wake(vec4 hull,float noise){
  vec2 delta=(wp.xz-hull.xy)/max(.01,hull.w);
  vec2 p=mat2(cos(hull.z),sin(hull.z),-sin(hull.z),cos(hull.z))*delta;
  float line=abs(p.y)-.66*smoothstep(-2.2,-.4,p.x)-.24*max(0.,p.x-1.65);
  return bell((line+.15*noise)/.195)*smoothstep(-2.25,-.7,p.x)*(1.-smoothstep(2.8,8.8,p.x));
 }
 void main(){
  bool pond=isPond>.5;
  float dep=wp.x-shore(wp.z),radius=length((wp.xz-ellipse.xy)/ellipse.zw);
  float rush=runup(wp.z,tm),distanceToEye=length(cameraPosition-wp);
  vec2 p=wp.xz;
  vec3 field=texture2D(bay_wash,p*vec2(.155,.216)+tm*vec2(.103,-.008)).rgb;
  vec3 nearField=texture2D(bay_wash,p.yx*vec2(.49,.43)+field.gb*.073+vec2(.011,.164)*tm).rgb;
  if(hasBay<.5){field=vec3(noise2(p*.95+vec2(tm*.52,0.)));nearField=vec3(noise2(p*2.2));}
  float wash=dep+rush+(field.g-.5)*.58;
  if((pond&&radius>1.)||(!pond&&wash<0.))discard;
  float depth=clamp(dep/38.,0.,1.);
  float amplitude=pond?.102:(.21+.79*smoothstep(.32,10.,wash))*(1.-.74*smoothstep(41.,310.,distanceToEye));
  vec2 slope=slopes(p,tm)*amplitude;
  vec2 wind=(field.gb-.5)*.297+(nearField.rg-.5)*.29;
  slope+=wind*(pond?.18:1.)*(1.-smoothstep(39.,205.,distanceToEye));
  if(!pond)slope.x+=.098*(.44-wash)*bell((wash-.49)/.57);
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 v=normalize(cameraPosition-wp);
  vec3 r=reflect(-v,n);
  float fr=.024+.976*pow(1.-clamp(dot(v,n),0.,1.),5.);
  // Very oblique facets retain a sky reflection instead of sampling under the horizon.
  r.y=max(.0001,abs(r.y));r=normalize(r);
  vec3 rf=skies(r,dusk,wp);
  if(pond&&reflectOn>.01){
   vec4 proj=reflectMatrix*vec4(p*vec2(1.,-1.),0.,1.);
   vec2 uv=proj.xy/max(.001,proj.w)+n.xz*.031;
   float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
   rf=mix(rf,texture2D(reflectMap,clamp(uv,.002,.998)).rgb,reflectOn*.82*smoothstep(.001,.038,edge));
  }
  vec3 sun=sunDir(dusk);float glitter=max(0.,dot(r,sun));
  float glint=pow(glitter,690.)*.43+pow(glitter,5200.)*2.45;
  vec3 layer=pond?mix(vec3(.065,.17,.125),vec3(.023,.086,.057),1.-radius)
    :mix(vec3(.045,.288,.267),vec3(.008,.079,.132),smoothstep(.0,.91,depth));
  layer*=.78+.42*field.g+.26*field.b;
  layer*=mix(vec3(1.),vec3(.64,.47,.55),dusk);
  vec3 color=mix(layer,rf,pond?.32+.53*fr:.061+.469*fr);
  if(!pond){
   // #545: three decaying foamy lips and a translucent band over the sand bed.
   float h=max(0.,wash*.103+.038*bell((wash-.50)/.58));
   vec3 bed=mix(vec3(.245,.195,.132),vec3(.246,.162,.113),dusk);
   bed*=.81+nearField.r*.43;
   color=mix(color,bed,exp(-7.91*h)*(.84-.54*fr));
   float salt=(field.r-.5)*1.9+.18*(nearField.g-.5)+.45*(nearField.r-.5);
   float da=wash+.33*salt;
   float lace=bell((da-.18)*3.32)+.54*bell((da-.94)*2.47)+.284*bell((da-1.76)*1.68);
   float froth=smoothstep(.57,.91,lace+.64*salt+.32*(field.g-.5))*(1.-smoothstep(2.1,3.9,wash));
   float edge=smoothstep(.009,.073,wash)*(1.-smoothstep(.071,.18,wash));
   float breaker=sin(dep*1.23+field.g*2.08+tm*2.02+sin(.29*p.y+tm*.49)*.37);
   float crest=smoothstep(.78,1.13,breaker+.42*salt)*smoothstep(1.1,2.6,wash)*(1.-smoothstep(4.,14.,wash));
   float wakeFoam=max(wake(boat0,salt),wake(boat1,salt))*(.69+.34*salt);
   float foam=clamp(froth+.53*edge+crest*.86+wakeFoam,0.,.95);
   vec3 frothColor=mix(vec3(.81,.924,.928),vec3(.86,.632,.481),dusk)*(.88+.37*salt);
   color=mix(color,frothColor,foam);
   float haze=(1.-exp(-distanceToEye*.0035))*.48;
   color=mix(color,mix(vec3(.312,.50,.64),vec3(.59,.29,.209),dusk),haze);
   float trail=pow(max(0.,dot(normalize(-v.xz),normalize(sun.xz))),167.);
   glint+=trail*dusk*(.13+1.26*pow(clamp(.5+salt+.44*slope.x,0.,1.),4.9))*smoothstep(.15,5.,wash);
  }
  color+=mix(vec3(1.,.92,.8),vec3(1.,.60,.27),dusk)*glint*(pond?.23:.84);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(g,m);if(!pond)mesh.frustumCulled=false;scene.add(mesh);
 if(distant){
  mesh.add(new T.Mesh(distant,m));
  for(const zz of [-364,364]){const side=new T.PlaneGeometry(58,492,24,74);side.rotateX(-Math.PI/2);side.translate(62,-.69,zz);mesh.add(new T.Mesh(side,m));}
 }
 return {mesh,u};
}
