"""Compose the updated narrated walkthrough from genuine captured UI.
Requires Pillow and ffmpeg. Raw captures/audio are local build inputs.
"""
import json,sys,os,wave,struct,subprocess,textwrap,math
from pathlib import Path
try:
 from PIL import Image,ImageDraw,ImageFont
except ImportError:
 sys.path.insert(0,'/private/tmp/tracemind-video-python')
 from PIL import Image,ImageDraw,ImageFont
BASE=Path(__file__).resolve().parent;ROOT=BASE.parent.parent
BUILD=BASE/'build';BUILD.mkdir(exist_ok=True)
CAP=BASE/'captures';story=json.loads((BASE/'storyboard.json').read_text())
FFMPEG=os.environ.get('FFMPEG','/private/tmp/tracemind-video-python/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v9.0')
BG='#102330';FG='#f2f5f3';MUTED='#acc0cc';ACCENT='#7dd3bd';LINE='#34505d'
FONTROOT=Path('/System/Library/Fonts/Supplemental')
def font(size,bold=False):return ImageFont.truetype(str(FONTROOT/('Arial Bold.ttf' if bold else 'Arial.ttf')),size)
def mono(size):return ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',size)
def wrap_px(draw,text,face,width):
 lines=[];line=''
 for word in text.split():
  trial=(line+' '+word).strip()
  if line and draw.textlength(trial,font=face)>width:lines.append(line);line=word
  else:line=trial
 if line:lines.append(line)
 return lines

def shell(scene,index):
 im=Image.new('RGB',(1920,1080),BG);d=ImageDraw.Draw(im)
 d.text((80,38),'TRACEMIND',font=font(25,True),fill=ACCENT)
 d.text((1310,45),'RELATE GRAPH MEMORY  /  AI NARRATION: CEDAR',font=font(16),fill=MUTED)
 d.line((80,86,1840,86),fill=LINE,width=1)
 d.text((80,112),scene['chapter'],font=font(22,True),fill=ACCENT)
 for j,line in enumerate(wrap_px(d,scene['title'],font(50,True),1760)):
  d.text((80,152+j*58),line,font=font(50,True),fill=FG)
 d.text((80,935),scene['benefit'],font=font(27,True),fill=ACCENT)
 for j in range(len(story)):
  x=80+j*160;d.rectangle((x,985,x+147,989),fill=ACCENT if j<=index else LINE)
 d.text((1795,935),f'{index+1:02d}',font=font(20),fill=MUTED)
 return im

def crop(name,box=None,full=True):
 path=CAP/(name+('-full' if full else '')+'.png');im=Image.open(path).convert('RGB')
 return im.crop(tuple(map(int,box))) if box else im

def fit_paste(im,shot,box):
 x,y,w,h=box;shot=shot.copy();shot.thumbnail((w,h),Image.Resampling.LANCZOS)
 px=int(x+(w-shot.width)/2);py=int(y+(h-shot.height)/2)
 ImageDraw.Draw(im).rectangle((px-1,py-1,px+shot.width,py+shot.height),outline=LINE,width=1)
 im.paste(shot,(px,py))

def panel(im,title,lines,x=1220,y=330,width=600):
 d=ImageDraw.Draw(im);d.text((x,y),title,font=font(24,True),fill=ACCENT);y+=58
 for line in lines:
  for wrapped in wrap_px(d,line,font(31),width):d.text((x,y),wrapped,font=font(31),fill=FG);y+=44
  y+=25

def image_scene(index,variant='a'):
 scene=story[index];im=shell(scene,index);d=ImageDraw.Draw(im)
 if index==0:
  d.text((100,306),'TASK',font=font(28,True),fill=MUTED)
  d.text((650,306),'LEARNING',font=font(28,True),fill=MUTED)
  d.text((1290,306),'NEXT SESSION',font=font(28,True),fill=MUTED)
  points=[(280,530),(920,530),(1560,530)]
  for i,(x,y) in enumerate(points):
   d.ellipse((x-83,y-83,x+83,y+83),outline=ACCENT,width=3)
   d.text((x-25,y-28),str(i+1),font=font(55,True),fill=FG)
  for a,b in zip(points,points[1:]):
   x1,y=a;x2,_=b;d.line((x1+90,y,x2-90,y),fill=ACCENT,width=3);d.polygon([(x2-90,y),(x2-110,y-10),(x2-110,y+10)],fill=ACCENT)
  for x,line in [(115,'What changed?'),(715,'Why did it matter?'),(1370,'Where does it apply?')]:d.text((x,690),line,font=font(32),fill=FG)
  d.text((105,819),'Real archived Codex sessions. Sources and scope preserved.',font=font(30),fill=MUTED)
 elif index==1:
  if variant=='a':
   shot=crop('02-task-output',(90,595,680,1020));fit_paste(im,shot,(90,285,1010,615))
   panel(im,'THE REQUEST',['Implement immediate order cancellation.','Persist state and timestamp.','Cover queued and already-claimed jobs.'])
  else:
   shot=crop('02-task-output',(98,1050,672,1540));fit_paste(im,shot,(90,285,1030,615))
   panel(im,'THE RECORDED RESPONSE',['Actual code work, not a probe.','The agent preserves its own test limitations.','Follow-up runner evidence appears in the next chapter.'])
 elif index==2:
  shot=crop('03-worker-before',(98,605,675,1100));fit_paste(im,shot,(90,285,1020,615))
  panel(im,'THE WORKER GAP',['The notification was unconditional.','The order state must be checked when the side effect executes.','The flaw was in the starting worker. Codex corrected it.'])
 elif index==3:
  if variant=='a':
   shot=crop('04-actual-fix',(102,660,677,1100));fit_paste(im,shot,(80,285,1120,615));panel(im,'THE ACTUAL DIFF',['Read current order state.','Return before notification if cancelled.','One execution-time boundary protects queued and claimed jobs.'],x=1270,width=540)
  else:
   shot=crop('05b-order-checks',(103,1128,677,1625));fit_paste(im,shot,(90,280,1090,625));panel(im,'SEPARATE RUNNER',['9 / 9 checks pass','Queued delivery suppressed.','Claimed delivery suppressed.','Unrelated delivery preserved.'],x=1260,width=560)
 elif index==4:
  shot=crop('06-validated-learning',(101,1674,677,2210));fit_paste(im,shot,(90,280,1030,625))
  panel(im,'FROM FIX TO MEMORY',['Candidate v1 → validated v2','Keep the finding, correction, validation and scope together.','Seeded regression replay supplies separate fail/pass evidence.'])
 elif index==5:
  if variant=='a':
   shot=crop('07-next-task',(102,685,677,1235));fit_paste(im,shot,(80,280,1050,625));panel(im,'A FRESH TASK',['Implement subscription cancellation.','Retrieve the same validated lesson.','Inspect why it matches before applying it.'])
  else:
   shot=crop('08b-retrieval-before-edit',(103,1345,677,1800));fit_paste(im,shot,(80,280,1080,625))
   panel(im,'VISIBLE IN THE LOG',['11  Retrieve learning v2','13  Explain the learning','15  First code edit'],x=1240,width=570)
 elif index==6:
  if variant=='a':
   shot=crop('09-subscription-output',(103,660,677,1192));fit_paste(im,shot,(80,280,1080,625));panel(im,'THE NEW IMPLEMENTATION',['Persist cancellation idempotently.','Check renewal state before payment and notification.','Original HTTP sandbox limitations remain visible.'])
  else:
   shot=crop('10b-subscription-checks',(103,1240,677,1775));fit_paste(im,shot,(80,280,1080,625));panel(im,'SEPARATE RUNNER',['10 / 10 checks pass','Queued renewals suppressed.','Claimed renewals suppressed.','Existing order behavior preserved.'])
 elif index==7:
  shot=crop('14-full-graph',(24,24,1576,876),full=False);fit_paste(im,shot,(80,270,1760,635))
 elif index==8:
  if variant=='a':
   shot=crop('13-graph-hover',(880,420,1265,805),full=False);fit_paste(im,shot,(80,270,1240,635));panel(im,'PROPERTY PREVIEW',['Hover for the full record.','Expand nested values.','See provenance and source references.'],x=1370,width=460)
  else:
   shot=crop('12-graph-properties',(1230,215,1586,575),full=False);fit_paste(im,shot,(1110,270,720,635));panel(im,'KEEP INVESTIGATING',['Select a node or relationship.','Inspect properties without replacing the graph.','Search and filter. Expand neighbors. Highlight paths.'],x=100,y=340,width=880)
 elif index==9:
  ys=[310,488,666];titles=['UNDERSTAND THE PAST','CARRY THE CHECK FORWARD','VERIFY APPLICABILITY'];descs=['Task, source, actual diff and validation remain connected.','Retrieve a concrete lesson before the next session edits.','Inspect scope, sources and assumptions yourself.']
  for y,t,desc in zip(ys,titles,descs):d.text((105,y),t,font=font(27,True),fill=ACCENT);d.text((105,y+54),desc,font=font(33),fill=FG)
  d.text((105,855),'Demonstrated retrieval; no causal improvement metric claimed.',font=font(24),fill=MUTED)
 else:
  for y,line in [(310,'git clone https://github.com/udandeprempvs/tracemind.git'),(390,'cd tracemind'),(470,'npm ci'),(550,'npm run dashboard:demo')]:d.text((105,y),line,font=mono(31),fill=FG)
  d.text((105,680),'No API key. No new Codex run. No separate database server.',font=font(31),fill=ACCENT)
  d.text((105,762),'Explore the saved story, inspect its graph, and verify the evidence.',font=font(31),fill=FG)
  d.text((105,850),'devpost.com/software/tracemind-8gdoqr',font=font(24),fill=MUTED)
 return im

def timestamp(t,ass=False):
 ms=round(t*1000)
 if ass:return f'{ms//3600000}:{ms//60000%60:02d}:{ms//1000%60:02d}.{ms%1000//10:02d}'
 return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}'

manifest=[];captions=[];timeline=[];audio_frames=[];elapsed=0;count=0
for i,scene in enumerate(story):
 wav=BASE/'audio'/f'{i:02d}-{scene["id"]}.wav'
 with wave.open(str(wav),'rb') as w:
  assert w.getframerate()==24000 and w.getnchannels()==1 and w.getsampwidth()==2
  samples=w.readframes(w.getnframes());seconds=len(samples)/48000
 lead=.25;tail=.65;total=lead+seconds+tail
 audio_frames.extend([b'\0'*int(lead*48000),samples,b'\0'*int(tail*48000)])
 words=scene['narration'].split();parts=[words[j:j+11] for j in range(0,len(words),11)];done=0
 for part in parts:
  span=seconds*len(part)/len(words);captions.append((elapsed+lead+done,elapsed+lead+done+span,' '.join(part)));done+=span
 if i==7:
  still=image_scene(i);path=BUILD/f'{i:02d}-graph.png';still.save(path);manifest.append((path,total-7.5))
  for frame in range(3,63):
   im=shell(scene,i);shot=Image.open(CAP/f'frame-{frame:05d}.jpg').convert('RGB').crop((24,180,1576,820));fit_paste(im,shot,(80,270,1760,635));d=ImageDraw.Draw(im);d.rectangle((1260,879,1835,908),fill=BG);d.text((1270,883),'ACTUAL INTERACTION · SLOWED FOR READABILITY',font=font(16),fill=MUTED);p=BUILD/f'graph-motion-{frame:05d}.png';im.save(p);manifest.append((p,.125))
 elif i in [1,3,5,6,8]:
  for variant,fraction in [('a',.53),('b',.47)]:
   p=BUILD/f'{i:02d}-{variant}.png';image_scene(i,variant).save(p);manifest.append((p,total*fraction))
 else:
  p=BUILD/f'{i:02d}.png';image_scene(i).save(p);manifest.append((p,total))
 timeline.append({'index':i,'id':scene['id'],'start':elapsed,'duration':total,'speech_start':elapsed+lead,'speech_duration':seconds});elapsed+=total

with wave.open(str(BUILD/'narration.wav'),'wb') as out:out.setnchannels(1);out.setsampwidth(2);out.setframerate(24000);out.writeframes(b''.join(audio_frames))
(ROOT/'demo/narration.txt').write_text('\n\n'.join(s['narration'] for s in story)+'\n')
(ROOT/'demo/tracemind-demo.srt').write_text('\n\n'.join(f'{i+1}\n{timestamp(a)} --> {timestamp(b)}\n{text}' for i,(a,b,text) in enumerate(captions))+'\n')
ass='''[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,29,&H00FFFFFF,&H00FFFFFF,&H00102330,&H00102330,0,0,0,0,100,100,0,0,3,6,0,2,90,90,28,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
'''
ass+='\n'.join(f'Dialogue: 0,{timestamp(a,True)},{timestamp(b,True)},Default,,0,0,0,,{text}' for a,b,text in captions)
(BUILD/'captions.ass').write_text(ass)
ffconcat='ffconcat version 1.0\n'+''.join(f"file '{p}'\nduration {duration:.6f}\n" for p,duration in manifest)+f"file '{manifest[-1][0]}'\n"
(BUILD/'scenes.ffconcat').write_text(ffconcat)
(BASE/'timing.json').write_text(json.dumps({'duration_seconds':elapsed,'voice':'OpenAI Cedar (AI-generated)','model':'gpt-4o-mini-tts','scenes':timeline,'captions':'Script-weighted timing within individually generated narration segments','footage':'Genuine CUA CDP frames3–62 at8fps; no simulated UI motion'},indent=2)+'\n')
print(f'Rendering {elapsed:.2f}s / {len(manifest)} shots',flush=True)
subprocess.run([FFMPEG,'-y','-hide_banner','-loglevel','error','-f','concat','-safe','0','-i',str(BUILD/'scenes.ffconcat'),'-i',str(BUILD/'narration.wav'),'-t',str(elapsed),'-vf',f"fps=30,subtitles='{BUILD/'captions.ass'}'",'-af','loudnorm=I=-16:TP=-1.5:LRA=11','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-ar','48000','-movflags','+faststart',str(ROOT/'demo/tracemind-demo.mp4')],check=True)
print('Rendered',ROOT/'demo/tracemind-demo.mp4',flush=True)
