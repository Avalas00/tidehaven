import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {benches,shoreStart,closestBench,benchStep,exitPath,lookoutSafe,lookoutRamp,lookoutWalkZ,stationWalkZ,outbound,platformAt} from '../dist/km-walk.js';
import {room} from '../dist/km-layout.js';
import {station,bay,railService} from '../dist/km-rail-route.js';
import {soundTargets,noisePCM} from '../dist/ambience.js';

assert.equal(benches.length,4);
assert.ok(room(shoreStart.x,shoreStart.z,0));
assert.ok(closestBench(shoreStart.x,shoreStart.z));
assert.equal(closestBench(0,0),null);
for(const b of benches){
 const sit=benchStep(null,b),stand=benchStep(b,null);
 assert.equal(sit.seated,b);assert.equal(stand.seated,null);
 assert.ok(room(sit.x,sit.z,0)&&room(stand.x,stand.z,0));
 assert.ok(b.eye>=1&&b.eye<1.5);
}
assert.equal(outbound('station'),'bay');assert.equal(outbound('bay'),'station');
assert.equal(platformAt(3.54,station.terminalZ-3.22),'station');
assert.equal(platformAt(2.49,bay.z-3.22),'bay');
assert.equal(lookoutRamp(2.55,-55.99)>.70,true);assert.equal(lookoutRamp(2.55,-52.8),0);
assert.ok(lookoutSafe(railService(35)));
assert.ok(!lookoutSafe({z:lookoutWalkZ}));
assert.ok(!room(5.8,lookoutWalkZ,1,.3,false,false));
assert.ok(room(5.8,lookoutWalkZ,1,.3,true,true));
for(const stop of ['station','bay']){
 let x=stop==='bay'?2.49:3.54,z=(stop==='bay'?bay.z:station.terminalZ)-3.22;
 const way=exitPath(stop,x,z);
 assert.equal(way.at(-1)[1],stop==='bay'?lookoutWalkZ:stationWalkZ);
 for(const [X,Z] of way){
  const n=Math.ceil(Math.hypot(X-x,Z-z)/.13)||1;
  for(let i=0;i<=n;i++)assert.ok(room(x+(X-x)*i/n,z+(Z-z)*i/n,30,.30,true,true),[stop,x,z,X,Z,i].join(','));
  x=X;z=Z;
 }
}
const quiet=soundTargets({world:'coast',shore:240,t:8}),surf=soundTargets({world:'coast',shore:8,t:8}),train=soundTargets({shore:8,rail:8,aboard:true,t:8});
assert.ok(surf.surf>quiet.surf+.16);
assert.ok(train.surf<surf.surf*.5&&train.rail>.1);
assert.equal(surf.motor,0);assert.ok(soundTargets({speed:14}).rpm>soundTargets({speed:.4}).rpm);
assert.ok(soundTargets({warning:true,signal:10}).bell>.015);
assert.equal(soundTargets({warning:true,signal:40}).bell,0);
const pcm=noisePCM(12800,42);
assert.ok(pcm.some(v=>v>.23)&&pcm.some(v=>v<-.23));
assert.ok(pcm.every(v=>Math.abs(v)<.99)&&Math.abs(pcm[0])<1e-5&&Math.abs(pcm.at(-1))<1e-5);
const file=name=>readFile(new URL('../dist/street-kit/'+name,import.meta.url));
const f=JSON.parse(await file('manifest.json'));
assert.equal(Object.keys(f).length,6);
for(const [name,fit] of Object.entries(f)){
 assert.ok(fit.h>4&&fit.h<20&&fit.frameH>fit.h&&fit.frameW>fit.w&&fit.angles===8);
 const glb=await file(name+'.glb');
 assert.equal(glb.toString('ascii',0,4),'glTF');
 const g=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 assert.ok(g.meshes.length>=8&&g.images.length>=5&&g.materials.some(m=>m.name.includes('glazing')));
 for(let i=0;i<fit.angles;i++)assert.equal((await file(name+i+'.webp')).toString('ascii',8,12),'WEBP');
 const blend=await readFile(new URL('../model-source/'+name+'.blend',import.meta.url));
 assert.ok(blend.length>100000);
}
console.log('Walk: 4 rest spots, both walkable rail exits, lookout interlock, procedural sound and 6 Blender kits verified.');
