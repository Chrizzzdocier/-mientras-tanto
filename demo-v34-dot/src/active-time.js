// Foreground wall time only. Caller supplies authorization/writer status when protected.
export function activeClock(now=Date.now(),visible=true){
 let last=now,foreground=visible;
 return {
  tick(state,now=Date.now(),visible=true){
   const elapsed=Math.max(0,Math.min(7200,(now-last)/1000));
   if(state&&foreground&&!state.completed&&!['home','catalog','win','paused','finished'].includes(state.page))
    state.activeSeconds=Math.min(7200,(state.activeSeconds||0)+elapsed);
   last=now;foreground=visible;
  },
  reset(now=Date.now(),visible=true){last=now;foreground=visible;}
 };
}
