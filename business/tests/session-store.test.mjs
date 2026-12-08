import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessionStore,browserStorage} from '../static/session-store.mjs';
function memory(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),key:i=>[...m.keys()][i]||null,get length(){return m.size}}}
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
test('two tabs preserve independent event keys and same ID retries',async()=>{
 const storage=memory(),sent=[];let n=0;
 const request=async(_s,batch)=>{sent.push(...batch.map(x=>x.id));return {acknowledgedIds:batch.map(x=>x.id)}};
 const a=createSessionStore(storage,'shared',request,()=>`tab-a-${++n}`,()=>100);
 a.add({sessionId:'one',token:'a',gameId:'ER05'});
 const b=createSessionStore(storage,'shared',request,()=>`tab-b-${++n}`,()=>101);
 a.enqueue('one','game_started');b.enqueue('one','hint_used');
 const reopened=createSessionStore(storage,'shared',request);
 assert.equal(reopened.current().queue.length,2);
 await Promise.all([a.flush('one'),b.flush('one')]);
 assert.equal(createSessionStore(storage,'shared',request).current().queue.length,0);
 assert.deepEqual(new Set(sent),new Set(['tab-a-1','tab-b-2']));
});
test('migrates V2 queue without losing event IDs',()=>{
 const storage=memory();storage.setItem('mt-business-v2:shared',JSON.stringify({current:'s',sessions:{s:{sessionId:'s',token:'t',gameId:'A06',queue:[{id:'legacy-001',type:'game_started',at:2}]}}}));
 const store=createSessionStore(storage,'shared',async()=>{});
 assert.equal(store.current().queue[0].id,'legacy-001');
});
test('independent devices do not inherit a session',()=>{
 const first=memory(),second=memory();
 createSessionStore(first,'restaurant',async()=>{}).add({sessionId:'one',token:'secret',gameId:'ER05'});
 assert.equal(createSessionStore(second,'restaurant',async()=>{}).current(),null);
});

test('blocked browser storage keeps the active tab usable',()=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked')}});
 try{const store=createSessionStore(browserStorage(),'private',async()=>{});store.add({sessionId:'one',token:'t',gameId:'ER05'});store.enqueue('one','game_paused');
 assert.equal(store.current().queue.length,1);assert.equal(store.persistent(),false)}
 finally{if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage}
});
