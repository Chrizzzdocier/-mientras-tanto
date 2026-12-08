"""Minimal aggregate analytics: no free text or intimate answers."""
import time,math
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
            existing=db.execute('SELECT session_id,type,difficulty,active_seconds,at FROM events WHERE id=?',(e['id'],)).fetchone()
            if existing:
                if (existing['session_id']!=session_id or existing['type']!=e['type'] or existing['difficulty']!=difficulty
                    or existing['active_seconds']!=duration or existing['at']!=e['at']):raise ValueError('Event ID conflict')
                continue
            if e['type']=='game_completed' and db.execute("SELECT 1 FROM events WHERE session_id=? AND type='game_completed'",(session_id,)).fetchone():continue
            count+=db.execute('INSERT OR IGNORE INTO events VALUES (?,?,?,?,?,?,?,?)',(e['id'],restaurant_id,session_id,session['game_id'],e['type'],difficulty,duration,e['at'])).rowcount
        return count

def stats(path,restaurant_id=None,since=None,until=None,now=None):
    now=time.time() if now is None else now
    if (since is not None and (not isinstance(since,(int,float)) or not math.isfinite(since))
        or until is not None and (not isinstance(until,(int,float)) or not math.isfinite(until))
        or since is not None and until is not None and since>until):raise ValueError('Invalid dates')
    with connect(path) as db:
        def clause(alias,field):
            predicates=[];args=[]
            if restaurant_id:predicates.append(f'{alias}.restaurant_id=?');args.append(restaurant_id)
            if since is not None:predicates.append(f'{alias}.{field}>=?');args.append(since)
            if until is not None:predicates.append(f'{alias}.{field}<?');args.append(until)
            return (' WHERE '+' AND '.join(predicates) if predicates else ''),args
        where,args=clause('e','at')
        events=[dict(r) for r in db.execute(f'''SELECT e.game_id,g.category,e.type,e.difficulty,COUNT(*) count,ROUND(AVG(e.active_seconds),1) mean_seconds
            FROM events e JOIN games g ON g.id=e.game_id {where} GROUP BY e.game_id,g.category,e.type,e.difficulty ORDER BY e.game_id,e.type''',args)]
        where,args=clause('p','started_at')
        sessions=db.execute(f'SELECT COUNT(*) FROM play_sessions p {where}',args).fetchone()[0]
        completed=db.execute(f'''SELECT COUNT(DISTINCT p.id) FROM play_sessions p JOIN events e ON e.session_id=p.id AND e.type='game_completed' {where}''',args).fetchone()[0]
        expired=db.execute(f'''SELECT COUNT(*) FROM play_sessions p {where+(' AND ' if where else ' WHERE ')} p.expires_at<? AND NOT EXISTS (SELECT 1 FROM events e WHERE e.session_id=p.id AND e.type='game_completed')''',(*args,now)).fetchone()[0]
        where,args=clause('p','recorded_at')
        payments=db.execute(f'SELECT COUNT(*),COALESCE(SUM(p.amount),0) FROM payments p {where}',args).fetchone()
        net_where=where+(' AND ' if where else ' WHERE ')+'v.payment_id IS NULL'
        net=db.execute(f'SELECT COALESCE(SUM(p.amount),0) FROM payments p LEFT JOIN payment_reversals v ON v.payment_id=p.id {net_where}',args).fetchone()[0]
        where,args=clause('r','at')
        roulette=db.execute(f'SELECT COUNT(*) FROM roulette_events r {where}',args).fetchone()[0]
        where,args=clause('p','started_at')
        games=[dict(r) for r in db.execute(f'''SELECT p.game_id,g.category,COUNT(*) starts,
            SUM(CASE WHEN EXISTS(SELECT 1 FROM events e WHERE e.session_id=p.id AND e.type='game_completed') THEN 1 ELSE 0 END) completions
            FROM play_sessions p JOIN games g ON g.id=p.game_id {where} GROUP BY p.game_id,g.category ORDER BY starts DESC''',args)]
        pref_where='WHERE pref.restaurant_id=?' if restaurant_id else ''
        preferences=[dict(r) for r in db.execute(f'''SELECT g.category,pref.enabled,COUNT(*) count FROM restaurant_games pref
            JOIN games g ON g.id=pref.game_id {pref_where} GROUP BY g.category,pref.enabled''',(restaurant_id,) if restaurant_id else ())]
        return {'sessions':sessions,'completedSessions':completed,'unconfirmedExpired':expired,'rouletteUses':roulette,'paymentCount':payments[0],'recordedMXNCents':payments[1],'netMXNCents':net,'games':games,'preferences':preferences,'events':events}

def purge_old_events(path,days,now=None):
    if type(days) is not int or not 7<=days<=3650:raise ValueError('Invalid retention days')
    now=time.time() if now is None else now
    with atomic(path) as db:
        count=db.execute('DELETE FROM events WHERE at<?',(now-days*86400,)).rowcount
        db.execute('DELETE FROM roulette_events WHERE at<?',(now-days*86400,))
        db.execute('DELETE FROM auth_sessions WHERE expires_at<?',(now,))
        return count
