// Import in an Engine build to report only approved aggregate events. No narrative text leaves the client.
export async function reportBusinessEvent({sessionId,token,type,difficulty,activeSeconds}) {
  const event={id:crypto.randomUUID(),type,at:Date.now()/1000,difficulty,activeSeconds};
  const response=await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/events`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({events:[event]})});
  if(!response.ok)throw Error('No se pudo registrar el evento');
  return response.json();
}
