"""SQLite storage and migration v1. No cloud service is required."""
import sqlite3
from contextlib import contextmanager
from pathlib import Path

SCHEMA_VERSION = 3
class ClosingConnection(sqlite3.Connection):
    def __exit__(self,kind,value,traceback):
        try:return super().__exit__(kind,value,traceback)
        finally:self.close()

SCHEMA = '''
CREATE TABLE IF NOT EXISTS restaurants (
 id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
 contact_email TEXT, paid_until REAL, manual_suspended INTEGER NOT NULL DEFAULT 0,
 cancel_at REAL, cancelled_at REAL, grace_days INTEGER NOT NULL DEFAULT 3,
 reminder_days INTEGER NOT NULL DEFAULT 5, created_at REAL NOT NULL, updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','owner')), restaurant_id TEXT REFERENCES restaurants(id),
 created_at REAL NOT NULL,
 CHECK((role='admin' AND restaurant_id IS NULL) OR (role='owner' AND restaurant_id IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS auth_sessions (
 token_hash TEXT PRIMARY KEY, csrf TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
 id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL REFERENCES restaurants(id), reference TEXT NOT NULL,
 method TEXT NOT NULL CHECK(method IN ('cash','transfer')), amount INTEGER NOT NULL, currency TEXT NOT NULL,
 recorded_at REAL NOT NULL, recorded_by TEXT NOT NULL REFERENCES users(id),
 period_start REAL NOT NULL, period_end REAL NOT NULL,
 UNIQUE(restaurant_id,reference)
);
CREATE TABLE IF NOT EXISTS audit (
 id TEXT PRIMARY KEY, restaurant_id TEXT REFERENCES restaurants(id), actor_id TEXT,
 action TEXT NOT NULL, details TEXT NOT NULL, at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS outbox (
 id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL REFERENCES restaurants(id), kind TEXT NOT NULL,
 dedupe_key TEXT NOT NULL UNIQUE, scheduled_at REAL NOT NULL, created_at REAL NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT
);
CREATE TABLE IF NOT EXISTS games (
 id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL,
 min_players INTEGER NOT NULL, max_players INTEGER NOT NULL,
 min_minutes INTEGER NOT NULL, max_minutes INTEGER NOT NULL, enabled INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS releases (
 id TEXT PRIMARY KEY, game_id TEXT NOT NULL REFERENCES games(id), version TEXT NOT NULL,
 content_url TEXT NOT NULL, starts_at REAL NOT NULL, ends_at REAL, status TEXT NOT NULL DEFAULT 'scheduled',
 created_at REAL NOT NULL, UNIQUE(game_id,version)
);
CREATE TABLE IF NOT EXISTS restaurant_games (
 restaurant_id TEXT NOT NULL REFERENCES restaurants(id), game_id TEXT NOT NULL REFERENCES games(id),
 enabled INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(restaurant_id,game_id)
);
CREATE TABLE IF NOT EXISTS play_sessions (
 id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
 game_id TEXT NOT NULL REFERENCES games(id), release_id TEXT NOT NULL REFERENCES releases(id),
 token_hash TEXT NOT NULL UNIQUE, started_at REAL NOT NULL, expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
 id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
 session_id TEXT NOT NULL REFERENCES play_sessions(id), game_id TEXT NOT NULL REFERENCES games(id),
 type TEXT NOT NULL, difficulty TEXT, active_seconds REAL, at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS roulette_counts (
 restaurant_id TEXT NOT NULL REFERENCES restaurants(id), game_id TEXT NOT NULL REFERENCES games(id),
 total INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(restaurant_id,game_id)
);
CREATE INDEX IF NOT EXISTS idx_restaurant_paid ON restaurants(paid_until);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox(status,scheduled_at);
CREATE INDEX IF NOT EXISTS idx_event_restaurant ON events(restaurant_id,at);
CREATE INDEX IF NOT EXISTS idx_release_schedule ON releases(game_id,starts_at);
'''
MIGRATION_2 = '''
ALTER TABLE restaurants ADD COLUMN suspended_at REAL;
ALTER TABLE restaurants ADD COLUMN security_revoked_at REAL;
ALTER TABLE play_sessions ADD COLUMN last_seen_at REAL;
ALTER TABLE outbox ADD COLUMN lease_until REAL;
ALTER TABLE outbox ADD COLUMN lease_token TEXT;
CREATE TABLE IF NOT EXISTS content_packages (
 hash TEXT PRIMARY KEY, relative_path TEXT NOT NULL UNIQUE, imported_at REAL NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes>0)
);
ALTER TABLE releases ADD COLUMN content_hash TEXT REFERENCES content_packages(hash);
CREATE TABLE IF NOT EXISTS scheduler_errors (
 id INTEGER PRIMARY KEY AUTOINCREMENT, job TEXT NOT NULL, message TEXT NOT NULL, at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS roulette_events (
 id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
 game_id TEXT NOT NULL REFERENCES games(id), at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS payment_reversals (
 payment_id TEXT PRIMARY KEY REFERENCES payments(id), restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
 actor_id TEXT NOT NULL REFERENCES users(id), reason TEXT NOT NULL, at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_session_event_type ON events(session_id,type);
CREATE INDEX IF NOT EXISTS idx_outbox_lease ON outbox(status,lease_until);
'''
MIGRATION_3 = '''
ALTER TABLE restaurants ADD COLUMN notice_consent INTEGER NOT NULL DEFAULT 0 CHECK(notice_consent IN (0,1));
CREATE TABLE IF NOT EXISTS content_integrity_checks (
 hash TEXT PRIMARY KEY REFERENCES content_packages(hash), checked_at REAL NOT NULL, result TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_outbox_restaurant_status ON outbox(restaurant_id,status,scheduled_at);
'''

def connect(path):
    db=sqlite3.connect(str(path),timeout=5,isolation_level=None,factory=ClosingConnection)
    db.row_factory=sqlite3.Row
    db.execute('PRAGMA foreign_keys=ON')
    db.execute('PRAGMA busy_timeout=5000')
    return db

def migrate(path):
    Path(path).parent.mkdir(parents=True,exist_ok=True)
    with connect(path) as db:
        current=db.execute('PRAGMA user_version').fetchone()[0]
        if current>SCHEMA_VERSION:raise RuntimeError('Database schema is newer than this application')
        if current==0:
            try:db.executescript('BEGIN IMMEDIATE;'+SCHEMA+'PRAGMA user_version=1;COMMIT;')
            except Exception:
                db.execute('ROLLBACK');raise
            current=1
        if current==1:
            try:db.executescript('BEGIN IMMEDIATE;'+MIGRATION_2+'PRAGMA user_version=2;COMMIT;')
            except Exception:
                db.execute('ROLLBACK');raise
            current=2
        if current==2:
            try:db.executescript('BEGIN IMMEDIATE;'+MIGRATION_3+'PRAGMA user_version=3;COMMIT;')
            except Exception:
                db.execute('ROLLBACK');raise
        db.execute('PRAGMA journal_mode=WAL')

@contextmanager
def atomic(path):
    db=connect(path)
    try:
        db.execute('BEGIN IMMEDIATE')
        yield db
        db.execute('COMMIT')
    except BaseException:
        db.execute('ROLLBACK')
        raise
    finally:db.close()

def backup(source,target):
    if Path(target).exists():raise FileExistsError(target)
    with connect(source) as src,connect(target) as dst:src.backup(dst)
    with connect(target) as check:
        result=check.execute('PRAGMA integrity_check').fetchone()[0]
        if result!='ok':raise RuntimeError(result)
    return target
