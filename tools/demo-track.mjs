import {writeFile} from 'node:fs/promises';
import {noisePCM} from '../dist/ambience.js';

// Original demo audio. The soundtrack is mixed here, not captured from the browser.
const sr=44100,len=Number(process.argv[3]??30.5),frames=Math.round(len*sr),a=noisePCM(5*sr,724043,.25,.75),b=noisePCM(5*sr,543919,.51,.49),bytes=Buffer.alloc(44+frames*4);
bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);bytes.writeUInt32LE(sr,24);bytes.writeUInt32LE(sr*4,28);bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(frames*4,40);
const clamp=x=>Math.max(0,Math.min(1,x));
const soften=x=>{x=clamp(x);return x*x*(3-2*x)};
let lo=0,mid=0,lo2=0,mid2=0,eng=0;
for(let i=0;i<frames;i++){
 const t=i/sr,x=a[i%a.length],y=b[(i+38172)%b.length],fade=soften(t/.85)*soften((len-t)/1.65);
 const rail=soften((t-13)/1.2)*soften((22.8-t)/.9),road=soften((t-25.4)/1.4);
 lo+=.029*(x-lo);mid+=.24*(x-mid);lo2+=.034*(y-lo2);mid2+=.211*(y-mid2);
 const wave=.57+.24*Math.sin(t*1.13)+.14*Math.cos(t*.74)+.07*Math.sin(t*2.56);
 const wash=.59+.40*wave, breakFoam=.44*wave*wave;
 const thud=Math.exp(-(t%(.66))/.041),click=thud*(Math.sin(t*527)*.56+Math.sin(t*821)*.14);
 eng+=.014*(y-eng);
 const rolling=(Math.sin(t*2*Math.PI*53)*.012+eng*.103)*road;
 const surf=(1-rail*.56-road*.92)*((lo*.56+lo2*.22)*wash+(mid-lo)*breakFoam);
 const carriage=rail*(.102*eng+.026*click+Math.sin(t*2*Math.PI*83)*.006);
 const z=(surf+rolling+carriage+(mid2-lo2)*.03)*fade;
 for(let j=0;j<2;j++){
  const v=z+(j?1:-1)*.25*fade*wash*(lo2-lo);
  bytes.writeInt16LE(Math.round(Math.max(-.999,Math.min(.999,v))*32767),44+i*4+2*j);
 }
}
await writeFile(process.argv[2]??'demo.wav',bytes);
