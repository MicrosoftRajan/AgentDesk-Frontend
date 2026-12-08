import sys, zlib, struct
def load(p):
    d=open(p,'rb').read(); i=8; idat=b''
    while i<len(d):
        n,=struct.unpack('>I',d[i:i+4]); t=d[i+4:i+8]; c=d[i+8:i+8+n]
        if t==b'IHDR': w,h,bd,ct=struct.unpack('>IIBB',c[:10])
        if t==b'IDAT': idat+=c
        i+=12+n
    raw=zlib.decompress(idat); bpp={6:4,2:3}[ct]; st=w*bpp; rows=[]; prev=bytearray(st); o=0
    for y in range(h):
        f=raw[o]; o+=1; line=bytearray(raw[o:o+st]); o+=st
        for x in range(st):
            a=line[x-bpp] if x>=bpp else 0; b=prev[x]; cc=prev[x-bpp] if x>=bpp else 0
            if f==1: line[x]=(line[x]+a)&255
            elif f==2: line[x]=(line[x]+b)&255
            elif f==3: line[x]=(line[x]+(a+b)//2)&255
            elif f==4:
                pa=abs(b-cc); pb=abs(a-cc); pc=abs(a+b-2*cc)
                pr=a if pa<=pb and pa<=pc else (b if pb<=pc else cc); line[x]=(line[x]+pr)&255
        rows.append(line); prev=line
    return w,h,bpp,rows
def report(paths):
  for p in paths:
    w,h,bpp,r=load(p)
    px=lambda x,y: tuple(r[y][x*bpp:x*bpp+bpp])
    print(p.split('/')[-1], w,h,'corner',px(0,0),'centre',px(w//2,int(h*0.62)))

def save(p,w,h,rows):
    def chunk(t,c): return struct.pack('>I',len(c))+t+c+struct.pack('>I',zlib.crc32(t+c)&0xffffffff)
    raw=b''.join(b'\x00'+bytes(r) for r in rows)
    open(p,'wb').write(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))

def matte(white_png, black_png, out):
    w,h,bpp,W=load(white_png); _,_,bpp2,K=load(black_png); rows=[]
    for y in range(h):
        row=bytearray()
        for x in range(w):
            cw=W[y][x*bpp:x*bpp+3]; cb=K[y][x*bpp2:x*bpp2+3]
            a=255-max(0,min(255,round(sum(cw[i]-cb[i] for i in range(3))/3)))
            if a==0: row+=bytes(4); continue
            row+=bytes(min(255,round(cb[i]*255/a)) for i in range(3))+bytes([a])
        rows.append(row)
    save(out,w,h,rows)

if __name__=='__main__':
    if sys.argv[1]=='matte': matte(*sys.argv[2:5])
    else: report(sys.argv[2:])
