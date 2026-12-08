"""Immutable, same-origin, session-gated Engine build packages."""
import hashlib,mimetypes,os,time,zipfile,threading
from pathlib import Path,PurePosixPath
from .db import atomic,connect

_lock=threading.RLock()
_verified={}
_VERIFY_SECONDS=300

def verify_packages(db_path):
    """Explicit integrity sweep; also run after import and before snapshots."""
    with connect(db_path) as db:items=db.execute('SELECT hash,relative_path FROM content_packages').fetchall()
    for item in items:
        archive=Path(db_path).parent/item['relative_path']
        if not archive.is_file() or hashlib.sha256(archive.read_bytes()).hexdigest()!=item['hash']:
            raise RuntimeError('Package missing or modified')
        st=archive.stat()
        with _lock:_verified[(str(Path(db_path).resolve()),item['hash'])]=(item['relative_path'],(st.st_dev,st.st_ino,st.st_size,st.st_mtime_ns),time.monotonic())
        with atomic(db_path) as db:db.execute('INSERT INTO content_integrity_checks VALUES (?,?,?) ON CONFLICT(hash) DO UPDATE SET checked_at=excluded.checked_at,result=excluded.result',(item['hash'],time.time(),'ok'))
    return len(items)

def import_package(db_path,archive,now=None):
    now=time.time() if now is None else now;archive=Path(archive)
    if not archive.is_file() or archive.stat().st_size>20_000_000:raise ValueError('Invalid package size')
    data=archive.read_bytes();digest=hashlib.sha256(data).hexdigest()
    with zipfile.ZipFile(archive) as z:
        files=[e for e in z.infolist() if not e.is_dir()]
        if len(files)>1000 or not any(e.filename=='index.html' for e in files):raise ValueError('Root index.html required')
        total=0
        for e in files:
            name=PurePosixPath(e.filename)
            if name.is_absolute() or '..' in name.parts or '\\' in e.filename or e.file_size>5_000_000 or e.flag_bits&1 or ((e.external_attr>>16)&0o170000)==0o120000:raise ValueError('Unsafe package entry')
            total+=e.file_size
        if total>50_000_000:raise ValueError('Package expands too much')
        if len({e.filename for e in files})!=len(files):raise ValueError('Duplicate package entries')
    target=Path(db_path).parent/'content'/f'{digest}.zip';target.parent.mkdir(parents=True,exist_ok=True)
    if not target.exists():
        temp=target.with_suffix('.tmp-'+str(os.getpid()));temp.write_bytes(data)
        if hashlib.sha256(temp.read_bytes()).hexdigest()!=digest:raise RuntimeError('Package checksum mismatch')
        os.replace(temp,target)
    elif hashlib.sha256(target.read_bytes()).hexdigest()!=digest:raise RuntimeError('Existing package was modified')
    with atomic(db_path) as db:db.execute('INSERT OR IGNORE INTO content_packages VALUES (?,?,?,?)',(digest,str(target.relative_to(Path(db_path).parent)),now,len(data)))
    st=target.stat()
    with _lock:_verified[(str(Path(db_path).resolve()),digest)]=(str(target.relative_to(Path(db_path).parent)),(st.st_dev,st.st_ino,st.st_size,st.st_mtime_ns),time.monotonic())
    return digest

def asset(db_path,digest,name):
    path=PurePosixPath(name)
    if not name or path.is_absolute() or '..' in path.parts or '\\' in name:raise ValueError('Invalid asset path')
    key=(str(Path(db_path).resolve()),digest)
    with _lock:cached=_verified.get(key)
    if cached:relative,signature,checked=cached
    else:
        with connect(db_path) as db:item=db.execute('SELECT relative_path FROM content_packages WHERE hash=?',(digest,)).fetchone()
        if not item:raise ValueError('Package unavailable')
        relative=item['relative_path'];signature=None;checked=0
    archive=Path(db_path).parent/relative
    if not archive.is_file():raise RuntimeError('Package missing or modified')
    st=archive.stat();current=(st.st_dev,st.st_ino,st.st_size,st.st_mtime_ns)
    if signature!=current or time.monotonic()-checked>=_VERIFY_SECONDS:
        if hashlib.sha256(archive.read_bytes()).hexdigest()!=digest:raise RuntimeError('Package missing or modified')
        with _lock:_verified[key]=(relative,current,time.monotonic())
    with zipfile.ZipFile(archive) as z:
        try:data=z.read(name)
        except KeyError:raise ValueError('Asset missing') from None
    kind=mimetypes.guess_type(name)[0] or 'application/octet-stream'
    return data,kind+'; charset=utf-8' if kind.startswith(('text/','application/javascript')) else kind
