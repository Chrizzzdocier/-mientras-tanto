"""Server authority for starting or resuming a game on a permanent restaurant QR."""
import hashlib,secrets,time
from .db import atomic,connect
from .service import by_slug,status,SESSION_SECONDS,ident,row
from .clock import add_local_days
from .catalog import eligible

def start(path,slug,game_id,now=None,require_package=False):
    now=time.time() if now is None else now
    restaurant=by_slug(path,slug)
    if status(restaurant,now) not in {'active','grace'}:raise PermissionError('No new games available')
    games=eligible(path,restaurant['id'],now,rotation=False,require_package=require_package)
    chosen=next((g for g in games if g['id']==game_id),None)
    if not chosen:raise PermissionError('Game unavailable')
    token=secrets.token_urlsafe(32);session_id=ident()
    with atomic(path) as db:
        current=row(db,'SELECT * FROM restaurants WHERE id=?',(restaurant['id'],))
        if status(current,now) not in {'active','grace'}:raise PermissionError('No new games available')
        release=row(db,'SELECT * FROM releases WHERE id=?',(chosen['release_id'],))
        if release['status']!='scheduled' or release['starts_at']>now or release['ends_at'] is not None and release['ends_at']<=now:raise PermissionError('Release no longer available')
        preference=db.execute('SELECT enabled FROM restaurant_games WHERE restaurant_id=? AND game_id=?',(current['id'],game_id)).fetchone()
        if preference and not preference['enabled']:raise PermissionError('Game disabled')
        db.execute('INSERT INTO play_sessions(id,restaurant_id,game_id,release_id,token_hash,started_at,expires_at,last_seen_at) VALUES (?,?,?,?,?,?,?,?)',(session_id,current['id'],game_id,chosen['release_id'],hashlib.sha256(token.encode()).hexdigest(),now,now+SESSION_SECONDS,now))
    return {'sessionId':session_id,'token':token,'expiresAt':now+SESSION_SECONDS,'gameId':game_id,'version':chosen['version'],'contentUrl':f'/play/{session_id}/index.html' if chosen['content_hash'] else chosen['content_url']}

def resume(path,session_id,token,now=None,renew=True):
    now=time.time() if now is None else now
    if not isinstance(token,str) or len(token)>200:raise PermissionError('Invalid session token')
    # Assets authenticate against the current subscription on every request, but
    # only context/event requests renew inactivity. A page with many resources
    # must not serialize the whole database through BEGIN IMMEDIATE.
    with (atomic(path) if renew else connect(path)) as db:
        item=db.execute('SELECT p.*,r.version,r.content_url,r.content_hash FROM play_sessions p JOIN releases r ON r.id=p.release_id WHERE p.id=? AND p.token_hash=?',(session_id,hashlib.sha256(token.encode()).hexdigest())).fetchone()
        if not item or now>=item['expires_at'] or now>=item['started_at']+7200:raise PermissionError('Session expired')
        restaurant=row(db,'SELECT * FROM restaurants WHERE id=?',(item['restaurant_id'],))
        if restaurant['security_revoked_at'] is not None and item['started_at']<=restaurant['security_revoked_at']:raise PermissionError('Session revoked')
        if restaurant['cancelled_at'] is not None and now>=restaurant['cancelled_at'] or restaurant['cancel_at'] is not None and now>=restaurant['cancel_at']:raise PermissionError('Restaurant cancelled')
        state=status(restaurant,now)
        if state in {'active','grace'}:limit=item['started_at']+7200;mode='normal'
        elif state=='suspended' and restaurant['suspended_at'] is not None and item['started_at']<restaurant['suspended_at']:
            limit=min(item['started_at']+7200,restaurant['suspended_at']+1800);mode='completion_only'
        elif state=='expired' and restaurant['paid_until'] is not None and item['started_at']<add_local_days(restaurant['paid_until'],restaurant['grace_days']):
            limit=min(item['started_at']+7200,add_local_days(restaurant['paid_until'],restaurant['grace_days'])+1800);mode='completion_only'
        else:raise PermissionError('Restaurant unavailable')
        if now>=limit:raise PermissionError('Completion window expired')
        expiry=min(now+SESSION_SECONDS,limit)
        if renew:db.execute('UPDATE play_sessions SET expires_at=?,last_seen_at=? WHERE id=?',(expiry,now,session_id))
        return {'gameId':item['game_id'],'version':item['version'],'contentUrl':f'/play/{session_id}/index.html' if item['content_hash'] else item['content_url'],'expiresAt':expiry,'restaurantId':item['restaurant_id'],'accessMode':mode,'contentHash':item['content_hash']}
