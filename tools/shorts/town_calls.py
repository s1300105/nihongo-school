"""Render a reviewed call. Inputs and output stay outside the source tree."""
import math
import os
from functools import lru_cache
from pathlib import Path
import subprocess as sp
import sys
import wave

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

root = Path(__file__).resolve().parents[2]
assets = root / "apps/web/public"
work = Path(sys.argv[1]).resolve()
if work.is_relative_to(root):
    raise ValueError("Use a separate output directory")
town = int(sys.argv[2])
preview = "--proof" in sys.argv
ff = [os.environ.get("FFMPEG","ffmpeg"), "-y", "-v","error","-threads","2"]
# Place, caller, hook, lines, pronunciation, gloss, response cue and emphasis.
scripts = {
 1: ("Kappa’s Pond","kitsune",("Wrong number!","You’re not Tanuki."),"もしもし。たぬきさんですか。","Hello? Is this Tanuki?","いいえ。","Iie.","No, it isn’t.","You’re not Tanuki.","いいえ"),
 2: ("Tanuki’s Market","tanuki",("Order 3 apples","in Japanese."),"はい。いくつですか。","Sure. How many?","三つおねがいします。","Mittsu onegaishimasu.","Three, please.","3 apples","三つ"),
 3: ("Inari Shrine Town","tanuki",("You’ll be there","around 10:30."),"何時ごろ来ますか。","Around what time are you coming?","十時半ごろ行きます。","Jūji han goro ikimasu.","I’ll be there around 10:30.","Around 10:30","ごろ"),
 4: ("Tea Hill Village","kitsune",("Say yes to","an evening walk."),"夕方、一緒に散歩に行きませんか。","Would you like to go for a walk together this evening?","はい、行きましょう。","Hai, ikimashō.","Yes, let’s go!","Say yes!","行きましょう"),
 5: ("Night Festival","chochin",("Your favorite part?","The fireworks."),"何がいちばん好きでしたか。","What did you like best?","花火がいちばん好きでした。","Hanabi ga ichiban suki deshita.","I liked the fireworks best.","The fireworks","花火"),
 6: ("The Ferry Landing","kappa",("You have 5 tickets.","Tell Kappa."),"切符はありますか。","Do you have the tickets?","はい、五枚あります。","Hai, gomai arimasu.","Yes, I have five.","5 tickets","五枚"),
 7: ("Hot Spring Town","tanuki",("Kappa ate too much.","Tell Tanuki."),"かっぱさんは大丈夫ですか。","Is Kappa okay?","かっぱさんは食べすぎました。","Kappa-san wa tabesugimashita.","Kappa ate too much.","He ate too much.","すぎ"),
 8: ("Tengu’s Pass","tengu",("Where did it all begin?","Kappa’s village."),"旅行は、どこから始まった？","Where did your journey start?","かっぱさんの村から始まりました。","Kappa-san no mura kara hajimarimashita.","It started in Kappa’s village.","Kappa’s village","から"),
}
place, who, hook, question, gloss, answer, roman, english, cue, word = scripts[town]
pause = 8 if town == 4 else 5.5
reveal = pause+3
end = reveal+7
length = int(end+3.5)
stem = work / ("%02d-%s" % (town,["","pond","market","shrine","tea","festival","ferry","onsen","pass"][town]))
rate = 48000

def mix():
    buf = np.zeros(length*rate)
    def add(a, when):
        k = round(when*rate)
        m = min(len(a), len(buf)-k)
        buf[k:k+m] += a[:m]

    def sample(path, when, level, start=0):
        raw = sp.check_output(ff+["-i",str(path),"-ac","1","-ar",str(rate),"-f","f32le","-"])
        a = np.frombuffer(raw, dtype="<f4")[round(start*rate):]
        active = a[np.abs(a)>.007]
        a = a*level / np.sqrt(np.mean(active**2))
        add(a,when)

    # Trim the previous exchange only, within verified pauses.
    sample(work/f"{town}-0.mp3",2.12,.132,{6:2.60,7:1.48}.get(town,0))
    sample(work/f"{town}-1.mp3",reveal+.04,.132)
    if town == 2:
        sample(work/"2-2.mp3", reveal+3.8,.132)
    sample(assets/"sounds/ring.mp3",0,.049)
    sample(assets/"sounds/sparkle.mp3",end,.034)
    # Quiet pentatonic plucks leave room for the recorded speech.
    notes = [0,2,4,7,9,12,14,16,19]
    def pluck(when, degree, amp, decay):
        t = np.arange(int(rate*2.5))/rate
        phase = 2*math.pi*220*2**(notes[degree]/12)*t
        env = (1-np.exp(-170*t))*np.exp(-t/decay)
        add(amp*env*(np.sin(phase)+.28*np.sin(phase*2.002)+.13*np.sin(phase*3.01)),when)
    for i in range(3):
        pluck(pause+i,5-i,.045,.24)
    for i,k in enumerate([0,3,5,7]):
        pluck(reveal+i*.09,k,.021,.32)
    for i in range(int(length*2)):
        if pause-.7 < i/2 < reveal+.5:
            continue
        pluck(i/2, [0,4,3,5,2,4,1,3][(i+town)%8],.012 if i%2 else .018,.47)
    buf[-rate//2:] *= np.linspace(1,0,rate//2)
    with wave.open(str(stem.with_suffix(".wav")), "wb") as f:
        f.setparams((1,2,rate,0,"NONE",""))
        f.writeframes((np.clip(buf,-.98,.98)*32767).astype("<i2").tobytes())

@lru_cache(None)
def font(kind, size):
    base = "/usr/share/fonts/opentype/"
    name = {"serif":"urw-base35/URWBookman-DemiItalic.otf",
            "sans":"urw-base35/NimbusSans-Bold.otf",
            "jp":"noto/NotoSerifCJK-Black.ttc",
            "kana":"noto/NotoSansCJK-Bold.ttc"}[kind]
    return ImageFont.truetype(base+name, size, index=0)


gold, ivory, dark = "#ffdb76","#fffdf3","#172527"
def label(text, x, y, kind, size, width=850, color=ivory, accent="", align="center"):
    while font(kind,size).getlength(text)>width:
        size-=1
    face = font(kind,size)
    if align=="center":
        x-=face.getlength(text)/2
    draw.text((x+2,y+5),text,font=face,anchor="ls",fill="#101c22",stroke_width=3,stroke_fill="#101c22")
    draw.text((x,y),text,font=face,anchor="ls",fill=color)
    if accent and accent in text:
        draw.text((x+face.getlength(text.split(accent)[0]),y),accent,font=face,anchor="ls",fill=gold)


@lru_cache(None)
def view(num, soft):
    pic = Image.open(work/f"{num}.jpg").convert("RGB")
    if soft:
        pic = pic.filter(ImageFilter.GaussianBlur(6))
    mask = Image.new("L",(1,2240))
    mask.putdata([int(16+155*max(0,1-y/740)+200*min(1,max(0,(y-930)/540))) for y in range(2240)])
    return Image.composite(Image.new("RGB",pic.size,"#07191f"),pic,mask.resize(pic.size))

def decorations(t):
    if town==5:
        for i,(x,y) in enumerate([(217,516),(813,370),(532,550)]):
            u=(t-.61*i)%2.6/1.85
            if not 0<u<1:
                continue
            for a in range(24):
                q=a*math.pi/12
                r=218*math.sqrt(u)
                dx,dy=r*math.cos(q),r*math.sin(q)
                draw.line((x+dx*.82,y+dy*.82+80*u*u,x+dx,y+dy+80*u*u),
                          fill=[gold,"#ff9092","#a1efea"][i],width=max(1,int(7*(1-u))))
    if town==6:
        for i in range(60):
            x=(i*397-180*t)%1080
            y=(i*123+1290*t)%1200
            draw.line((x,y,x-4,y+28),fill="#b5c9ce",width=1)
    if town in (1,4,7,8):
        for j in range(20):
            x=(j*327+60*math.sin(t+j)+20*t)%1080
            y=(j*491-45*t)%1150
            r=2+2*(math.sin(j+t)+1)
            draw.ellipse((x-r,y-r,x+r,y+r),fill=ivory if town!=7 else gold)


apple=Image.open(assets/"words/V0712.webp").convert("RGBA")
def props(t):
    if town==2 and t<end:
        for i in range(3):
            u=min(1,max(0,(t+.16-.18*i)/.28))
            if not u:
                continue
            size=int(163*u*(1+.13*math.sin(math.pi*u)))+1
            icon=apple.resize((size,size),getattr(Image,"Resampling",Image).LANCZOS)
            im.paste(icon,(int(323+i*181-size/2),int(1073-size/2+7*math.sin(t*4+i))),icon)
    if town==3 and t<end:
        x,y=500,1032
        draw.ellipse((x-119,y-119,x+119,y+119),fill=ivory,outline="#b97436",width=9)
        for j in range(12):
            q=math.pi*j/6
            draw.line((x+91*math.sin(q),y-91*math.cos(q),x+101*math.sin(q),y-101*math.cos(q)),fill=dark,width=5)
        for q,r in [(math.pi*1.75,68),(math.pi+.055*math.sin(t*3),85)]:
            draw.line((x,y,x+r*math.sin(q),y-r*math.cos(q)),fill=dark,width=11)
        draw.ellipse((x-10,y-10,x+10,y+10),fill="#da4a2b")
    if town==6 and t<end:
        for i in range(5):
            if t<i*.19:
                continue
            x,y=155+143*i,1020+int(9*math.sin(i+t*3))
            draw.polygon([(x,y),(x+124,y-14),(x+131,y+66),(x+7,y+80)],fill="#fbefd9",outline=gold,width=6)
            for j in [17,38,59]:
                draw.line((x+95,y+j-12,x+95,y+j-2),fill=dark,width=3)
            draw.polygon([(x+15,y+35),(x+77,y+28),(x+68,y+48),(x+26,y+53)],fill="#146876")
            draw.line((x+43,y+5,x+44,y+36),fill=dark,width=5)
    if town==7 and (t<2 or reveal<=t<end):
        for i in range(3):
            x=485+i*13
            y=1080-i*44
            draw.pieslice((x-128,y-82,x+128,y+82),0,180,fill=["#8ebfc8","#932e27","#dde5d9"][i],outline=dark,width=5)
            draw.ellipse((x-127,y-22,x+127,y+22),fill="#fff6dc",outline=dark,width=5)


def captions(t):
    x=496
    if t<2:
        label(hook[0],81,1309,"serif",98,850,ivory,align="left")
        label(hook[1],81,1440,"serif",100,850,gold,align="left")
        return
    if t<pause:
        ja,en=question,gloss
        if town==4:
            if t<4.84:
                ja,en="もしもし、きつねです。","Hi, it’s Kitsune."
            else:
                label("夕方、一緒に散歩に",x,1245,"jp",81)
                label("行きませんか。",x,1352,"jp",84,color=gold)
                label("Would you like to go for a walk",x,1462,"sans",55)
                label("together this evening?",x,1533,"sans",55)
                return
        if town==1 and t<3.52:
            ja,en="もしもし。","Hello?"
        elif town==1:
            ja,en="たぬきさんですか。","Is this Tanuki?"
        label(ja,x,1320,"jp",91,835,ivory,"ごろ" if town==3 else "")
        label(en,x,1445,"sans",65,830,ivory,"Around" if town==3 else "")
        return
    if t<reveal:
        label("Your turn",x,1280,"serif",89,800,gold)
        label(cue,x,1405,"sans",75)
        for i in range(3):
            if t-pause<i+1:
                a=11+4*math.sin(math.pi*((t-pause)%1))
                b=x+60*(i-1)
                draw.ellipse((b-a,1500-a,b+a,1500+a),fill=ivory)
        return
    if t<end:
        elapsed=t-reveal
        if elapsed>=3.8:
            pairs={
             1:("いいえ。","No, it isn’t."),
             2:("三つ、三百円です。","Three for 300 yen."),
             3:("来ます → 行きます","come → go"),
             4:("行きませんか → 行きましょう","Shall we go?  →  Let’s go!"),
             5:("花火です。","The fireworks."),
             6:("五枚","five tickets"),
             7:("食べすぎました。","ate too much"),
             8:("かっぱさんの村から","from Kappa’s village"),
            }
            ja,en=pairs[town]
            if town==1:
                label(ja,x,1318,"jp",127,820,ivory,"い" if elapsed<4.5 else "いい")
            elif town==2:
                label(ja,x,1292,"kana",88,820)
                label("¥300",x,1528,"serif",70,750,gold)
            elif town==4:
                label("行きませんか",x,1222,"jp",79)
                label("行きましょう",x,1340,"jp",86,color=gold)
            else:
                label(ja,x,1310,"jp",104,825,ivory,{3:"行きます",6:"枚",7:"すぎ",8:"から"}.get(town,word))
            label(en,x,1430 if town!=4 else 1460,"sans",67,835)
            return
        if town==8:
            label("かっぱさんの村から",x,1244,"jp",82,830,ivory,"から")
            label("始まりました。",x,1347,"jp",82)
        else:
            label(answer,x,1315,"kana" if town==2 else "jp",112 if town==1 else 93,833,ivory,word)
        if elapsed<2.05:
            if town==8:
                label("Kappa-san no mura kara",x,1446,"serif",56,835)
                label("hajimarimashita.",x,1516,"serif",56,835)
            else:
                label(roman,x,1452,"serif",64,835)
        else:
            label(english,x,1452,"sans",67,835,ivory,"around" if town==3 else "")
    else:
        label("Start your journey with Kappa." if town==8 else "Try the next call in",x,1253,"sans",58)
        label("Kappily",x,1402,"serif",131,840,gold)
        label("Learn Japanese",x,1508,"sans",54)


def who_at(t):
    if town==7 and (t<2 or reveal<=t<end):
        return "kappa","sad"
    if town==8 and (1<=t<2 or t>=end):
        return "kappa","wave"
    if t<2:
        return who, {1:"surprise",5:"fun",8:"mie"}.get(town,"wave")
    if t<pause:
        return who,"idle"
    if t<reveal:
        return who,"think"
    if t<reveal+3.8:
        return who,"idle"
    if t<end:
        return who,{1:"surprise",2:"nod",4:"joy",5:"fun",7:"sad"}.get(town,"nod")
    return who,"joy"


def make_frame(n, fg):
    global im,draw
    t=n/30
    left=round(90+73*math.sin(t*.32+town))
    top=round(155+115*math.cos(.28*t))
    num=1 if town==8 and (1<=t<2 or t>=end) else town
    im=view(num,2<=t<end).crop((left,top,left+1080,top+1920))
    draw=ImageDraw.Draw(im)
    decorations(t)
    # Contact shadow, then the original animated mascot.
    shade=Image.new("L",(890,180))
    ImageDraw.Draw(shade).ellipse((155,60,728,128),fill=120)
    im.paste("#091115",(62,959,952,1139),shade.filter(ImageFilter.GaussianBlur(20)))
    im.paste(fg,(28,288),fg)
    props(t)
    if t<2:
        label("Kappa’s Pond" if num!=town else place,80,225,"serif",57,830,ivory,align="left")
    elif t<pause:
        label("Tengu, the mountain master" if town==8 else who.capitalize(),500,230,"serif",60,850,ivory)
    captions(t)
    return im


def frames():
    n=0
    while n<length*30:
        name,action=who_at(n/30)
        stop=n+1
        while stop<length*30 and who_at(stop/30)==(name,action):
            stop+=1
        src=assets/f"animations/mascot/{name}_{action}.960.mp4"
        args=ff+["-stream_loop","-1","-i",str(src),"-frames:v",str(stop-n),"-threads","1","-f","rawvideo","-pix_fmt","rgb24","-"]
        with sp.Popen(args,stdout=sp.PIPE) as proc:
            while n<stop:
                raw=proc.stdout.read(960*1560*3)
                if not preview or n in picks:
                    frame=Image.frombytes("RGB",(960,1560),raw)
                    alpha=frame.crop((0,780,960,1560)).getchannel("G").point(lambda a:max(0,min(255,round((a-5)*1.042))))
                    fg=ImageChops.darker(frame.crop((0,0,960,780)),alpha.convert("RGB"))
                    yield n,make_frame(n,Image.merge("RGBa",(*fg.split(),alpha)).convert("RGBA"))
                n+=1
        if proc.returncode:
            raise RuntimeError(src)


picks=[round(x*30) for x in [1.35,pause-.55,pause+1,reveal+1,reveal+3,end-1.6,end+1]]
if preview:
    sheet=Image.new("RGB",(7*180,320))
    for i,frame in frames():
        sheet.paste(frame.resize((180,320)),(picks.index(i)*180,0))
    sheet.save(work/f"proof{town}.jpg",quality=93)
else:
    mix()
    args=ff+["-f","rawvideo","-pix_fmt","rgb24","-s","1080x1920","-r","30","-i","-",
             "-i",str(stem.with_suffix(".wav")),"-af","loudnorm=I=-16:TP=-2:LRA=8","-ar","48000",
             "-c:v","libx264","-preset","veryfast","-threads","4","-crf","17","-pix_fmt","yuv420p",
             "-c:a","aac","-b:a","160k","-movflags","+faststart",str(stem.with_suffix(".mp4"))]
    with sp.Popen(args,stdin=sp.PIPE) as enc:
        for n,frame in frames():
            enc.stdin.write(frame.tobytes())
    if enc.returncode:
        raise RuntimeError("Encode failed")
    print(town,length,n+1,flush=True)
