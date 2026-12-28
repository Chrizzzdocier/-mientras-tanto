// Count only foreground play. Flush the elapsed segment before marking a tab hidden.
export function activeClock(now=Date.now(),visible=true){
 let last=now,foreground=visible;
 return {
  tick(state,now=Date.now(),visible=true){
   const elapsed=Math.max(0,Math.min(7200,(now-last)/1000));
   if(state&&foreground&&(!state.mesa||state.mesa.status==='playing')&&state.social?.status!=='paused'&&state.trivia?.status!=='paused'&&state.page!=='home'&&state.page!=='catalog')
    state.activeSeconds=(state.activeSeconds||0)+elapsed;
   last=now;foreground=visible;
  },
  reset(now=Date.now(),visible=true){last=now;foreground=visible;}
 };
}
