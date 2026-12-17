import {writeFile} from 'node:fs/promises';
import {Vector3} from '../dist/three.module.min.js';
import {sedan} from '../dist/models.js';

const car=sedan(0x415c68,true),meshes=[],v=new Vector3();
car.updateMatrixWorld(true);
car.traverse(o=>{
 if(!o.isMesh||o.isInstancedMesh)return;
 const p=o.geometry.getAttribute('position'),indices=o.geometry.index?.array;
 const points=Array.from({length:p.count},(_,i)=>{
  v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);return [v.x,-v.z,v.y].map(n=>+n.toFixed(5));
 });
 const m=o.material;
 const faces=[];
 for(let i=0;i<(indices?.length??p.count);i+=3){faces.push(indices?[indices[i],indices[i+1],indices[i+2]]:[i,i+1,i+2]);}
 meshes.push({points,faces,rgb:m.color.toArray(),rough:m.roughness??.7,metal:m.metalness??.2});
});
await writeFile(process.argv[2]??'/tmp/tidehaven-sedan.json',JSON.stringify(meshes));
