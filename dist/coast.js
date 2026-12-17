import * as T from './three.module.min.js';
export const piers=[-114,-36,36];
export const shore=z=>145 + 4.9*Math.sin(z*.041) + 3.1*Math.sin(z*.087) + 1.9*Math.cos(z*.171);
export const shorelineGLSL=`float coast(float z){return 145. + 4.9*sin(z*.041) + 3.1*sin(z*.087) + 1.9*cos(z*.171);}`;
export const boardwalkEnd=z=>shore(z)-2.0;
export const pierEnd=z=>shore(z)+23.8;
export const pierAt=(z,r=0)=>piers.find(p=>Math.abs(z-p)<2.15-r);
export function coastLimit(z,r=0){const p=pierAt(z,r);return p===undefined?boardwalkEnd(z):pierEnd(p);}
export function sea(TRef,reflector){
 const plane=new T.PlaneGeometry(650,1000,142,174);plane.rotateX(-Math.PI/2);plane.translate(443,-.19,-47);
 const uni={time:{value:0},night:{value:0},reflectStrength:{value:1},viewReflect:{value:new T.Matrix4()},sceneReflection:{value:reflector.getRenderTarget().texture},focus:{value:new T.Vector3()}};
 const wave=`
 float wv(vec2 p,vec2 d,float k,float t,float a){float s=sin(dot(p,d)*k-t);return a*(s+.20*(s*s-.5));}
 float heightAt(vec2 p,float t){
  float farMix=smoothstep(0.,19.,max(0.,p.x-coast(p.y)));
  return mix(.30,1.,farMix)*(
    wv(p,vec2(.981,.194),.48,t*1.14,.133)
   +wv(p,vec2(.785,-.620),.86,t*1.65,.083)
   +wv(p,vec2(.266,.964),1.54,t*2.10,.043)
   +wv(p,vec2(-.437,.899),2.67,t*2.80,.021)
   +wv(p,vec2(.962,-.27),4.04,t*3.3,.011)
   +wv(p,vec2(.90,.44),6.10,t*4.13,.006));
 }
 `;
 const m=new T.ShaderMaterial({uniforms:uni,side:T.FrontSide,vertexShader:`
 uniform float time;varying vec3 pos;
 ${shorelineGLSL}${wave}
 void main(){pos=position;pos.y+=heightAt(position.xz,time);gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}
 `,fragmentShader:`
 uniform float time,night,reflectStrength;
 uniform sampler2D sceneReflection;uniform mat4 viewReflect;
 varying vec3 pos;
 ${shorelineGLSL}${wave}
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 void main(){
  float depth=pos.x-coast(pos.z);if(depth<-.38)discard;
  vec3 I=normalize(cameraPosition-pos);float dist=length(cameraPosition-pos);
  vec2 p=pos.xz;
  float eps=.072;float a=heightAt(p-vec2(eps,0.),time),b=heightAt(p+vec2(eps,0.),time),c=heightAt(p-vec2(0.,eps),time),d=heightAt(p+vec2(0.,eps),time);
  vec2 rip=vec2(sin(dot(p,vec2(15.2,4.7))-time*5.3)+sin(dot(p,vec2(9.1,-7.5))+time*4.2),sin(dot(p,vec2(-7.0,13.3))-time*6.0)+sin(dot(p,vec2(5.5,11.3))+time*4.1));
  vec3 N=normalize(vec3((a-b)/(2.*eps)+rip.x*.032*exp(-dist*.019),1.,(c-d)/(2.*eps)+rip.y*.026*exp(-dist*.021)));
  vec3 R=reflect(-I,N);float nv=max(.0,dot(N,I));
  float fres=.024+.976*pow(1.-nv,5.);
  vec3 dawnSky=mix(vec3(.74,.53,.40),vec3(.21,.39,.62),pow(clamp(R.y*.95+.10,0.,1.),.6));
  vec3 nightSky=mix(vec3(.105,.15,.25),vec3(.018,.033,.08),clamp(R.y,0.,1.));
  vec3 sky=mix(dawnSky,nightSky,night);
  vec4 proj=viewReflect*vec4(pos.x-10.,-pos.z-58.,0.,1.);
  vec2 uv=proj.xy/max(.001,proj.w)+N.xz*.022*exp(-dist*.012);
  float ok=step(.008,uv.x)*step(uv.x,.992)*step(.008,uv.y)*step(uv.y,.992)*step(.01,proj.w);
  vec3 local=texture2D(sceneReflection,clamp(uv,.006,.994)).rgb;
  vec3 reflected=mix(sky,local,.73*ok*reflectStrength*exp(-depth*.025));
  float greens=n(p*.12-time*.018)*.20+n(p*.66)*.10;
  vec3 shallows=mix(vec3(.047,.205,.178),vec3(.016,.056,.071),night);
  vec3 deep=mix(vec3(.018,.090,.125),vec3(.006,.024,.053),night);
  vec3 transmitted=mix(shallows,deep,smoothstep(.4,35.,depth))*(.83+greens);
  vec3 sun=normalize(vec3(-.74,.28,-.41));vec3 H=normalize(I+sun);
  float nh=max(.0,dot(N,H));float nl=max(.0,dot(N,sun));float rough=mix(.135,.28,smoothstep(15.,140.,dist));float gg=rough*rough;float denom=nh*nh*(gg-1.)+1.;
  float sparkle=min(4.5,(gg/(3.14159*denom*denom))*.3*nl)*(1.-night);
  float lineNoise=n(vec2(p.y*.36,depth*.52)-time*.13);
  float tide=sin(depth*1.39-time*2.35+sin(p.y*.222)*.92+lineNoise*2.);
  float edge=exp(-max(0.,depth)*.53)*smoothstep(.39,.82,tide*.54+lineNoise*.67);
  float flecks=(1.-smoothstep(.4,8.0,depth))*smoothstep(.59,.78,n(p*2.6+vec2(-time*.22,time*.16)))*.25;
  float cap=smoothstep(.17,.26,pos.y+.19)*smoothstep(.63,.84,n(p*.70-time*.08))*.24;
  vec3 outC=mix(transmitted,reflected,.23+.71*fres)+sparkle*vec3(1.,.59,.32);
  outC=mix(outC,mix(vec3(.71,.78,.72),vec3(.19,.27,.35),night),clamp(edge+flecks+cap,0.,.82));
  float fog=1.-exp(-dist*.0039);outC=mix(outC,mix(vec3(.48,.55,.56),vec3(.078,.107,.167),night),fog*.56);
  gl_FragColor=vec4(outC,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const mesh=new T.Mesh(plane,m);mesh.frustumCulled=false;
 return {mesh,update(t,night,reflect,cam){uni.time.value=t;uni.night.value=night;uni.reflectStrength.value=reflect;uni.focus.value.copy(cam.position);uni.viewReflect.value.copy(TRef.uniforms.textureMatrix.value);}};
}
