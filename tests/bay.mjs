import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../dist/three.module.min.js';
import {boatState,cutterFaces,swell,horizons,fleet,seaLevel} from '../dist/km-bay.js';
import {waterSurface,makeSky} from '../dist/km-shaders.js';
import {rainFilm,batchStatic} from '../dist/km-rain.js';
import {finishSand} from '../dist/km-shore.js';
import {flatSurface} from '../dist/textures.js';
import {POI} from '../dist/km-layout.js';
import {strand} from '../dist/km-lanes.js';

const urls=['day','dusk','wash','asphalt','island','ridge',...['truck','car'].flatMap(k=>Array.from({length:8},(_,i)=>k+i))];
let volume=0;
for(const name of urls){
 const data=await readFile(new URL('../dist/bay/'+name+'.webp',import.meta.url));
 assert.equal(data.toString('ascii',0,4),'RIFF',name);
 assert.equal(data.toString('ascii',8,12),'WEBP',name);
 assert.equal(data.readUInt32LE(4),data.length-8);volume+=data.length;
}
assert.ok(volume<2400000,'Unexpected size growth for mobile users');
const mit=await readFile(new URL('../dist/bay/LICENSE-MIT.txt',import.meta.url),'utf8');
assert.match(mit,/petergpt and contributors/);assert.match(mit,/Permission is hereby granted/);
for(const {x,z,w,h} of Object.values(horizons)){
 assert.ok(x>180&&Math.abs(z)<x&&w/h>3);
 const angularTravel=(z+63)/(x-5.95)-(z-43)/(x-5.95);
 assert.ok(angularTravel>0,'coastal train motion must create parallax');
}
const low=boatState(1),later=boatState(9);
assert.ok(Math.abs(low.z-later.z)>5);
for(let t=0;t<240;t+=.37){
 for(const id of [0,1]){
  const {x,y,z,yaw,pitch,size,roll}=boatState(t,id);assert.ok(x>60&&x<165);
  assert.ok(Math.abs(y-seaLevel)<.35&&Math.abs(pitch)<.16&&Math.abs(roll)<.09);
  const dx=2.2*size*Math.cos(yaw),dz=-2.2*size*Math.sin(yaw);
  const rise=swell(x+dx,z+dz,t)-swell(x-dx,z-dz,t);
  assert.ok(Math.abs(Math.tan(pitch)*4.4*size-rise)<1e-6,'hull pitch must follow the swell');
 }
}
assert.ok(cutterFaces().length>1000);
const scene=new T.Scene();makeSky(scene);const sea=waterSurface(scene);
const live=fleet(scene,true),soft=fleet(scene,false),proxy=[];
live(9,sea.u);soft(9,sea.u,proxy);
assert.ok(proxy.length>50);
assert.ok(proxy.every(a=>a.points.every(p=>p.every(Number.isFinite))));
assert.equal(sea.u.boat0.value.x,later.x);
const angle=Math.atan2(horizons.island.z-POI.beach.z,horizons.island.x-POI.beach.x);
assert.ok(Math.abs(angle+POI.beach.yaw+Math.PI/2)<.29,'island should be visible near the central portrait field');
const set={color:new T.Texture(),roughness:new T.Texture(),normalgl:new T.Texture()};
const road=flatSurface(new T.MeshStandardMaterial(),set,1.62,.78);
rainFilm(road,{asphalt:{map:set.color}},{value:0});
const shader={...T.ShaderLib.standard,uniforms:{}};road.onBeforeCompile(shader);
assert.match(shader.vertexShader,/instanceMatrix\*roadGlobal/);assert.match(shader.fragmentShader,/texture2D\(mirrorMap/);
assert.match(shader.vertexShader,/tileWP/);
const sand=flatSurface(new T.MeshStandardMaterial(),set,1.83,.77);
finishSand(sand,{beachdry:set,beachwet:set},{value:2},{value:.3},{wash:{map:set.color}});
const beach={...T.ShaderLib.standard,uniforms:{}};sand.onBeforeCompile(beach);
assert.equal(beach.uniforms.kmTime.value,2);assert.match(beach.fragmentShader,/sheen/);
const container=new T.Group(),unit=new T.BoxGeometry(),paint=new T.MeshStandardMaterial();
for(let i=0;i<10;i++){const o=new T.Mesh(unit,paint);o.position.x=i;o.userData.keepSingle=i===1;container.add(o);}
batchStatic(T,container);assert.equal(container.children.length,2);
assert.equal(container.children.find(o=>o.isInstancedMesh).count,9);
assert.equal(container.children.find(o=>!o.isInstancedMesh).position.x,1);
const beachProps=new T.Scene();strand({scene:beachProps,GPU:true,rand:(a,b)=>(a+b)/2,pick:v=>v[0]});
const rocks=beachProps.children[0];rocks.computeBoundingSphere();assert.ok(Number.isFinite(rocks.boundingSphere.radius)&&rocks.count>0);
console.log('Bay: 22 self-hosted assets ('+volume+' bytes), hull motion, sightline, foam/road hooks and batching passed.');
