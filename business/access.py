"""Server authority for starting or resuming a game on a permanent restaurant QR."""
import hashlib,secrets,time
from .db import atomic,connect
from .service import by_slug,status,SESSION_SECONDS,ident,row
from .catalog import eligible

def start(path,slug,game_id,now=None):
    now=time.time() if now is None else now
    restaurant=by_slug(path,slug)
    if status(restaurant,now) not in {'active','grace'}:raise PermissionError('No new games available')
    games=eligible(path,restaurant['id'],now,rotation=False)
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
        db.execute('INSERT INTO play_sessions VALUES (?,?,?,?,?,?,?)',(session_id,current['id'],game_id,chosen['release_id'],hashlib.sha256(token.encode()).hexdigest(),now,now+SESSION_SECONDS))
    return {'sessionId':session_id,'token':token,'expiresAt':now+SESSION_SECONDS,'gameId':game_id,'version':chosen['version'],'contentUrl':chosen['content_url']}

def resume(path,session_id,token,now=None):
    now=time.time() if now is None else now
    with connect(path) as db:
        item=db.execute('SELECT p.*,r.version,r.content_url FROM play_sessions p JOIN releases r ON r.id=p.release_id WHERE p.id=? AND p.token_hash=?',(session_id,hashlib.sha256(token.encode()).hexdigest())).fetchone()
        if not item or now>=item['expires_at']:raise PermissionError('Session expired')
        restaurant=row(db,'SELECT * FROM restaurants WHERE id=?',(item['restaurant_id'],))
        if status(restaurant,now) not in {'active','grace'}:raise PermissionError('Restaurant unavailable')
        return {'gameId':item['game_id'],'version':item['version'],'contentUrl':item['content_url'],'expiresAt':item['expires_at'],'restaurantId':item['restaurant_id']}
