"""Local versioned releases, weekly deterministic rotation and roulette eligibility."""
import hashlib,secrets,time
from datetime import datetime
from zoneinfo import ZoneInfo
from .db import atomic,connect
from .service import ident,audit,row,status,EVENT_TYPES
ZONE=ZoneInfo('America/Monterrey')

def create_game(path,game,actor,now=None):
    now=time.time() if now is None else now
    keys=['id','title','category','minPlayers','maxPlayers','minMinutes','maxMinutes']
    if not all(k in game for k in keys) or not game['id'].replace('-','').isalnum() or not 1<=game['minPlayers']<=game['maxPlayers']<=20 or not 1<=game['minMinutes']<=game['maxMinutes']<=120:raise ValueError('Invalid game')
    with atomic(path) as db:
        db.execute('INSERT INTO games VALUES (?,?,?,?,?,?,?,1)',tuple(game[k] for k in keys))
        audit(db,None,actor,'game.created',{'id':game['id']},now)
    return game['id']

def release(path,game_id,version,url,starts_at,actor,now=None):
    now=time.time() if now is None else now
    if not isinstance(version,str) or not 1<=len(version)<=40 or not isinstance(url,str) or not url.startswith('/engine/v3/?case=') or not isinstance(starts_at,(int,float)):raise ValueError('Invalid release')
    rid=ident()
    with atomic(path) as db:
        row(db,'SELECT id FROM games WHERE id=?',(game_id,))
        db.execute('INSERT INTO releases(id,game_id,version,content_url,starts_at,ends_at,status,created_at) VALUES (?,?,?,?,?,NULL,?,?)',(rid,game_id,version,url,starts_at,'scheduled',now))
        audit(db,None,actor,'catalog.release',{'gameId':game_id,'version':version,'startsAt':starts_at},now)
    return rid

def rollback(path,release_id,actor,now=None):
    now=time.time() if now is None else now
    with atomic(path) as db:
        item=row(db,'SELECT * FROM releases WHERE id=?',(release_id,))
        db.execute("UPDATE releases SET status='rolled_back' WHERE id=?",(release_id,))
        audit(db,None,actor,'catalog.rollback',{'releaseId':release_id,'version':item['version']},now)

def releases(path):
    with connect(path) as db:return [dict(r) for r in db.execute('SELECT r.*,g.title FROM releases r JOIN games g ON g.id=r.game_id ORDER BY r.starts_at DESC LIMIT 100')]

def set_game_enabled(path,restaurant_id,game_id,enabled,actor,now=None):
    now=time.time() if now is None else now
    with atomic(path) as db:
        row(db,'SELECT id FROM restaurants WHERE id=?',(restaurant_id,));row(db,'SELECT id FROM games WHERE id=?',(game_id,))
        db.execute('INSERT INTO restaurant_games VALUES (?,?,?) ON CONFLICT(restaurant_id,game_id) DO UPDATE SET enabled=excluded.enabled',(restaurant_id,game_id,int(bool(enabled))))
        audit(db,restaurant_id,actor,'catalog.preference',{'gameId':game_id,'enabled':bool(enabled)},now)

def eligible(path,restaurant_id,now=None,category=None,players=None,max_minutes=None,rotation=True):
    now=time.time() if now is None else now
    with connect(path) as db:
        restaurant=row(db,'SELECT * FROM restaurants WHERE id=?',(restaurant_id,))
        if status(restaurant,now) not in {'active','grace'}:return []
        query='''SELECT g.*, rel.id release_id,rel.version,rel.content_url FROM games g JOIN releases rel ON rel.id=(
            SELECT r.id FROM releases r WHERE r.game_id=g.id AND r.status='scheduled' AND r.starts_at<=? AND (r.ends_at IS NULL OR r.ends_at>?) ORDER BY r.starts_at DESC,r.created_at DESC LIMIT 1)
            LEFT JOIN restaurant_games pref ON pref.restaurant_id=? AND pref.game_id=g.id
            WHERE g.enabled=1 AND COALESCE(pref.enabled,1)=1'''
        games=[dict(r) for r in db.execute(query,(now,now,restaurant_id))]
    games=[g for g in games if (not category or g['category']==category) and (not players or g['min_players']<=players<=g['max_players']) and (not max_minutes or g['max_minutes']<=max_minutes)]
    week=datetime.fromtimestamp(now,ZONE).strftime('%G-W%V')
    games.sort(key=lambda g:hashlib.sha256(f"{restaurant_id}:{week}:{g['id']}".encode()).hexdigest())
    return games[:3] if rotation else games

def roulette(path,restaurant_id,now=None,**filters):
    candidates=eligible(path,restaurant_id,now,**filters)
    if not candidates:raise ValueError('No eligible games')
    choice=secrets.choice(candidates)
    with atomic(path) as db:
        restaurant=row(db,'SELECT * FROM restaurants WHERE id=?',(restaurant_id,))
        if status(restaurant,time.time() if now is None else now) not in {'active','grace'}:raise PermissionError('Subscription unavailable')
        db.execute('INSERT INTO roulette_counts VALUES (?,?,1) ON CONFLICT(restaurant_id,game_id) DO UPDATE SET total=total+1',(restaurant_id,choice['id']))
    return choice
