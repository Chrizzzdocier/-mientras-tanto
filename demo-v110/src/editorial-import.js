import {TOPICS} from './discovery.js';
const topicIds=new Set(TOPICS.map(([id])=>id));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function validateEditorialProposal(proposal,{social,topics,trivia}){
 const errors=[];
 if(proposal?.schema!=='MT-EDITORIAL-PROPOSAL/1')errors.push('Esquema editorial desconocido');
 if(proposal?.base?.socialVersion!==social.games[0].version||proposal?.base?.topicsVersion!==topics.editorialVersion||proposal?.base?.triviaVersion!==trivia.version)errors.push('La propuesta no corresponde a la base exacta');
 const cards=social.games.flatMap(g=>g.cards),questions=trivia.questions;
 const check=(entries,originals,kind)=>{
  if(!Array.isArray(entries)||entries.length!==originals.length){errors.push(`Cobertura incompleta de ${kind}`);return new Map()}
  const known=new Map(originals.map(x=>[x.id,x])),found=new Map();
  for(const row of entries){if(!row||typeof row.id!=='string'||!known.has(row.id)||found.has(row.id)){errors.push(`ID desconocido o duplicado de ${kind}: ${row?.id}`);continue}found.set(row.id,row)}
  if(found.size!==originals.length)errors.push(`Faltan IDs de ${kind}`);
  return found;
 };
 const proposedCards=check(proposal?.cards,cards,'tarjetas'),proposedQuestions=check(proposal?.questions,questions,'reactivos');
 const changed={prompts:[],topics:[],questions:[]};
 for(const original of cards){const row=proposedCards.get(original.id);if(!row)continue;
  if(!Array.isArray(row.topics)||!row.topics.length||row.topics.length>4||new Set(row.topics).size!==row.topics.length||row.topics.some(t=>!topicIds.has(t)))errors.push(`Temas inválidos: ${row.id}`);
  if(typeof row.prompt!=='string'||!row.prompt.trim()||row.prompt.length>600)errors.push(`Texto inválido: ${row.id}`);
  if(Object.keys(row).some(k=>!['id','prompt','topics','rationale'].includes(k)))errors.push(`No se permiten cambios de edad, confianza, tipo o ID: ${row.id}`);
  if(row.prompt!==original.prompt)changed.prompts.push(row.id);
  if(!same(row.topics,topics.cards[row.id]))changed.topics.push(row.id);
  if((row.prompt!==original.prompt||!same(row.topics,topics.cards[row.id]))&&(!row.rationale||typeof row.rationale!=='string'))errors.push(`Justificación pendiente: ${row.id}`);
 }
 for(const original of questions){const row=proposedQuestions.get(original.id);if(!row)continue;
  if(typeof row.prompt!=='string'||!row.prompt.trim()||row.prompt.length>350||!Array.isArray(row.options)||row.options.length<2||new Set(row.options).size!==row.options.length||row.options.some(o=>typeof o!=='string'||!o.trim())||!Number.isInteger(row.answer)||row.answer<0||row.answer>=row.options.length||typeof row.explanation!=='string'||!row.explanation.trim()||typeof row.sourceUrl!=='string'||!/^https:\/\//.test(row.sourceUrl))errors.push(`Reactivo inválido: ${row.id}`);
  if(Object.keys(row).some(k=>!['id','prompt','options','answer','explanation','sourceUrl','rationale'].includes(k)))errors.push(`Cambio de metadatos no permitido: ${row.id}`);
  if(!same([row.prompt,row.options,row.answer,row.explanation,row.sourceUrl],[original.prompt,original.options,original.answer,original.explanation,trivia.sources[original.source]])){
   changed.questions.push(row.id);if(!row.rationale||typeof row.rationale!=='string')errors.push(`Justificación pendiente: ${row.id}`)
  }
 }
 if(changed.prompts.length&&(!proposal?.next?.socialVersion||proposal.next.socialVersion===proposal.base?.socialVersion))errors.push('Cambios de tarjetas requieren nueva versión social');
 if(changed.topics.length&&(!proposal?.next?.topicsVersion||proposal.next.topicsVersion===proposal.base?.topicsVersion))errors.push('Cambios de temas requieren nueva versión editorial');
 if(changed.questions.length&&(!proposal?.next?.triviaVersion||proposal.next.triviaVersion===proposal.base?.triviaVersion))errors.push('Cambios de reactivos requieren nueva versión de trivia');
 return {ok:errors.length===0,errors,changed,requiresRoutingMigration:changed.prompts.length>0};
}
