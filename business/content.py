"""Immutable, same-origin, session-gated Engine build packages."""
import hashlib,mimetypes,os,time,zipfile
from pathlib import Path,PurePosixPath
from .db import atomic,connect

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
    return digest

def asset(db_path,digest,name):
    path=PurePosixPath(name)
    if not name or path.is_absolute() or '..' in path.parts or '\\' in name:raise ValueError('Invalid asset path')
    with connect(db_path) as db:
        item=db.execute('SELECT relative_path FROM content_packages WHERE hash=?',(digest,)).fetchone()
    if not item:raise ValueError('Package unavailable')
    archive=Path(db_path).parent/item['relative_path']
    if not archive.is_file() or hashlib.sha256(archive.read_bytes()).hexdigest()!=digest:raise RuntimeError('Package missing or modified')
    with zipfile.ZipFile(archive) as z:
        try:data=z.read(name)
        except KeyError:raise ValueError('Asset missing') from None
    kind=mimetypes.guess_type(name)[0] or 'application/octet-stream'
    return data,kind+'; charset=utf-8' if kind.startswith(('text/','application/javascript')) else kind
