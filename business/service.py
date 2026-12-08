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
        db.execute('INSERT INTO restaurants VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',(uid,slug,name.strip(),contact_email,None,0,None,None,grace_days,reminder_days,now,now))
        audit(db,uid,actor,'restaurant.created',{'name':name.strip()},now)
    return {'id':uid,'slug':slug,'qrUrl':public_url(base,slug)}

def get_restaurant(path,id):
    with connect(path) as db:return row(db,'SELECT * FROM restaurants WHERE id=?',(id,))

def by_slug(path,slug):
    with connect(path) as db:return row(db,'SELECT * FROM restaurants WHERE slug=?',(slug,))

def update_restaurant(path,id,fields,actor,now=None):
    now=time.time() if now is None else now
    allowed={'name','contact_email','grace_days','reminder_days'}
    if not fields or set(fields)-allowed:raise ValueError('Invalid edit')
    if 'name' in fields and (not isinstance(fields['name'],str) or not 2<=len(fields['name'].strip())<=100):raise ValueError('Invalid name')
    if 'contact_email' in fields and fields['contact_email'] and ('@' not in fields['contact_email'] or len(fields['contact_email'])>254):raise ValueError('Invalid email')
    for key in ['grace_days','reminder_days']:
        if key in fields and (not isinstance(fields[key],int) or not 0<=fields[key]<=30):raise ValueError('Invalid schedule')
    with atomic(path) as db:
        row(db,'SELECT id FROM restaurants WHERE id=?',(id,))
        db.execute('UPDATE restaurants SET '+','.join(f'{key}=?' for key in fields)+',updated_at=? WHERE id=?',(*fields.values(),now,id))
        audit(db,id,actor,'restaurant.updated',fields,now)
    return get_restaurant(path,id)

def action(path,id,kind,actor,now=None):
    now=time.time() if now is None else now
    with atomic(path) as db:
        r=row(db,'SELECT * FROM restaurants WHERE id=?',(id,))
        if kind=='suspend':fields={'manual_suspended':1}
        elif kind=='reactivate':fields={'manual_suspended':0,'cancel_at':None,'cancelled_at':None}
        elif kind=='cancel_now':fields={'cancel_at':None,'cancelled_at':now}
        elif kind=='cancel_end':fields={'cancel_at':max(now,r['paid_until'] or now)}
        else:raise ValueError('Invalid action')
        db.execute('UPDATE restaurants SET '+','.join(f'{key}=?' for key in fields)+',updated_at=? WHERE id=?',(*fields.values(),now,id))
        audit(db,id,actor,'restaurant.'+kind,fields,now)
    return get_restaurant(path,id)

def bulk_action(path,ids,kind,actor,now=None):
    if not isinstance(ids,list) or not 1<=len(ids)<=50 or len(ids)!=len(set(ids)) or kind not in {'suspend','reactivate'}:raise ValueError('Invalid batch')
    now=time.time() if now is None else now
    with atomic(path) as db:
        for id in ids:row(db,'SELECT id FROM restaurants WHERE id=?',(id,))
        for id in ids:
            db.execute('UPDATE restaurants SET manual_suspended=?,updated_at=? WHERE id=?',(kind=='suspend',now,id))
            audit(db,id,actor,'restaurant.'+kind+'.bulk',{'batch':len(ids)},now)
    return len(ids)

def record_payment(path,id,reference,method,actor,now=None,amount=PRICE_CENTS,currency='MXN'):
    now=time.time() if now is None else now
    if not isinstance(reference,str) or not 3<=len(reference.strip())<=80 or method not in {'cash','transfer'} or amount!=PRICE_CENTS or currency!='MXN':raise ValueError('Invalid payment')
    with atomic(path) as db:
        r=row(db,'SELECT * FROM restaurants WHERE id=?',(id,))
        existing=db.execute('SELECT * FROM payments WHERE restaurant_id=? AND reference=?',(id,reference.strip())).fetchone()
        if existing:
            if existing['amount']!=amount or existing['method']!=method:raise ValueError('Conflicting duplicate reference')
            return dict(existing)
        if r['cancelled_at'] is not None or r['cancel_at'] is not None:raise ValueError('Reactivate before renewing')
        start=max(now,r['paid_until'] or now);end=add_month(start);payment_id=ident()
        db.execute('INSERT INTO payments VALUES (?,?,?,?,?,?,?,?,?,?)',(payment_id,id,reference.strip(),method,amount,currency,now,actor,start,end))
        db.execute('UPDATE restaurants SET paid_until=?,updated_at=? WHERE id=?',(end,now,id))
        db.execute("UPDATE outbox SET status='superseded' WHERE restaurant_id=? AND status='pending'",(id,))
        audit(db,id,actor,'payment.recorded',{'paymentId':payment_id,'reference':reference.strip(),'method':method,'periodEnd':iso(end),'amount':amount,'currency':currency},now)
        return row(db,'SELECT * FROM payments WHERE id=?',(payment_id,))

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
    """Opt-in adapter. The local server never calls this with an external transport."""
    now=time.time() if now is None else now;results=[]
    with connect(path) as db:items=[dict(x) for x in db.execute("SELECT * FROM outbox WHERE status IN ('pending','retry') AND scheduled_at<=? ORDER BY scheduled_at LIMIT 100",(now,))]
    for item in items:
        try:send(item);outcome='delivered';error=None
        except Exception as ex:outcome='retry';error=str(ex)[:200]
        with atomic(path) as db:
            db.execute('UPDATE outbox SET status=?,attempts=attempts+1,last_error=?,scheduled_at=? WHERE id=? AND status IN (\'pending\',\'retry\')',(outcome,error,now+min(3600,60*2**min(item['attempts'],6)) if error else now,item['id']))
        results.append(outcome)
    return results

def overview(path,now=None,query='',state_filter='',limit=100,offset=0):
    now=time.time() if now is None else now
    with connect(path) as db:
        rows=[dict(r) for r in db.execute('SELECT * FROM restaurants WHERE name LIKE ? OR slug LIKE ? ORDER BY name LIMIT ? OFFSET ?',('%'+query+'%','%'+query+'%',min(limit,200),offset))]
        totals={'active':0,'grace':0,'expired':0,'pending':0,'suspended':0,'cancelled':0}
        for r in db.execute('SELECT * FROM restaurants'):totals[status(r,now)]+=1
        alerts=[dict(r) for r in db.execute("SELECT o.*,r.name restaurant_name FROM outbox o JOIN restaurants r ON r.id=o.restaurant_id WHERE o.status IN ('pending','retry') ORDER BY o.created_at DESC LIMIT 100")]
    rows=[{**r,'status':status(r,now),'paidUntilISO':iso(r['paid_until'])} for r in rows if not state_filter or status(r,now)==state_filter]
    return {'restaurants':rows,'totals':totals,'alerts':alerts,'exceptions':len(alerts)+totals['grace']+totals['expired']+totals['suspended']}

def history(path,id):
    with connect(path) as db:
        return {'payments':[dict(x) for x in db.execute('SELECT * FROM payments WHERE restaurant_id=? ORDER BY recorded_at DESC',(id,))],
                'actions':[dict(x) for x in db.execute('SELECT * FROM audit WHERE restaurant_id=? ORDER BY at DESC',(id,))]}
