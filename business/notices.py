"""Local receipt ledger for exercising the outbox; never transmits messages."""
import json,os,threading
from pathlib import Path
from . import service

class LocalReceiptAdapter:
    def __init__(self,path):
        self.path=Path(path);self.lock=threading.Lock();self.path.parent.mkdir(parents=True,exist_ok=True)
        self.seen=set()
        if self.path.exists():
            for line in self.path.read_text().splitlines():
                if line.strip():self.seen.add(json.loads(line)['dedupeKey'])
    def send(self,item):
        # No contact details or personal answers enter the ledger.
        key=item['dedupe_key']
        with self.lock:
            if key in self.seen:return
            with self.path.open('a',encoding='utf-8') as file:
                file.write(json.dumps({'dedupeKey':key,'kind':item['kind']},sort_keys=True)+'\n')
                file.flush();os.fsync(file.fileno())
            self.seen.add(key)

def simulate(path,ledger,now=None):
    return service.deliver_pending(path,LocalReceiptAdapter(ledger).send,now)
