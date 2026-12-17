import assert from 'node:assert/strict';
import {Texture,Matrix4,ShaderChunk} from '../dist/three.module.min.js';
import {sedan, person} from '../dist/models.js';
import {sea,piers,shore,pierAt,pierEnd,coastLimit,boardwalkEnd} from '../dist/coast.js';
for(const z of piers){
 assert.equal(pierAt(z),z);
 assert.equal(coastLimit(z,.34),pierEnd(z));
 assert.ok(coastLimit(z+2.3,.34)<shore(z+2.3));
 assert.ok(pierEnd(z)>shore(z)+20);
}
assert.ok(Math.max(...Array.from({length:225},(_,i)=>shore(i-160)))-Math.min(...Array.from({length:225},(_,i)=>shore(i-160)))>10);
assert.ok(boardwalkEnd(-51)-2.3>131);
const car=sedan(0x415c68,true);
const count=g=>{let tris=0;g.traverse(o=>{if(!o.isMesh)return;const geom=o.geometry;assert.ok(geom.getAttribute('position').array.every(Number.isFinite));tris+=(geom.index?.count??geom.getAttribute('position').count)/3*(o.isInstancedMesh?o.count:1);});return tris;};
assert.equal(car.userData.wheels.length,4);
const carTris=count(car);
const human=person(0); const humanTris=count(human.g); human.stride(1.4,5);
assert.ok(carTris>5000&&humanTris>4000);
const reflector={getRenderTarget:()=>({texture:new Texture()})};
const floorMat={uniforms:{textureMatrix:{value:new Matrix4()}}};
const water=sea(floorMat,reflector);
assert.equal(water.mesh.geometry.index.count/3,49416);
assert.match(ShaderChunk.uv_pars_vertex,/vNormalMapUv/);
assert.match(ShaderChunk.uv_pars_vertex,/vRoughnessMapUv/);
console.log(JSON.stringify({piers:piers.length,carTris,humanTris,waterTris:count(water.mesh)}));
