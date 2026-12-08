// Pure reference model. Not a server or payment integration.
export const PRICE_MXN_CENTS=30000;
export function access(r, now){
 if(!r || r.suspended || r.cancelledImmediately) return 'blocked';
 if(!Number.isFinite(r.paidUntil)||!Number.isFinite(now)) return 'blocked';
 if(now<r.paidUntil) return 'active';
 return now<r.paidUntil+3*86400000?'grace':'expired';
}
export function applyPayment(r,p){
 if(!p.verified || p.currency!=='MXN'||p.amount!==PRICE_MXN_CENTS||p.restaurantId!==r.id||!p.id||!Number.isFinite(p.periodEnd))throw Error('Invalid payment');
 if(r.payments.includes(p.id))return r;
 return {...r,paidUntil:Math.max(r.paidUntil,p.periodEnd),payments:[...r.payments,p.id]};
}
export function qrUrl(base,slug){if(!/^[a-z0-9-]{8,64}$/.test(slug))throw Error('Invalid slug');return new URL('/r/'+slug,base).href;}
const allowed=new Set(['category_selected','roulette_used','game_started','game_completed','game_paused','hint_used','rating_submitted']);
export function validateEvent(e){return !!e&&allowed.has(e.type)&&typeof e.id==='string'&&typeof e.sessionId==='string'&&typeof e.restaurantId==='string'&&Number.isFinite(e.at)&&Object.keys(e).every(k=>['id','sessionId','restaurantId','type','at','gameId','category','difficulty','activeSeconds','rating'].includes(k))&&(!('rating'in e)||Number.isInteger(e.rating)&&e.rating>=1&&e.rating<=5)&&(!('activeSeconds'in e)||Number.isFinite(e.activeSeconds)&&e.activeSeconds>=0);}
