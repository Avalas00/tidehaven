// Shared run-up for the terrain and both renderers. Positive run-up is inland.
export function runup(z,t,sin=Math.sin){
 return .73*sin(t*1.56+z*.119)+.34*sin(t*.87-z*.216)+.16*sin(t*2.91+z*.36);
}
export const shoreGLSL=`
float shore(float z){return 45.1+2.3*sin(z*.065)+1.4*sin(z*.14);}
float runup(float z,float t){return .73*sin(t*1.56+z*.119)+.34*sin(t*.87-z*.216)+.16*sin(t*2.91+z*.36);}
`;

// Wetness tied to the same shore clock and fixed grains as the waterline.
export function finishSand(sand,raw,shoreClock,sandLight,atlas={}){
 const sandNative=sand.onBeforeCompile;
if(raw.beachwet?.color&&raw.beachdry?.color){
 sand.onBeforeCompile=program=>{
  sandNative.call(sand,program);
  program.uniforms.kmWetMap={value:raw.beachwet.color};
  program.uniforms.kmTime=shoreClock;
  program.uniforms.kmTwilight=sandLight;
  program.uniforms.kmChurn={value:atlas.wash?.map??raw.beachwet.color};
  program.vertexShader='varying vec2 kmShore;\n'+program.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n kmShore=(modelMatrix*vec4(position,1.)).xz;');
  program.fragmentShader='uniform sampler2D kmWetMap; uniform float kmTime,kmTwilight; uniform sampler2D kmChurn; varying vec2 kmShore;\n'+shoreGLSL+program.fragmentShader.replace('#include <map_fragment>',`
  #include <map_fragment>
  float dShore=kmShore.x-shore(kmShore.y);
  float swash=dShore+runup(kmShore.y,kmTime);
  vec3 tiny=texture2D(kmChurn,kmShore*.841).rgb;
  vec3 rim=texture2D(kmChurn,vec2(kmShore.y*.071,dShore*.29)).rgb;
  float tide=smoothstep(-5.7,-1.4,dShore+.37*sin(kmShore.y*.71+.6*sin(kmShore.y*1.9)));
  float sheen=smoothstep(-1.86,-.05,swash+.37*(rim.r-.5));
  float ridges=.5+.5*sin(dShore*7.7+.7*sin(kmShore.y*1.9)+.5*sin(kmShore.y*8.2));
  float vein=texture2D(kmWetMap,kmShore*vec2(2.37,.17)+.057*ridges).g;
  sheen*=.75+.25*smoothstep(.08,.33,vein);
  float macro=.91+.07*sin(kmShore.y*.53+dShore*.35)+.035*cos(dShore*2.8-kmShore.y*1.8);
  vec3 wetColor=texture2D(kmWetMap,kmShore*.78).rgb*vec3(.64,.66,.68);
  diffuseColor.rgb=mix(diffuseColor.rgb*macro*.79,wetColor,max(tide*.72,sheen*.89))*(1.-.10*tide*ridges)*(.81+.24*rim.g+.13*tiny.r);
  `).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.12,sheen*.92);').replace('#include <opaque_fragment>',`
   vec3 lookAtEye=normalize(vViewPosition);
   vec2 toLight=normalize(kmShore-cameraPosition.xz);
   float skyPath=pow(max(0.,dot(toLight,vec2(.9945,-.1047))),120.);
   vec3 skyTint=mix(vec3(.52,.685,.76),vec3(.89,.428,.25),kmTwilight);
   float reflected=sheen*smoothstep(-2.1,-.13,swash)*(.22+.29*rim.g+.13*tiny.r);
   reflected*=clamp(1.-.6*abs(lookAtEye.z),.23,1.);
   outgoingLight=mix(outgoingLight,skyTint,reflected);
   outgoingLight+=kmTwilight*sheen*skyPath*vec3(.59,.29,.08)*(.3+tiny.r);
   #include <opaque_fragment>
  `);
 };
 sand.customProgramCacheKey=()=>('km-scanned-shore');
}
}
