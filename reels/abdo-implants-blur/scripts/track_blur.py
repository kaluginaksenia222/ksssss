import cv2, json, numpy as np
cap=cv2.VideoCapture('dec.mov'); frames=[]
while True:
    ok,f=cap.read()
    if not ok: break
    frames.append(cv2.cvtColor(f,cv2.COLOR_BGR2GRAY))
N=len(frames)
SHOTS=[(0,137,[(330,838),(838,832)]),(137,290,[(225,175),(895,212)]),(290,348,[(178,380),(460,312)]),(457,525,[(622,405),(510,375)]),(525,N,[(755,675)])]
P=50; R=45
res={}
for a,b,pts in SHOTS:
    tracks=[]
    for (x,y) in pts:
        tr=[]; tpl=frames[a][y-P:y+P,x-P:x+P].astype(np.float32)
        for i in range(a,b):
            g=frames[i]
            x0,y0=max(0,x-P-R),max(0,y-P-R); x1,y1=min(1080,x+P+R),min(1920,y+P+R)
            win=g[y0:y1,x0:x1].astype(np.float32)
            if win.shape[0]<2*P+1 or win.shape[1]<2*P+1: tr.append((x,y,0)); continue
            m=cv2.matchTemplate(win,tpl,cv2.TM_CCOEFF_NORMED); _,sc,_,loc=cv2.minMaxLoc(m)
            nx,ny=x0+loc[0]+P,y0+loc[1]+P
            if sc>0.5:
                x,y=nx,ny
                if x-P>=0 and y-P>=0 and x+P<=1080 and y+P<=1920:
                    tpl=0.85*tpl+0.15*g[y-P:y+P,x-P:x+P].astype(np.float32)
            tr.append((x,y,round(float(sc),2)))
        tracks.append(tr)
    res[a]=tracks
    for k in range(0,b-a,8):
        print('%.2f'%((a+k)/30), [t[k] for t in tracks])
json.dump({str(k):v for k,v in res.items()},open('tracks.json','w'))
