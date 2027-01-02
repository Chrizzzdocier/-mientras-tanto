"""Local calendar arithmetic; timestamps are UTC seconds, boundaries are exclusive."""
import calendar
from datetime import datetime,timedelta,timezone
from zoneinfo import ZoneInfo
ZONE=ZoneInfo('America/Monterrey')

def add_month(timestamp):
    local=datetime.fromtimestamp(timestamp,ZONE)
    year=local.year+(local.month==12)
    month=local.month%12+1
    day=min(local.day,calendar.monthrange(year,month)[1])
    return local.replace(year=year,month=month,day=day).timestamp()

def add_local_days(timestamp,days):
    return (datetime.fromtimestamp(timestamp,ZONE)+timedelta(days=days)).timestamp()

def iso(timestamp):return datetime.fromtimestamp(timestamp,timezone.utc).isoformat() if timestamp is not None else None
