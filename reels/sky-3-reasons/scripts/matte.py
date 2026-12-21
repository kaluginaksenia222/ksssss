# Маска героини для слов «за головой» (RobustVideoMatting, на процессоре ~0,35–0,7 с на кадр).
# Модель: github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx
# pip install onnxruntime numpy
# python3 matte.py <исходник 1080x1920 30 fps> <rvm.onnx> <папка> <имя сцены> <кадр от> <кадр до>
# Затем сжать в webm с прозрачностью:
# ffmpeg -i fg_A.mkv -c:v libvpx-vp9 -pix_fmt yuva420p -crf 16 -b:v 0 -deadline realtime -cpu-used 5 -g 15 -auto-alt-ref 0 \
#   -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuva420p" fg_A.webm
# В конце печатает (секунда, верх головы, левый и правый край) — по ним ставить высоту слова.
import onnxruntime as ort, numpy as np, subprocess, sys, time
src,model,out,name,a,b=*sys.argv[1:5],int(sys.argv[5]),int(sys.argv[6])
so=ort.SessionOptions(); so.intra_op_num_threads=1
m=ort.InferenceSession(model,so,providers=['CPUExecutionProvider'])
W,H=1080,1920
r=subprocess.Popen(['ffmpeg','-v','error','-ss',str(max(0,a/30-0.001)),'-i',src,'-frames:v',str(b-a),'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
w=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1080x1920','-r','30','-i','-','-c:v','ffv1','-pix_fmt','bgra',f'{out}/fg_{name}.mkv'],stdin=subprocess.PIPE)
rec=[np.zeros([1,1,1,1],np.float32)]*4; t0=time.time(); n=0; box=[]
def rd():
    d=r.stdout.read(W*H*3)
    return np.frombuffer(d,np.uint8).reshape(H,W,3) if len(d)==W*H*3 else None
f=rd(); first=f
warm=4
while f is not None:
    x=f.transpose(2,0,1)[None].astype(np.float32)/255
    for k in range(warm if n==0 else 1):
        fgr,pha,*rec=m.run([],{'src':x,'r1i':rec[0],'r2i':rec[1],'r3i':rec[2],'r4i':rec[3],'downsample_ratio':np.array([0.25],np.float32)})
    p=pha[0,0]; g=(fgr[0].transpose(1,2,0)*255).clip(0,255)
    c=np.where(p[...,None]>0.97,f,g).astype(np.uint8)
    w.stdin.write(np.dstack([c,(p*255).round().astype(np.uint8)]).tobytes())
    if n%15==0:
        ys=np.where((p>0.6).sum(1)>30)[0]; top=ys[0] if len(ys) else -1
        xs=np.where(p[top+150]>0.6)[0] if top>=0 else [0]; box.append((round((a+n)/30,1),int(top),int(xs.min()) if len(xs) else 0,int(xs.max()) if len(xs) else 0))
    n+=1; f=rd()
w.stdin.close(); w.wait(); print(name,n,round(time.time()-t0),box)
