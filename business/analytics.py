"""Minimal aggregate analytics: no free text or intimate answers."""
import time
from .db import atomic,connect
from .service import EVENT_TYPES,row

def record(path,restaurant_id,session_id,token_hash,events,now=None):
    now=time.time() if now is None else now
    if not isinstance(events,list) or not 1<=len(events)<=50:raise ValueError('Invalid event batch')
    with atomic(path) as db:
        session=row(db,'SELECT * FROM play_sessions WHERE id=? AND restaurant_id=? AND token_hash=?',(session_id,restaurant_id,token_hash))
        if now>=session['expires_at']:raise PermissionError('Session expired')
        count=0
        for e in events:
            if not isinstance(e,dict) or set(e)-{'id','type','difficulty','activeSeconds','at'} or not isinstance(e.get('id'),str) or not 8<=len(e['id'])<=80 or e.get('type') not in EVENT_TYPES or not isinstance(e.get('at'),(int,float)) or abs(now-e['at'])>86400:raise ValueError('Invalid event')
            difficulty=e.get('difficulty')
            if difficulty is not None and difficulty not in {'casual','normal','expert'}:raise ValueError('Invalid difficulty')
            duration=e.get('activeSeconds')
            if duration is not None and (not isinstance(duration,(int,float)) or not 0<=duration<=7200):raise ValueError('Invalid duration')
            count+=db.execute('INSERT OR IGNORE INTO events VALUES (?,?,?,?,?,?,?,?)',(e['id'],restaurant_id,session_id,session['game_id'],e['type'],difficulty,duration,e['at'])).rowcount
        return count

def stats(path,restaurant_id=None):
    with connect(path) as db:
        where='WHERE restaurant_id=?' if restaurant_id else ''
        args=(restaurant_id,) if restaurant_id else ()
        events=[dict(r) for r in db.execute(f'SELECT game_id,type,difficulty,COUNT(*) count,ROUND(AVG(active_seconds),1) mean_seconds FROM events {where} GROUP BY game_id,type,difficulty ORDER BY game_id,type',args)]
        sessions=db.execute(f'SELECT COUNT(*) FROM play_sessions {where}',args).fetchone()[0]
        payments=db.execute(f'SELECT COUNT(*),COALESCE(SUM(amount),0) FROM payments {where}',args).fetchone()
        roulette=db.execute(f'SELECT COALESCE(SUM(total),0) FROM roulette_counts {where}',args).fetchone()[0]
        return {'sessions':sessions,'rouletteUses':roulette,'paymentCount':payments[0],'recordedMXNCents':payments[1],'events':events}
