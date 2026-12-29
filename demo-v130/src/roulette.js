// The selected ID comes from catalog.spin; frames only present that fixed result.
export function roulettePlan(items,winner,{reduced=false}={}){
 if(!items.length||!winner||!items.some(x=>x.id===winner.id))throw Error('Invalid roulette selection');
 if(reduced)return [{id:winner.id,delay:0,final:true}];
 const count=items.length,finalIndex=items.findIndex(x=>x.id===winner.id);
 if(count===1)return [{id:winner.id,delay:0,final:true}];
 const steps=count*(count>24?1:count>12?2:3)+finalIndex+1,frames=[];
 for(let i=0;i<steps;i++){
  const progress=i/(steps-1);
  const delay=Math.round(55+205*progress*progress+130*Math.pow(progress,7));
  frames.push({id:items[i%count].id,delay,final:i===steps-1});
 }
 const total=frames.reduce((n,f)=>n+f.delay,0),scale=2600/total;
 for(const frame of frames)frame.delay=Math.round(frame.delay*scale);
 return frames;
}

// Candidate zero starts under the fixed pointer. Each step moves the same
// ordered ring one sector; this is the sole geometry used by all wheels.
export function wheelFrame(items,step){
 if(!Array.isArray(items)||!items.length||!Number.isInteger(step)||step<0)throw Error('Invalid wheel geometry');
 const index=step%items.length;
 return {id:items[index].id,index,angle:-step*360/items.length};
}
export function wheelSteps(items,frames){
 if(!frames.length)return [];
 let step=0;return frames.map(frame=>{
  if(!items.some(x=>x.id===frame.id))throw Error('Frame outside wheel');
  while(items[step%items.length]?.id!==frame.id)step++;
  const geometry=wheelFrame(items,step);
  step++;return {...frame,...geometry};
 });
}
