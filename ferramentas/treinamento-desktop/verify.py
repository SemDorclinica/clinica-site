import av,json,hashlib
import numpy as np
from pathlib import Path
root=Path(__file__).parent
lessons=json.loads((root/'lessons.json').read_text(encoding='utf8'))
report=[]
for lesson in lessons:
    path=root/'videos'/(lesson['id']+'.mp4')
    c=av.open(str(path));v=c.streams.video[0];dur=c.duration/1e6
    assert v.width==1920 and v.height==1080
    assert len(c.streams.audio)==1
    assert abs(dur-lesson['duration'])<.2,(lesson['id'],dur,lesson['duration'])
    frames=sum(1 for _ in c.decode(video=0));c.close()
    c=av.open(str(path));samples=0;peak=0
    for f in c.decode(audio=0):
        x=f.to_ndarray();samples+=x.size;peak=max(peak,float(np.abs(x).max()))
    c.close();assert frames>100 and samples>1000 and peak>.01
    assert not any('Fim desta aula' in s[2] for s in lesson['captions'])
    digest=hashlib.sha256(path.read_bytes()).hexdigest()
    assert digest==path.with_suffix('.mp4.sha256').read_text()
    report.append({'id':lesson['id'],'duration':dur,'frames':frames,'audioSamples':samples,'peak':peak,'sha256':digest,'decodeErrors':0})
    print('OK',lesson['id'],flush=True)
(root/'verification.json').write_text(json.dumps(report,indent=2),encoding='utf8')
