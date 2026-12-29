// Dot V1.4 timing/acting parameters, applied to the official layered portraits.
// Visual acting never changes inference or evidence.
import {movements,profiles} from './characters-data.js';
export const gestureIds=movements.map(move=>move.id);
const neutral={lean:0,rise:0,sway:0,tilt:0,headX:0,headY:0,eyesX:0,eyesY:0,lid:1};
export function sampleGesture(id,elapsed,character='ari',reduced=false){
 const move=movements.find(m=>m.id===id);if(!move)throw Error('Unknown gesture');
 const profile=profiles[character]||{};
 const delay=id==='parpadeo'?0:Math.max(0,Math.min(.2,profile.delay||0))*move.ms;
 const t=reduced?1:Math.max(0,Math.min(1,(elapsed-delay)/(move.ms-delay)));
 const frames=move.frames;let right=frames.findIndex(frame=>frame.at>=t);if(right<0)right=frames.length-1;
 const a=frames[Math.max(0,right-1)],b=frames[right],u=b.at===a.at?0:Math.max(0,Math.min(1,(t-a.at)/(b.at-a.at)));
 const eased=u*u*(3-2*u),pose={};
 for(const [key,base] of Object.entries(neutral))pose[key]=(a.p[key]??base)+((b.p[key]??base)-(a.p[key]??base))*eased;
 for(const key of ['lean','rise','sway','tilt','headX','headY'])pose[key]*=reduced?1:(profile.energy??1);
 for(const key of ['eyesX','eyesY'])pose[key]*=reduced?1:(profile.look??1);
 return pose;
}
let activeFrame=null;
export function animatePortrait(element,id,character='ari'){
 if(activeFrame!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(activeFrame);
 if(!element||!gestureIds.includes(id))return false;
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const move=movements.find(m=>m.id===id),torso=element.querySelector('[data-layer="torso"]'),head=element.querySelector('[data-layer="head"]'),face=element.querySelector('[data-layer="face"]');
 if(!torso||!head||!face)return false;
 const apply=elapsed=>{
  const p=sampleGesture(id,elapsed,character,reduced);
  torso.style.transform=`translate(${p.sway}px,${p.rise}px) rotate(${p.lean}deg)`;
  head.style.transform=`translate(${p.sway+p.headX}px,${p.rise+p.headY}px) rotate(${p.lean+p.tilt}deg)`;
  face.style.transform=`translate(${p.sway+p.headX+p.eyesX*.22}px,${p.rise+p.headY+p.eyesY*.2}px) rotate(${p.lean+p.tilt}deg) scaleY(${Math.max(.7,1-(1-p.lid)*.15)})`;
 };
 if(reduced||typeof requestAnimationFrame!=='function'){apply(move.ms);return true}
 const start=performance.now();
 const frame=now=>{if(!element.isConnected)return;const elapsed=Math.min(move.ms,now-start);apply(elapsed);if(elapsed<move.ms)activeFrame=requestAnimationFrame(frame)};
 activeFrame=requestAnimationFrame(frame);return true;
}
