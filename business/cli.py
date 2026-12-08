"""Local operator commands. Keep the database and backups out of the web root."""
import argparse,getpass,os,sqlite3,tempfile,time
from pathlib import Path
from . import auth,db,service,content,backup,analytics,notices
from .server import BusinessServer

def main():
    p=argparse.ArgumentParser(description='Mientras Tanto Business · operaciones locales')
    p.add_argument('--db',default='business/local.db')
    sub=p.add_subparsers(dest='command',required=True)
    sub.add_parser('init')
    user=sub.add_parser('user');user.add_argument('--email',required=True);user.add_argument('--role',choices=['admin','owner'],default='admin');user.add_argument('--restaurant')
    serve=sub.add_parser('serve');serve.add_argument('--port',type=int,default=8008);serve.add_argument('--base',default='http://127.0.0.1:8008');serve.add_argument('--trusted-proxy',action='store_true');serve.add_argument('--backup-dir')
    verify=sub.add_parser('verify-content')
    simulation=sub.add_parser('simulate-notices');simulation.add_argument('--ledger',required=True)
    imported=sub.add_parser('import-content');imported.add_argument('--zip',required=True)
    purge=sub.add_parser('purge-events');purge.add_argument('--days',type=int,required=True)
    back=sub.add_parser('backup');back.add_argument('--output',required=True)
    snap=sub.add_parser('snapshot');snap.add_argument('--output',required=True)
    recover=sub.add_parser('restore-snapshot');recover.add_argument('--input',required=True);recover.add_argument('--yes',action='store_true')
    restore=sub.add_parser('restore');restore.add_argument('--input',required=True);restore.add_argument('--yes',action='store_true')
    args=p.parse_args();path=Path(args.db)
    if args.command=='init':db.migrate(path);print('Base inicializada:',path)
    elif args.command=='user':
        db.migrate(path);password=getpass.getpass('Contraseña (mínimo 12 caracteres): ')
        auth.create_user(path,args.email,password,args.role,args.restaurant);print('Usuario creado:',args.email)
    elif args.command=='serve':
        app=BusinessServer(('127.0.0.1',args.port),str(path),args.base,trusted_proxy=args.trusted_proxy,backup_dir=args.backup_dir)
        app.start_scheduler();print('Panel local: http://127.0.0.1:'+str(args.port)+'/admin/',flush=True)
        try:app.serve_forever()
        finally:app.server_close()
    elif args.command=='verify-content':
        db.migrate(path);print('Paquetes verificados:',content.verify_packages(path))
    elif args.command=='simulate-notices':
        db.migrate(path);print('Recibos locales:',notices.simulate(path,args.ledger))
    elif args.command=='import-content':
        db.migrate(path);print('SHA-256:',content.import_package(path,args.zip))
    elif args.command=='purge-events':
        print('Eventos eliminados:',analytics.purge_old_events(path,args.days))
    elif args.command=='backup':
        if not path.exists():p.error('Database does not exist')
        db.backup(path,Path(args.output));print('Copia verificada:',args.output)
    elif args.command=='snapshot':
        if not path.exists():p.error('Database does not exist')
        backup.snapshot(path,args.output);print('Paquete verificado:',args.output)
    elif args.command=='restore-snapshot':
        if not args.yes:p.error('Stop the server and use --yes to restore the verified snapshot')
        backup.restore(args.input,path);print('Restauración verificada:',path)
    elif args.command=='restore':
        source=Path(args.input)
        if not source.is_file() or not args.yes:p.error('Stop the server and use --yes to restore an existing backup')
        with sqlite3.connect(source) as check:
            if check.execute('PRAGMA integrity_check').fetchone()[0]!='ok' or check.execute('PRAGMA user_version').fetchone()[0]>db.SCHEMA_VERSION:p.error('Incompatible or corrupt backup')
        path.parent.mkdir(parents=True,exist_ok=True)
        if path.exists():db.backup(path,path.with_name(path.name+'.before-restore-'+str(int(time.time()))))
        with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as temp:staged=Path(temp.name)
        try:
            db.backup(source,staged.with_name(staged.name+'.verified'))
            staged.unlink();staged=staged.with_name(staged.name+'.verified')
            os.replace(staged,path)
            for suffix in ['-wal','-shm']:
                sidecar=Path(str(path)+suffix)
                if sidecar.exists():sidecar.unlink()
            db.migrate(path);print('Base restaurada:',path)
        finally:
            if staged.exists():staged.unlink()
if __name__=='__main__':main()
