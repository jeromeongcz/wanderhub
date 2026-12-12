# Verifies exported MP4s frame by frame. Usage: verify.py <runs-dir> <fixtures-dir>
# Each output frame is decoded and its 8 code blocks give the source frame index it shows.
import json,subprocess,sys,math,os
from fractions import Fraction as F
RUNS,FX=sys.argv[1],sys.argv[2]
def decode(path,w=1280,h=720):
    out=subprocess.run(['python3',os.path.join(os.path.dirname(__file__),'decode.py'),path,str(w),str(h)],capture_output=True,text=True,check=True).stdout
    return json.loads(out)
def fl(x): return math.floor(x+1e-9)
res={}
a=decode(f'{RUNS}/a24-mixed/result.mp4'); exp=[24+k for k in range(48)]+[255]*24+[fl((F(1,2)+F(j,24))*30) for j in range(48)]+list(range(24))
res['A_24fps_mixed_scenes']={'frames':len(a),'mismatches':sum(1 for k in range(len(exp)) if a[k]!=exp[k])}
b=decode(f'{RUNS}/b30-nonaligned-audio/result.mp4'); exp=[fl((F(5,16)+F(k,30))*24) for k in range(60)]+[fl((F(7,100)+F(j,30))*30) for j in range(45)]+[255]*21
res['B_30fps_nonaligned']={'frames':len(b),'mismatches':sum(1 for k in range(len(exp)) if b[k]!=exp[k])}
e=decode(f'{RUNS}/e30-intra/result.mp4')
res['E_intra_derivative_equals_B']={'identical':e==b}
# Variable frame rate: the source's own timestamps decide which frame is visible (last frame with pts <= t).
src=os.path.join(FX,'vfr30.mp4')
codes=decode(src,640,360)
pts=[F(round(float(x)*90000),90000) for x in  # snap to the 1/90000 timebase so 6-decimal text values stay exact
 subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','frame=pts_time','-of','csv=p=0',src],capture_output=True,text=True,check=True).stdout.split()]
def last_le(t):
    best=None
    for code,p in zip(codes,pts):
        if p<=t: best=code
    return best
d=decode(f'{RUNS}/d30-vfr/result.mp4')
exp=[last_le(F(1,2)+F(k,30)) for k in range(60)]
res['D_vfr_last_frame_by_timestamp']={'frames':len(d),'mismatches':sum(1 for k in range(60) if d[k]!=exp[k])}
print(json.dumps(res,indent=1))
# Audio: the scene voice track starts at 0.5 s; muted video must add no source beeps (1 kHz beep at 0.69 s to 0.79 s of this output).
import struct
raw=subprocess.run(['ffmpeg','-v','error','-i',f'{RUNS}/b30-nonaligned-audio/result.mp4','-vn','-ac','1','-ar','48000','-f','s16le','-'],capture_output=True,check=True).stdout
n=len(raw)//2; s=struct.unpack('<%dh'%n,raw)
def peak(a,b):
    seg=s[int(a*48000):int(b*48000)]; return max((abs(v) for v in seg),default=0)
onset=next((i for i,v in enumerate(s) if abs(v)>2000),None)
print(json.dumps({'audio_onset_seconds':round(onset/48000,4) if onset is not None else None,'peak_0.72_0.78s_source_beep_absent':peak(0.72,0.78)<200},indent=1))
