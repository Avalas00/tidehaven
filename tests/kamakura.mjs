import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {POI,pond,stateAt,room,slope,seaEdge,cycle,enterTime,leaveTime,shrine,shrineHall,shrineHeight} from '../dist/km-layout.js';
for(const p of Object.values(POI))assert.ok(room(p.x,p.z,0),p.label+' spawn blocked');
assert.equal(room(6,0,0),true);
assert.equal(room(6,0,14),false);
assert.equal(room(6,8,0),false);
assert.equal(room(6,0,26),true);
assert.equal(room(pond.x,pond.z,0),false);
assert.equal(room(seaEdge(0)+.1,0,0),false);
assert.ok(slope(40,0)<slope(25,0));
assert.ok(stateAt(13.9).train&&stateAt(13.9).closed);
assert.ok(stateAt(8).train===false&&stateAt(8).closed===false);
assert.equal(stateAt(leaveTime+1).train,false);
assert.deepEqual(stateAt(enterTime+cycle),stateAt(enterTime));
const top=shrine.rise*shrine.steps;
for(let i=0;i<shrine.steps;i++){
 const z=shrine.front-(i+.5)*shrine.tread;
 assert.equal(shrineHeight(shrine.x,z),(i+1)*shrine.rise);
 assert.ok(room(shrine.x,z,0));
}
assert.equal(shrineHeight(shrine.x,-46),top);
assert.equal(room(shrine.x,-48.95,0),true);
assert.equal(room(shrineHall.x,shrineHall.z,0),false);
assert.equal(room(shrine.x+shrine.width,-44,0),false);
assert.equal(room(shrine.x+3.2,-40.05,0),false);
assert.equal(shrineHeight(shrine.x+3.2,-39),0);
for(let z=POI.shrine.z;z>=-51.17;z-=.25)assert.equal(room(shrine.x,z,0),true,'blocked shrine path at '+z);
for(let z=-3;z<=3;z+=.5)assert.ok(room(z*-.08+11,z,0));
const models=(await readdir(new URL('../dist/km-assets/',import.meta.url))).filter(n=>n.endsWith('.glb')&&n!=='rail-kit.glb'); // Additional train kit has its own geometry contract.
assert.equal(models.length,8);
for(const n of models){let b=await readFile(new URL('../dist/km-assets/'+n,import.meta.url));assert.equal(b.subarray(0,4).toString(),'glTF');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert.ok(j.meshes.length>0&&j.images.length>0);assert.ok(!j.extensionsRequired?.length);let sp=await readFile(new URL('../dist/km-assets/'+n.replace('.glb','.webp'),import.meta.url));assert.equal(sp.subarray(8,12).toString(),'WEBP');}
console.log('Kamakura: route, tide line, crossing interlock, and 8 embedded GLB+WebP pairs verified.');
