"""Local password and cookie session authentication. Never embed secrets in QR URLs."""
import hashlib,hmac,secrets,time
from .db import atomic,connect
from .service import ident,row,audit

def password_hash(password):
    if not isinstance(password,str) or len(password)<12 or len(password)>200:raise ValueError('Use at least 12 characters')
    salt=secrets.token_bytes(16)
    digest=hashlib.scrypt(password.encode(),salt=salt,n=2**14,r=8,p=1)
    return salt.hex()+':'+digest.hex()

def verify(password,stored):
    try:
        salt,expected=stored.split(':');digest=hashlib.scrypt(password.encode(),salt=bytes.fromhex(salt),n=2**14,r=8,p=1)
        return hmac.compare_digest(digest,bytes.fromhex(expected))
    except (ValueError,TypeError):return False

def create_user(path,email,password,role='admin',restaurant_id=None,now=None):
    now=time.time() if now is None else now
    if not isinstance(email,str) or '@' not in email or len(email)>254 or role not in {'admin','owner'} or (role=='owner')!=(restaurant_id is not None):raise ValueError('Invalid user')
    uid=ident()
    with atomic(path) as db:
        if restaurant_id:row(db,'SELECT id FROM restaurants WHERE id=?',(restaurant_id,))
        db.execute('INSERT INTO users VALUES (?,?,?,?,?,?)',(uid,email.lower().strip(),password_hash(password),role,restaurant_id,now))
        audit(db,restaurant_id,uid,'user.created',{'role':role},now)
    return uid

def login(path,email,password,now=None):
    now=time.time() if now is None else now
    with atomic(path) as db:
        found=db.execute('SELECT * FROM users WHERE email=?',(str(email).lower().strip(),)).fetchone()
        if not found or not verify(password,found['password_hash']):raise PermissionError('Invalid credentials')
        token=secrets.token_urlsafe(32);csrf=secrets.token_urlsafe(24)
        db.execute('INSERT INTO auth_sessions VALUES (?,?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),csrf,found['id'],now+8*3600))
        return {'token':token,'csrf':csrf,'role':found['role'],'restaurantId':found['restaurant_id'],'userId':found['id']}

def session(path,token,now=None):
    now=time.time() if now is None else now
    if not token:raise PermissionError('Login required')
    with connect(path) as db:
        item=db.execute('SELECT a.csrf,a.expires_at,u.id,u.role,u.restaurant_id,u.email FROM auth_sessions a JOIN users u ON u.id=a.user_id WHERE a.token_hash=?',(hashlib.sha256(token.encode()).hexdigest(),)).fetchone()
        if not item or item['expires_at']<=now:raise PermissionError('Login required')
        return dict(item)

def logout(path,token):
    with atomic(path) as db:db.execute('DELETE FROM auth_sessions WHERE token_hash=?',(hashlib.sha256(token.encode()).hexdigest(),))
