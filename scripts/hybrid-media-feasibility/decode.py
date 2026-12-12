import json,subprocess,sys
# Usage: decode.py <video> [width] [height]
# Reads every decoded frame as RGB and reads 8 frame-code blocks (bit k of the source frame index).
path=sys.argv[1]; w=int(sys.argv[2]) if len(sys.argv)>2 else 640; h=int(sys.argv[3]) if len(sys.argv)>3 else 360
cmd=['ffmpeg','-v','error','-i',path,'-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-']
raw=subprocess.run(cmd,capture_output=True,check=True).stdout
fs=w*h*3; n=len(raw)//fs; out=[]
# Source fixtures use 48-px blocks on a 640-px-wide frame; scale block centres to this frame's width.
sx=w/640.0; sy=h/360.0
for f in range(n):
    base=f*fs
    px=lambda x,y: raw[base+(int(y)*w+int(x))*3:base+(int(y)*w+int(x))*3+3]
    rgb=px(w/2,h*0.9)  # bottom-centre pixel: solid colour for still pictures
    code=0; ok=True
    for k in range(8):
        cx=(k*48+24)*sx; cy=24*sy
        r,g,b=px(cx,cy)
        if r>127: code|=1<<k
        if not (r<60 or r>195): ok=False
    if ok:
        out.append(code)
    else:
        out.append({'rgb':list(rgb)})
print(json.dumps(out))
