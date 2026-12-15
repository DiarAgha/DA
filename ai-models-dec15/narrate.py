import json,subprocess,wave,sys
S='/tmp/claude-0/s/299928906027/scratchpad/'
lines=json.load(open('/home/user/DA/ai-models-dec15/script.json'))
GAP,SCENE_GAP,LEAD=0.22,0.7,0.6
t=LEAD;out=[];prev=None;frames=b'';rate=None
def silence(sec):return b'\x00\x00'*int(rate*sec)
for i,l in enumerate(lines):
    f=f"{S}tts/{l['id']}.wav"
    subprocess.run([S+'tts/venv/bin/piper','-m',S+'tts/en-us-lessac-medium.onnx','--length-scale','0.88','-f',f],input=l['say'].encode(),check=True,capture_output=True)
    w=wave.open(f);rate=rate or w.getframerate();data=w.readframes(w.getnframes())
    import array;a=array.array('h',data);th=300
    st=next(k for k in range(len(a)) if abs(a[k])>th);en=len(a)-next(k for k in range(len(a)) if abs(a[len(a)-1-k])>th)
    st=max(0,st-int(rate*.03));en=min(len(a),en+int(rate*.06));data=a[st:en].tobytes();d=(en-st)/rate
    if i==0:frames+=silence(LEAD)
    elif prev!=l['scene']:frames+=silence(SCENE_GAP);t+=SCENE_GAP
    else:frames+=silence(GAP);t+=GAP
    out.append(dict(l,start=round(t,3),end=round(t+d,3)));frames+=data;t+=d;prev=l['scene']
frames+=silence(1.6);t+=1.6
o=wave.open(S+'voice.wav','wb');o.setnchannels(1);o.setsampwidth(2);o.setframerate(rate);o.writeframes(frames);o.close()
open('/home/user/DA/ai-models-dec15/timings.js','w').write('window.T='+json.dumps(out)+';window.DURATION='+str(round(t,2))+';')
print(round(t,2));[print(x['id'],x['start'],x['end']) for x in out]
