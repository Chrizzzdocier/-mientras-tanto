"""QR output from the vendored BSD qrcode encoder, rendered without Pillow."""
import struct,zlib,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent/'vendor'))
import qrcode

def matrix(data):
    qr=qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M,box_size=1,border=4)
    qr.add_data(data);qr.make(fit=True)
    return qr.get_matrix()

def svg(data,scale=8):
    cells=matrix(data);n=len(cells);blocks=''.join(f'<path d="M{x} {y}h1v1h-1z"/>' for y,row in enumerate(cells) for x,on in enumerate(row) if on)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" width="{n*scale}" height="{n*scale}" role="img" aria-label="Código QR del establecimiento"><rect width="{n}" height="{n}" fill="white"/><g fill="#15292d">{blocks}</g></svg>'.encode()

def png(data,scale=8):
    cells=matrix(data);n=len(cells)*scale
    raw=bytearray()
    for row in cells:
        pixels=bytes(color for on in row for color in ([0 if on else 255]*scale))
        for _ in range(scale):raw.extend(b'\0');raw.extend(pixels)
    def chunk(kind,payload):return struct.pack('>I',len(payload))+kind+payload+struct.pack('>I',zlib.crc32(kind+payload)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,0,0,0,0))+chunk(b'IDAT',zlib.compress(bytes(raw),9))+chunk(b'IEND',b'')
