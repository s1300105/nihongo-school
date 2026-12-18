"""Run in the directory holding the approved voice, market videos and tracking CSVs."""
import csv
import json
import math
from functools import lru_cache
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont
from imageio_ffmpeg import get_ffmpeg_exe

ff = get_ffmpeg_exe()
name = sys.argv[1]
a = name == 'arigatou'
length = 19 if a else 20
stem = name + '_v3'
vo = 'kappa_' + stem
track = list(csv.DictReader(open(stem+'_tracking.csv')))
lines = json.loads(Path(vo+'.timeline.json').read_text())['lines']
assert len(track) == length*30
fx = ([(0.44,'splash'),(2,'sparkle'),(5,'pop'),(7.85,'ding'),(11.15,'boing'),(12.41,'splash'),(15.55,'ding'),(17.32,'sparkle')]
      if a else [(0.03,'pop'),(2.68,'boing'),(5.55,'pop'),(8.62,'droop'),(9.55,'ding'),(12.51,'pop'),(13.21,'pop'),(13.76,'ding'),(16.6,'ding'),(18.25,'sparkle')])
Path(stem+'.json').write_text(json.dumps({'sfx':[dict(at=t,kind=k) for t,k in fx]}))
subprocess.run([sys.executable,'make_audio.py',stem+'.json',vo+'.wav',str(length),stem+'_mix.wav','--lufs','-15','--tp','-2'],check=True)
teal,ink,red,white = '#05634F','#173E3A','#C74414','#FFFDF4'
font_path = '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'

@lru_cache(None)
def font(n):
    return ImageFont.truetype(font_path,n)

def label(draw,y,text,size,color=ink,width=900,stroke=0,chip=False,progress=None):
    while font(size).getlength(text)>width:
        size-=1
    f=font(size)
    x0,y0,x1,y1=f.getbbox(text)
    x=round(514-(x0+x1)/2)
    yy=round(y-(y0+y1)/2)
    if chip:
        draw.rounded_rectangle((x-38,y-size*.76,x+x1+38,y+size*.76),size,fill=color)
        color=white
    draw.text((x,yy),text,font=f,fill=color,stroke_width=stroke,stroke_fill=white)
    if progress:
        draw.text((x,yy),text[:progress],font=f,fill=red)

# Start time, situation, spoken text and reading, or two lines of display copy.
cards = ([
 (0,None,'2 ways to say','“Thank you” in Japanese'),
 (2,'With friends  ·  Thanks!','ありがとう！','Arigatou'),
 (5,'To be polite  ·  Thank you!','ありがとうございます！','Arigatou gozaimasu'),
 (8,'Your turn!','ありがとうございます！','Arigatou gozaimasu'),
 (11,'visual','',''),
 (12.7,'Phew! That was close!','ふう…。あぶなかったです！','Fuu… Abunakatta desu!'),
 (15.5,'recap','ありがとう · Thanks','ありがとうございます · Thank you'),
 (17.38,'end','Learn Japanese','with Kappa!')
] if a else [
 (0,None,'“Sorry” means','“Thank you”?!'),
 (2.5,'1   Sorry!','すみません！','Sumimasen'),
 (5.5,'2   Excuse me!','すみませーん！','Sumimaseen!'),
 (8.5,'3   Thanks for the trouble!','あ、すみません！','Ah, sumimasen!'),
 (12.5,None,'How do you call','the shopkeeper?'),
 (14.1,'Excuse me!','すみませーん！','Sumimaseen!'),
 (16.5,None,'When someone goes','out of their way to help.'),
 (18.2,'end','Learn Japanese','with Kappa!')
])

@lru_cache(80)
def title(i,progress):
    start,tag,top,bottom=cards[i]
    layer=Image.new('RGBA',(1080,570))
    d=ImageDraw.Draw(layer)
    if tag == 'visual':
        return layer
    if tag in (None,'end','recap'):
        label(d,144,('nihongo-school' if tag=='end' else 'QUICK REVIEW' if tag=='recap' else 'YOUR TURN' if start==12.5 else '3   Thanks' if start==16.5 else 'nihongo-school'),51 if tag=='end' else 42,teal,chip=True)
        label(d,266,top,108,ink,stroke=9)
        label(d,399,bottom,110,red,stroke=9)
        if tag=='end':
            label(d,510,'Start your adventure  →' if a else 'Sorry  ·  Excuse me  ·  Thanks',46,teal,chip=True)
    else:
        label(d,148,tag,55,teal,chip=True)
        label(d,300,top,138,ink,stroke=10,progress=progress)
        label(d,442,bottom,61,teal,stroke=7)
    return layer

def compose(img,n):
    t=n/30
    i=max(j for j,row in enumerate(cards) if row[0]<=t)
    start,tag,top,bottom=cards[i]
    dt=t-start
    spoken=next((l for l in lines if l['say']==top and l['start']<=t<=l['end']+.24),None)
    progress=0
    if spoken:
        for w in spoken['words']:
            pos=top.find(w['text'])
            if pos>=0 and t>=w['start']:
                progress=pos+min(len(w['text']),1+int(len(w['text'])*(t-w['start'])/max(.01,w['end']-w['start'])))
    z=1+.085*sum(math.sin(math.pi*(t-b)/(e-b))**2 for b,e in ([(2,5),(8,11),(11,12.7)] if a else [(2.5,5.5),(8.5,12.5),(14.1,16.5)]) if b<t<e)
    if z>1:
        dx,dy=500*(1-1/z),1120*(1-1/z)
        img=img.resize((1080,1920),getattr(Image,'Resampling',Image).BILINEAR,box=(dx,dy,dx+1080/z,dy+1920/z))
    layer=title(i,progress)
    img.paste(layer,(0,int(16*(1-min(dt/.16,1))**2) if i else 0),layer)
    d=ImageDraw.Draw(img)
    if not a and 12.5<=t<14.1:
        d.rounded_rectangle((245,503,783,524),10,fill=white)
        d.rounded_rectangle((250,507,260+int(515*(1-dt/1.6)),520),6,fill=teal)
    if a and (t<1.95 or 11.15<=t<12.7):
        u=min(1,t/.54) if t<2 else (t-11.15)/1.55
        arc=math.sin(math.pi*u/2) if t<2 else 4*u*(1-u)
        row=track[n]
        x=500+(float(row['dish_x_px'])-500)*z
        y=1120+(float(row['dish_y_px'])-1120)*z
        for offset,h,r in [(169,240,39),(233,163,19),(98,206,13)]:
            cx,cy=x+offset*arc,y-h*arc
            r*=min(1,arc*5)
            if r<3:continue
            d.ellipse((cx-r,cy-r*1.22,cx+r,cy+r*1.22),fill='#39BCE6',outline=white,width=max(2,int(r/8)))
            d.ellipse((cx-r*.52,cy-r*.75,cx-r*.07,cy-r*.15),fill=white)
    return img

reader=subprocess.Popen([ff,'-loglevel','error','-i',stem+'_market.mp4','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=subprocess.PIPE)
writer=subprocess.Popen([ff,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','30','-i','-','-i',stem+'_mix.wav','-vf','scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-preset','veryfast','-crf','16','-threads','6','-c:a','aac','-b:a','192k','-movflags','+faststart','kappa_'+name+'_short_v3.mp4'],stdin=subprocess.PIPE)
for n in range(length*30):
    frame=Image.frombytes('RGB',(1080,1920),reader.stdout.read(1080*1920*3))
    writer.stdin.write(compose(frame,n).tobytes())
writer.stdin.close()
assert not reader.wait() and not writer.wait()
