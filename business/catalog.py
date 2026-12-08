"""Local versioned releases, weekly deterministic rotation and roulette eligibility."""
import hashlib,secrets,time,sqlite3,math
from datetime import datetime
from zoneinfo import ZoneInfo
from .db import atomic,connect
from .service import ident,audit,row,status,EVENT_TYPES
ZONE=ZoneInfo('America/Monterrey')
CATEGORIES={'escape','microescape','misterio','citas','camaraderia','verdad_reto','familia','clasicos'}

def create_game(path,game,actor,now=None):
    now=time.time() if now is None else now
    keys=['id','title','category','minPlayers','maxPlayers','minMinutes','maxMinutes']
    if (not all(k in game for k in keys) or not isinstance(game['id'],str) or not 2<=len(game['id'])<=40 or not game['id'].replace('-','').isalnum()
        or not isinstance(game['title'],str) or not 2<=len(game['title'])<=100 or game['category'] not in CATEGORIES
        or any(type(game[k]) is not int for k in keys[3:]) or not 1<=game['minPlayers']<=game['maxPlayers']<=20
        or not 1<=game['minMinutes']<=game['maxMinutes']<=120):raise ValueError('Invalid game')
    with atomic(path) as db:
        try:db.execute('INSERT INTO games VALUES (?,?,?,?,?,?,?,1)',tuple(game[k] for k in keys))
        except sqlite3.IntegrityError:raise ValueError('Game ID already exists') from None
        audit(db,None,actor,'game.created',{'id':game['id']},now)
    return game['id']

def release(path,game_id,version,url,starts_at,actor,now=None,content_hash=None):
    now=time.time() if now is None else now
    if (not isinstance(version,str) or not 1<=len(version)<=40 or not isinstance(starts_at,(int,float)) or not math.isfinite(starts_at)
        or (not content_hash and (not isinstance(url,str) or not url.startswith('/engine/v3/?case=')))):raise ValueError('Invalid release')
    rid=ident()
    with atomic(path) as db:
        row(db,'SELECT id FROM games WHERE id=?',(game_id,))
        if content_hash:row(db,'SELECT hash FROM content_packages WHERE hash=?',(content_hash,))
        try:db.execute('INSERT INTO releases(id,game_id,version,content_url,starts_at,ends_at,status,created_at,content_hash) VALUES (?,?,?,?,?,NULL,?,?,?)',(rid,game_id,version,url or '',starts_at,'scheduled',now,content_hash))
        except sqlite3.IntegrityError:raise ValueError('Version already exists') from None
        audit(db,None,actor,'catalog.release',{'gameId':game_id,'version':version,'startsAt':starts_at},now)
    return rid

def rollback(path,release_id,actor,now=None):
    now=time.time() if now is None else now
    with atomic(path) as db:
        item=row(db,'SELECT * FROM releases WHERE id=?',(release_id,))
        db.execute("UPDATE releases SET status='rolled_back' WHERE id=?",(release_id,))
        audit(db,None,actor,'catalog.rollback',{'releaseId':release_id,'version':item['version']},now)

def releases(path,limit=50,offset=0):
    if not 1<=limit<=100 or offset<0:raise ValueError('Invalid page')
    with connect(path) as db:return {'items':[dict(r) for r in db.execute('SELECT r.*,g.title FROM releases r JOIN games g ON g.id=r.game_id ORDER BY r.starts_at DESC,r.id LIMIT ? OFFSET ?',(limit,offset))],
                                  'total':db.execute('SELECT COUNT(*) FROM releases').fetchone()[0]}

def preferences(path,restaurant_id):
    with connect(path) as db:
        row(db,'SELECT id FROM restaurants WHERE id=?',(restaurant_id,))
        return [dict(r) for r in db.execute('SELECT g.id,g.title,g.category,COALESCE(p.enabled,1) enabled FROM games g LEFT JOIN restaurant_games p ON p.game_id=g.id AND p.restaurant_id=? ORDER BY g.title',(restaurant_id,))]

def set_game_enabled(path,restaurant_id,game_id,enabled,actor,now=None):
    now=time.time() if now is None else now
    with atomic(path) as db:
        row(db,'SELECT id FROM restaurants WHERE id=?',(restaurant_id,));row(db,'SELECT id FROM games WHERE id=?',(game_id,))
        db.execute('INSERT INTO restaurant_games VALUES (?,?,?) ON CONFLICT(restaurant_id,game_id) DO UPDATE SET enabled=excluded.enabled',(restaurant_id,game_id,int(bool(enabled))))
        audit(db,restaurant_id,actor,'catalog.preference',{'gameId':game_id,'enabled':bool(enabled)},now)

def eligible(path,restaurant_id,now=None,category=None,players=None,max_minutes=None,rotation=True,require_package=False):
    now=time.time() if now is None else now
    if category is not None and category not in CATEGORIES or players is not None and (type(players) is not int or not 1<=players<=20) or max_minutes is not None and (type(max_minutes) is not int or not 1<=max_minutes<=120):raise ValueError('Invalid game filters')
    with connect(path) as db:
        restaurant=row(db,'SELECT * FROM restaurants WHERE id=?',(restaurant_id,))
        if status(restaurant,now) not in {'active','grace'}:return []
        query='''SELECT g.*, rel.id release_id,rel.version,rel.content_url,rel.content_hash FROM games g JOIN releases rel ON rel.id=(
            SELECT r.id FROM releases r WHERE r.game_id=g.id AND r.status='scheduled' AND r.starts_at<=? AND (r.ends_at IS NULL OR r.ends_at>?) ORDER BY r.starts_at DESC,r.created_at DESC LIMIT 1)
            LEFT JOIN restaurant_games pref ON pref.restaurant_id=? AND pref.game_id=g.id
            WHERE g.enabled=1 AND COALESCE(pref.enabled,1)=1'''
        games=[dict(r) for r in db.execute(query,(now,now,restaurant_id))]
    games=[g for g in games if (not require_package or g['content_hash']) and (not category or g['category']==category) and (not players or g['min_players']<=players<=g['max_players']) and (not max_minutes or g['max_minutes']<=max_minutes)]
    week=datetime.fromtimestamp(now,ZONE).strftime('%G-W%V')
    games.sort(key=lambda g:hashlib.sha256(f"{restaurant_id}:{week}:{g['id']}".encode()).hexdigest())
    return games[:3] if rotation else games

def roulette(path,restaurant_id,now=None,require_package=False,**filters):
    candidates=eligible(path,restaurant_id,now,rotation=False,require_package=require_package,**filters)
    if not candidates:raise ValueError('No eligible games')
    choice=secrets.choice(candidates)
    with atomic(path) as db:
        restaurant=row(db,'SELECT * FROM restaurants WHERE id=?',(restaurant_id,))
        if status(restaurant,time.time() if now is None else now) not in {'active','grace'}:raise PermissionError('Subscription unavailable')
        db.execute('INSERT INTO roulette_counts VALUES (?,?,1) ON CONFLICT(restaurant_id,game_id) DO UPDATE SET total=total+1',(restaurant_id,choice['id']))
        db.execute('INSERT INTO roulette_events VALUES (?,?,?,?)',(ident(),restaurant_id,choice['id'],time.time() if now is None else now))
    return choice
