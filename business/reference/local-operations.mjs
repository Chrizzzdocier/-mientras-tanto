// Reference rules for local sales. Invoke only from an authenticated server in production.
export const PRICE=30000;
const day=86400000;
export function state(r,now){if(r.suspended)return 'suspended';if(r.cancelled)return 'cancelled';if(now<r.paidUntil)return 'active';if(now<r.paidUntil+3*day)return 'grace';return 'expired'}
export function addMonthUTC(ms){const d=new Date(ms);const y=d.getUTCFullYear(),m=d.getUTCMonth(),n=d.getUTCDate();return Date.UTC(y,m+1,Math.min(n,new Date(Date.UTC(y,m+2,0)).getUTCDate()),d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds(),d.getUTCMilliseconds())}
export function recordManualPayment(r,p,now){if(!p.id||p.restaurantId!==r.id||p.amount!==PRICE||!['cash','transfer'].includes(p.method)||!Number.isFinite(now)||!Number.isFinite(r.paidUntil))throw Error('Invalid payment');if(r.payments.some(x=>x.id===p.id))return r;if(r.cancelled)throw Error('Reactivate account explicitly');return {...r,paidUntil:addMonthUTC(Math.max(now,r.paidUntil)),payments:[...r.payments,{...p,recordedAt:now}]}}
export function queue(r,now){const s=state(r,now),left=r.paidUntil-now;if(s==='active'&&left<=5*day)return {key:r.id+':due:'+r.paidUntil,type:'renewal_due'};if(s==='grace')return {key:r.id+':grace:'+r.paidUntil,type:'grace'};if(s==='expired')return {key:r.id+':expired:'+r.paidUntil,type:'access_expired'};return null}
export function overview(rs,now){return rs.reduce((a,r)=>{const s=state(r,now);a[s]=(a[s]||0)+1;const q=queue(r,now);if(q)a.alerts.push(q);return a},{alerts:[]})}
