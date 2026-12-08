import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessionStore} from '../static/session-store.mjs';
function memory(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)}}
function make(storage,request){let n=0;return createSessionStore(storage,'restaurant',request,()=>`stable-event-${++n}`,()=>100)}
test('network failure preserves session and queue across reload',async()=>{
 const storage=memory(),store=make(storage,async()=>{throw Error('offline')});store.add({sessionId:'one',token:'secret',gameId:'ER05'});
 store.enqueue('one','game_started');await assert.rejects(()=>store.flush('one'));
 const resumed=make(storage,async(s,events)=>({acknowledgedIds:events.map(e=>e.id)}));
 assert.equal(resumed.current().token,'secret');assert.equal(resumed.current().queue[0].id,'stable-event-1');
 assert.equal(await resumed.flush('one'),1);assert.equal(resumed.current().queue.length,0);
});
test('incomplete acknowledgement never deletes events',async()=>{
 const storage=memory(),store=make(storage,async()=>({acknowledgedIds:[]}));store.add({sessionId:'one',token:'t',gameId:'A06'});store.enqueue('one','hint_used');
 await assert.rejects(()=>store.flush('one'));assert.equal(store.current().queue.length,1);
});
test('new game retains pending events from old game',async()=>{
 const storage=memory(),delivered=[];const store=make(storage,async(s,events)=>{delivered.push([s.sessionId,events[0].id]);return {acknowledgedIds:events.map(e=>e.id)}});
 store.add({sessionId:'one',token:'t1',gameId:'A06'});store.enqueue('one','game_started');
 store.add({sessionId:'two',token:'t2',gameId:'ER05'});store.enqueue('two','game_completed');
 await store.flushAll();assert.deepEqual(delivered.map(x=>x[0]),['one','two']);assert.equal(store.all().reduce((n,s)=>n+s.queue.length,0),0);
});
test('failed old session stays available for reconciliation',async()=>{
 const storage=memory(),store=make(storage,async()=>{throw Error('expired')});store.add({sessionId:'old',token:'t',gameId:'A06'});store.enqueue('old','game_completed');store.markClosed('old');
 await store.flushAll();assert.equal(make(storage,async()=>{}).all()[0].queue.length,1);
});
test('storage failure is reported while memory state remains usable',()=>{
 const store=make({getItem:()=>null,setItem:()=>{throw Error('quota')}},async()=>({acknowledgedIds:[]}));
 store.add({sessionId:'one',token:'t',gameId:'ER05'});store.enqueue('one','game_started');
 assert.equal(store.persistent(),false);assert.equal(store.current().queue.length,1);
});
