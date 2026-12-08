"""Verified, reproducible database + immutable content snapshot."""
import hashlib,json,os,sqlite3,tempfile,zipfile,time,re
from pathlib import Path
from . import db

def snapshot(db_path,output):
    output=Path(output);db_path=Path(db_path)
    if output.exists():raise FileExistsError(output)
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        copy=Path(folder)/'database.sqlite';db.backup(db_path,copy)
        files={'database.sqlite':copy.read_bytes()}
        content=db_path.parent/'content'
        if content.exists():
            for file in sorted(content.glob('*.zip')):
                if hashlib.sha256(file.read_bytes()).hexdigest()!=file.stem:raise RuntimeError('Content checksum mismatch')
                files['content/'+file.name]=file.read_bytes()
        manifest={name:hashlib.sha256(data).hexdigest() for name,data in files.items()}
        staged=output.with_name(output.name+'.tmp-'+str(os.getpid()))
        try:
            with zipfile.ZipFile(staged,'w',compression=zipfile.ZIP_DEFLATED) as z:
                for name,data in sorted(files.items()):z.writestr(name,data)
                z.writestr('manifest.json',json.dumps(manifest,sort_keys=True))
            verify(staged)
            os.replace(staged,output)
        finally:
            if staged.exists():staged.unlink()
    return output

def verify(source):
    if Path(source).stat().st_size>500_000_000:raise ValueError('Backup too large')
    with zipfile.ZipFile(source) as z:
        if z.testzip():raise ValueError('Corrupt backup')
        manifest=json.loads(z.read('manifest.json'))
        if not isinstance(manifest,dict) or len(manifest)>1001 or any(name!='database.sqlite' and not re.fullmatch(r'content/[0-9a-f]{64}\.zip',name) for name in manifest):raise ValueError('Invalid backup manifest')
        if any(z.getinfo(name).file_size>50_000_000 for name in z.namelist()):raise ValueError('Backup entry too large')
        if 'database.sqlite' not in manifest or any(name not in z.namelist() or hashlib.sha256(z.read(name)).hexdigest()!=digest for name,digest in manifest.items()):raise ValueError('Backup checksum mismatch')
        if len(z.namelist())!=len(set(z.namelist())) or set(z.namelist())!=set(manifest)|{'manifest.json'}:raise ValueError('Unexpected backup entry')
        with tempfile.TemporaryDirectory() as folder:
            file=Path(folder)/'db';file.write_bytes(z.read('database.sqlite'))
            with sqlite3.connect(file) as connection:
                if connection.execute('PRAGMA integrity_check').fetchone()[0]!='ok' or connection.execute('PRAGMA user_version').fetchone()[0]>db.SCHEMA_VERSION:raise ValueError('Invalid backup database')
    return manifest

def restore(source,db_path):
    """Offline restore only. Preserve a before-restore snapshot when database exists."""
    manifest=verify(source);db_path=Path(db_path);db_path.parent.mkdir(parents=True,exist_ok=True)
    if db_path.exists():snapshot(db_path,db_path.with_name(db_path.name+'.before-restore-'+str(time.time_ns())+'.zip'))
    with zipfile.ZipFile(source) as z:
        for name in manifest:
            if name.startswith('content/'):
                target=db_path.parent/name;target.parent.mkdir(parents=True,exist_ok=True)
                if target.exists() and hashlib.sha256(target.read_bytes()).hexdigest()!=manifest[name]:raise RuntimeError('Conflicting content package')
                if not target.exists():target.write_bytes(z.read(name))
        temp=db_path.with_name(db_path.name+'.restoring');temp.write_bytes(z.read('database.sqlite'))
        os.replace(temp,db_path)
        for suffix in ('-wal','-shm'):
            sidecar=Path(str(db_path)+suffix)
            if sidecar.exists():sidecar.unlink()
    db.migrate(db_path)
