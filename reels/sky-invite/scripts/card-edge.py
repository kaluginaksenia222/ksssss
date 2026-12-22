# Верхний край пригласительного по кадрам: слово вытягивается из-за карточки.
# python3 scripts/card-edge.py public/source.mp4 <первый кадр> <сколько> > src/card-edge.ts
import cv2,numpy as np,sys
src,a,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
c=cv2.VideoCapture(src); [c.grab() for _ in range(a)]
xs=np.r_[130:350:6,440:690:6,760:800:6]; L=[];prev=None
for i in range(n):
    ok,f=c.read(); g=cv2.GaussianBlur(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY),(5,9),0).astype(float)
    pts=[]
    for x in xs:
        lo,hi=(650,1000) if prev is None else (int(prev[0]*x+prev[1])-45,int(prev[0]*x+prev[1])+45)
        col=g[lo-8:hi+8,x]; d=col[:-16]-col[16:]; pts.append((x,lo+d.argmax()))
    p=np.array(pts,float); best=None
    for u in range(0,len(p)):
        for v in range(u+8,len(p),3):
            k=(p[v,1]-p[u,1])/(p[v,0]-p[u,0]); b=p[u,1]-k*p[u,0]
            if not -.1<k<.35: continue
            s=(abs(p[:,1]-k*p[:,0]-b)<5)
            if best is None or s.sum()>best.sum(): best=s
    k,b=np.polyfit(p[best,0],p[best,1],1); prev=(k,b); L.append((k,b,best.mean()))
k=np.array([l[0] for l in L]);b=np.array([l[1] for l in L])
print('// Собрано scripts/card-edge.py: y = k·x + b для каждого кадра\nexport const CARD_EDGE: [number, number][] = [')
print('\n'.join(f'  [{u:.4f}, {v:.1f}],' for u,v in zip(k,b))+'\n];')
print('доля точек на линии, мин.:',min(l[2] for l in L),file=sys.stderr)
