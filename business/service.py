"""Business rules backed by SQLite. Every write is a transaction with an audit event."""
import hashlib,json,secrets,time,uuid
from .db import atomic,connect
from .clock import add_month,add_local_days,iso
from .qr import svg as qr_svg,png as qr_png
PRICE_CENTS=30000
SESSION_SECONDS=30*60
EVENT_TYPES={'game_started','game_completed','game_paused','game_resumed','hint_used','roulette_used'}

def ident():return uuid.uuid4().hex

def audit(db,restaurant_id,actor,action,detail,now):
    db.execute('INSERT INTO audit VALUES (?,?,?,?,?,?)',(ident(),restaurant_id,actor,action,json.dumps(detail,sort_keys=True),now))

def row(db,sql,args=()):
    item=db.execute(sql,args).fetchone()
    if not item:raise ValueError('Record not found')
    return dict(item)

def status(r,now):
    if r['cancelled_at'] is not None and now>=r['cancelled_at'] or r['cancel_at'] is not None and now>=r['cancel_at']:return 'cancelled'
    if r['manual_suspended']:return 'suspended'
    end=r['paid_until']
    if end is None:return 'pending'
    if now<end:return 'active'
    return 'grace' if now<add_local_days(end,r['grace_days']) else 'expired'

def public_url(base,slug):
    if not base.startswith(('https://','http://localhost:','http://127.0.0.1:')):raise ValueError('HTTPS public base required')
    return base.rstrip('/')+'/r/'+slug

def create_restaurant(path,name,actor,now=None,contact_email=None,base='http://127.0.0.1:8008',grace_days=3,reminder_days=5):
    now=time.time() if now is None else now
    if not isinstance(name,str) or not 2<=len(name.strip())<=100:raise ValueError('Invalid name')
    if contact_email and (len(contact_email)>254 or '@' not in contact_email):raise ValueError('Invalid email')
    if not 0<=grace_days<=30 or not 0<=reminder_days<=30:raise ValueError('Invalid schedule')
    uid,slug=ident(),secrets.token_urlsafe(12).lower().replace('_','-')
    with atomic(path) as db:
        db.execute('INSERT INTO restaurants(id,slug,name,contact_email,paid_until,manual_suspended,cancel_at,cancelled_at,grace_days,reminder_days,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',(uid,slug,name.strip(),contact_email,None,0,None,None,grace_days,reminder_days,now,now))
        audit(db,uid,actor,'restaurant.created',{'name':name.strip()},now)
    return {'id':uid,'slug':slug,'qrUrl':public_url(base,slug)}

def get_restaurant(path,id):
    with connect(path) as db:return row(db,'SELECT * FROM restaurants WHERE id=?',(id,))

def by_slug(path,slug):
    with connect(path) as db:return row(db,'SELECT * FROM restaurants WHERE slug=?',(slug,))

def update_restaurant(path,id,fields,actor,now=None):
    now=time.time() if now is None else now
    allowed={'name','contact_email','grace_days','reminder_days','notice_consent'}
    if not fields or set(fields)-allowed:raise ValueError('Invalid edit')
    if 'name' in fields and (not isinstance(fields['name'],str) or not 2<=len(fields['name'].strip())<=100):raise ValueError('Invalid name')
    if 'contact_email' in fields and fields['contact_email'] and ('@' not in fields['contact_email'] or len(fields['contact_email'])>254):raise ValueError('Invalid email')
    for key in ['grace_days','reminder_days']:
        if key in fields and (not isinstance(fields[key],int) or not 0<=fields[key]<=30):raise ValueError('Invalid schedule')
    if 'notice_consent' in fields and type(fields['notice_consent']) is not bool:raise ValueError('Explicit notice consent required')
    with atomic(path) as db:
        row(db,'SELECT id FROM restaurants WHERE id=?',(id,))
        db.execute('UPDATE restaurants SET '+','.join(f'{key}=?' for key in fields)+',updated_at=? WHERE id=?',(*fields.values(),now,id))
        if fields.get('notice_consent') is False:
            db.execute("UPDATE outbox SET status='superseded',lease_token=NULL,lease_until=NULL WHERE restaurant_id=? AND status IN ('pending','retry','leased')",(id,))
        audit(db,id,actor,'restaurant.updated',fields,now)
    return get_restaurant(path,id)

def action(path,id,kind,actor,now=None):
    now=time.time() if now is None else now
    with atomic(path) as db:
        r=row(db,'SELECT * FROM restaurants WHERE id=?',(id,))
        if kind=='suspend':fields={'manual_suspended':1,'suspended_at':now}
        elif kind=='reactivate':fields={'manual_suspended':0,'suspended_at':None,'cancel_at':None,'cancelled_at':None}
        elif kind=='revoke':fields={'manual_suspended':1,'suspended_at':now,'security_revoked_at':now}
        elif kind=='cancel_now':fields={'cancel_at':None,'cancelled_at':now}
        elif kind=='cancel_end':fields={'cancel_at':max(now,r['paid_until'] or now)}
        else:raise ValueError('Invalid action')
        db.execute('UPDATE restaurants SET '+','.join(f'{key}=?' for key in fields)+',updated_at=? WHERE id=?',(*fields.values(),now,id))
        if kind in {'suspend','revoke','cancel_now'}:
            db.execute("UPDATE outbox SET status='superseded',lease_token=NULL,lease_until=NULL WHERE restaurant_id=? AND status IN ('pending','retry','leased')",(id,))
        audit(db,id,actor,'restaurant.'+kind,fields,now)
    return get_restaurant(path,id)

def bulk_action(path,ids,kind,actor,now=None):
    if not isinstance(ids,list) or not 1<=len(ids)<=50 or len(ids)!=len(set(ids)) or kind not in {'suspend','reactivate'}:raise ValueError('Invalid batch')
    now=time.time() if now is None else now
    with atomic(path) as db:
        for id in ids:row(db,'SELECT id FROM restaurants WHERE id=?',(id,))
        for id in ids:
            db.execute('UPDATE restaurants SET manual_suspended=?,suspended_at=?,updated_at=? WHERE id=?',(kind=='suspend',now if kind=='suspend' else None,now,id))
            if kind=='suspend':db.execute("UPDATE outbox SET status='superseded',lease_token=NULL,lease_until=NULL WHERE restaurant_id=? AND status IN ('pending','retry','leased')",(id,))
            audit(db,id,actor,'restaurant.'+kind+'.bulk',{'batch':len(ids)},now)
    return len(ids)

def record_payment(path,id,reference,method,actor,now=None,amount=PRICE_CENTS,currency='MXN'):
    now=time.time() if now is None else now
    if not isinstance(reference,str) or not 3<=len(reference.strip())<=80 or method not in {'cash','transfer'} or amount!=PRICE_CENTS or currency!='MXN':raise ValueError('Invalid payment')
    with atomic(path) as db:
        r=row(db,'SELECT * FROM restaurants WHERE id=?',(id,))
        existing=db.execute('SELECT * FROM payments WHERE restaurant_id=? AND reference=?',(id,reference.strip())).fetchone()
        if existing:
            if db.execute('SELECT 1 FROM payment_reversals WHERE payment_id=?',(existing['id'],)).fetchone():raise ValueError('Reference already reversed; use a new reference')
            if existing['amount']!=amount or existing['method']!=method:raise ValueError('Conflicting duplicate reference')
            return dict(existing)
        if r['cancelled_at'] is not None or r['cancel_at'] is not None:raise ValueError('Reactivate before renewing')
        start=max(now,r['paid_until'] or now);end=add_month(start);payment_id=ident()
        db.execute('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?,?)',(payment_id,id,reference.strip(),method,amount,currency,now,actor,start,end))
        db.execute('UPDATE restaurants SET paid_until=?,updated_at=? WHERE id=?',(end,now,id))
        db.execute("UPDATE outbox SET status='superseded',lease_token=NULL,lease_until=NULL WHERE restaurant_id=? AND status IN ('pending','retry','leased')",(id,))
        audit(db,id,actor,'payment.recorded',{'paymentId':payment_id,'reference':reference.strip(),'method':method,'periodEnd':iso(end),'amount':amount,'currency':currency},now)
        return row(db,'SELECT * FROM payments WHERE id=?',(payment_id,))

def reverse_latest_payment(path,restaurant_id,payment_id,reason,actor,now=None):
    now=time.time() if now is None else now
    if not isinstance(reason,str) or not 5<=len(reason.strip())<=200:raise ValueError('Reason required')
    with atomic(path) as db:
        payment=row(db,'SELECT * FROM payments WHERE id=? AND restaurant_id=?',(payment_id,restaurant_id))
        if db.execute('SELECT 1 FROM payment_reversals WHERE payment_id=?',(payment_id,)).fetchone():raise ValueError('Already reversed')
        latest=db.execute('''SELECT p.id FROM payments p LEFT JOIN payment_reversals v ON v.payment_id=p.id
            WHERE p.restaurant_id=? AND v.payment_id IS NULL ORDER BY p.period_end DESC,p.recorded_at DESC LIMIT 1''',(restaurant_id,)).fetchone()
        if not latest or latest['id']!=payment_id:raise ValueError('Only latest payment can be reversed automatically')
        restaurant=row(db,'SELECT * FROM restaurants WHERE id=?',(restaurant_id,))
        if restaurant['paid_until']!=payment['period_end']:raise ValueError('Period changed; manual review required')
        earlier=db.execute('''SELECT MAX(p.period_end) FROM payments p LEFT JOIN payment_reversals v ON v.payment_id=p.id
            WHERE p.restaurant_id=? AND p.id!=? AND v.payment_id IS NULL''',(restaurant_id,payment_id)).fetchone()[0]
        db.execute('INSERT INTO payment_reversals VALUES (?,?,?,?,?)',(payment_id,restaurant_id,actor,reason.strip(),now))
        db.execute('UPDATE restaurants SET paid_until=?,updated_at=? WHERE id=?',(earlier,now,restaurant_id))
        audit(db,restaurant_id,actor,'payment.reversed',{'paymentId':payment_id,'reason':reason.strip(),'restoredUntil':iso(earlier)},now)
        return {'paymentId':payment_id,'paidUntil':earlier}

def due_notice(r,now):
    end=r['paid_until']
    if end is None or status(r,now) in {'suspended','cancelled'}:return None
    if now>=add_local_days(end,r['grace_days']):return 'expired'
    if now>=end:return 'grace'
    if now>=add_local_days(end,-r['reminder_days']):return 'due'
    return None

def tick(path,now=None):
    now=time.time() if now is None else now;count=0
    with atomic(path) as db:
        for r in db.execute('SELECT * FROM restaurants'):
            kind=due_notice(r,now)
            if not kind:continue
            key=f"{r['id']}:{kind}:{r['paid_until']}"
            count+=db.execute('INSERT OR IGNORE INTO outbox(id,restaurant_id,kind,dedupe_key,scheduled_at,created_at) VALUES (?,?,?,?,?,?)',(ident(),r['id'],kind,key,now,now)).rowcount
    return count

def deliver_pending(path,send,now=None):
    """Lease a batch atomically; transport must deduplicate by item['dedupe_key']."""
    now=time.time() if now is None else now;results=[];lease=secrets.token_urlsafe(20)
    with atomic(path) as db:
        db.execute("UPDATE outbox SET status='retry',lease_token=NULL,lease_until=NULL WHERE status='leased' AND lease_until<=?",(now,))
        ids=[r['id'] for r in db.execute("SELECT o.id FROM outbox o JOIN restaurants r ON r.id=o.restaurant_id WHERE r.notice_consent=1 AND o.status IN ('pending','retry') AND o.scheduled_at<=? ORDER BY o.scheduled_at LIMIT 100",(now,))]
        for id in ids:db.execute("UPDATE outbox SET status='leased',lease_token=?,lease_until=? WHERE id=?",(lease,now+120,id))
        items=[dict(r) for r in db.execute('SELECT * FROM outbox WHERE lease_token=?',(lease,))]
    for item in items:
        with connect(path) as db:
            current=db.execute('SELECT o.status,o.lease_token,r.notice_consent FROM outbox o JOIN restaurants r ON r.id=o.restaurant_id WHERE o.id=?',(item['id'],)).fetchone()
        if not current or current['status']!='leased' or current['lease_token']!=lease or not current['notice_consent']:continue
        try:send(item);outcome='delivered';error=None
        except Exception as ex:outcome='retry';error=str(ex)[:200]
        with atomic(path) as db:
            db.execute("UPDATE outbox SET status=?,attempts=attempts+1,last_error=?,scheduled_at=?,lease_token=NULL,lease_until=NULL WHERE id=? AND status='leased' AND lease_token=?",(outcome,error,now+min(3600,60*2**min(item['attempts'],6)) if error else now,item['id'],lease))
        results.append(outcome)
    return results

def overview_snapshot(path,now):
    with connect(path) as db:
        rows=[dict(r) for r in db.execute('SELECT * FROM restaurants ORDER BY name,id')]
        alert_count=db.execute("SELECT COUNT(*) FROM outbox WHERE status IN ('pending','retry')").fetchone()[0]
        alerts=[dict(r) for r in db.execute("SELECT o.*,r.name restaurant_name FROM outbox o JOIN restaurants r ON r.id=o.restaurant_id WHERE o.status IN ('pending','retry') ORDER BY o.created_at DESC LIMIT 30")]
        errors=[dict(r) for r in db.execute('SELECT * FROM scheduler_errors ORDER BY at DESC LIMIT 5')]
    totals={'active':0,'grace':0,'expired':0,'pending':0,'suspended':0,'cancelled':0}
    rows=[{**r,'status':status(r,now),'paidUntilISO':iso(r['paid_until'])} for r in rows]
    for r in rows:totals[r['status']]+=1
    return {'rows':rows,'totals':totals,'alerts':alerts,'alert_count':alert_count,'errors':errors}

def alerts(path,limit=25,offset=0):
    if not 1<=limit<=100 or not 0<=offset<=1000000:raise ValueError('Invalid page')
    with connect(path) as db:
        where="WHERE o.status IN ('pending','retry')"
        items=[dict(r) for r in db.execute('SELECT o.id,o.restaurant_id,o.kind,o.status,o.attempts,o.last_error,o.created_at,r.name restaurant_name FROM outbox o JOIN restaurants r ON r.id=o.restaurant_id '+where+' ORDER BY o.created_at DESC,o.id LIMIT ? OFFSET ?',(limit,offset))]
        total=db.execute('SELECT COUNT(*) FROM outbox o '+where).fetchone()[0]
        groups=[dict(r) for r in db.execute('SELECT o.kind,o.status,COUNT(*) count FROM outbox o '+where+' GROUP BY o.kind,o.status ORDER BY count DESC')]
    return {'items':items,'total':total,'nextOffset':offset+limit if offset+limit<total else None,'groups':groups}

def overview(path,now=None,query='',state_filter='',limit=100,offset=0,snapshot=None):
    now=time.time() if now is None else now
    if state_filter not in {'','active','grace','expired','pending','suspended','cancelled'} or not isinstance(query,str) or len(query)>100 or not isinstance(limit,int) or not 1<=limit<=200 or not isinstance(offset,int) or offset<0:raise ValueError('Invalid listing filters')
    snapshot=snapshot or overview_snapshot(path,now)
    query=query.casefold()
    rows=[r for r in snapshot['rows'] if (query in r['name'].casefold() or query in r['slug'].casefold()) and (not state_filter or r['status']==state_filter)]
    filtered=len(rows)
    totals=snapshot['totals'];alert_count=snapshot['alert_count'];errors=snapshot['errors']
    return {'restaurants':rows[offset:offset+limit],'filteredCount':filtered,'nextOffset':offset+limit if offset+limit<filtered else None,'totals':totals,'alerts':snapshot['alerts'],'alertCount':alert_count,'schedulerErrors':errors,'exceptions':alert_count+totals['grace']+totals['expired']+totals['suspended']+len(errors)}

def history(path,id,limit=50,offset=0):
    if not isinstance(limit,int) or not 1<=limit<=100 or not isinstance(offset,int) or offset<0:raise ValueError('Invalid page')
    with connect(path) as db:
        return {'payments':[dict(x) for x in db.execute('SELECT p.*,v.reason reversal_reason,v.at reversed_at FROM payments p LEFT JOIN payment_reversals v ON v.payment_id=p.id WHERE p.restaurant_id=? ORDER BY p.recorded_at DESC LIMIT ? OFFSET ?',(id,limit,offset))],
                'actions':[dict(x) for x in db.execute('SELECT * FROM audit WHERE restaurant_id=? ORDER BY at DESC LIMIT ? OFFSET ?',(id,limit,offset))],
                'paymentCount':db.execute('SELECT COUNT(*) FROM payments WHERE restaurant_id=?',(id,)).fetchone()[0],
                'actionCount':db.execute('SELECT COUNT(*) FROM audit WHERE restaurant_id=?',(id,)).fetchone()[0]}
