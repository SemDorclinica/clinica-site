from pathlib import Path
import json,re,unicodedata,difflib,wave,shutil
import av,numpy as np
root=Path(__file__).parent
public=root/'public';public.mkdir(exist_ok=True)
scripts=[(x.split('|',1)[0],x.split('|',1)[1].split('||')) for x in (root/'roteiros.txt').read_text(encoding='utf-8-sig').splitlines() if x.strip()]
shots={x['id']:x for x in json.loads((root/'capturas/capturas.json').read_text(encoding='utf-8-sig'))}
def norm(t):return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',t.lower()).encode('ascii','ignore').decode())
lessons=[]
for source in sorted((root/'audio').glob('batch*.json')):
    index=int(source.stem[5:])-1
    ws=[w for s in json.loads(source.read_text(encoding='utf-8')) for w in s['words']]
    ends=[i for i,w in enumerate(ws) if norm(w['word'])=='fim' and [norm(x['word']) for x in ws[i+1:i+3]]==['desta','aula']]
    assigned=scripts[index*6:index*6+6]
    if len(ends)!=len(assigned):raise ValueError(f'{source}: {len(ends)} markers vs {len(assigned)}')
    c=av.open(str(source.with_suffix('.mp3'))); res=av.AudioResampler(format='s16',layout='mono',rate=24000)
    arrays=[]
    for f in c.decode(audio=0):
        for out in res.resample(f): arrays.append(out.to_ndarray().reshape(-1))
    for out in res.resample(None):arrays.append(out.to_ndarray().reshape(-1))
    audio=np.concatenate(arrays);c.close();start_index=0
    for n,((id,paragraphs),ei) in enumerate(zip(assigned,ends)):
        spoken=ws[start_index:ei]
        start=max(0,spoken[0]['start']-.12);end=min(ws[ei]['start']-.05,spoken[-1]['end']+.2)
        duration=end-start
        with wave.open(str(public/(id+'.wav')),'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(24000);f.writeframes(audio[int(start*24000):int(end*24000)].tobytes())
        tokens=' '.join(paragraphs).split();times=[None]*len(tokens)
        matcher=difflib.SequenceMatcher(None,[norm(w['word']) for w in spoken],[norm(w) for w in tokens],autojunk=False)
        for tag,a,b,x,y in matcher.get_opcodes():
            left=spoken[min(a,len(spoken)-1)]['start']-start
            right=spoken[max(a,min(b-1,len(spoken)-1))]['end']-start
            for j in range(x,y):times[j]=max(0,left+(right-left)*(j-x)/max(1,y-x))
        captions=[]
        i=0
        while i<len(tokens):
            j=i+1
            while j<len(tokens) and len(' '.join(tokens[i:j+1]))<100 and not tokens[j-1].endswith(('.', '?','!')):j+=1
            captions.append([round(times[i]+.4,3),round((times[j] if j<len(tokens) else duration)+.4,3),' '.join(tokens[i:j])]);i=j
        record=shots[id];scenes=record['scenes']
        # Workspace tabs expose neighbouring screens; each lesson stays in its own section.
        if id.startswith('consultorio-') and len(scenes)>6:scenes=scenes[:1]
        selected=[]
        for scene in scenes:
            shutil.copy2(root/'capturas'/scene['file'],public/scene['file'])
            selected.append({'at':round(len(selected)*duration/len(scenes)+.4,2),'file':scene['file'],'title':scene['step']})
        words=0;chapters=[]
        for k,p in enumerate(paragraphs):
            chapters.append({'Inicio':round(times[words]+.4,2),'Titulo':f'{k+1}. '+p.split('.')[0][:85],'Texto':p});words+=len(p.split())
        funcs=list(dict.fromkeys(b['label'] for s in scenes for b in s['buttons'] if b['label'] and not b['label'].startswith(('System.','Clinica.'))))
        lessons.append({'id':id,'title':record['title'],'category':record['module'],'duration':round(duration+.9,3),'audio':id+'.wav','scenes':selected,'captions':captions,'chapters':chapters,'functions':funcs,'text':'\n\n'.join(paragraphs)})
        next_index=ei+3
        if n<len(ends)-1:
            if [norm(w['word']) for w in ws[next_index:next_index+2]]!=['proxima','aula']:raise ValueError('Missing next lesson marker')
            start_index=next_index+2
    print(source.name,len(assigned),flush=True)
(root/'lessons.json').write_text(json.dumps(lessons,ensure_ascii=False,indent=2),encoding='utf-8')
print('Ready:',len(lessons),flush=True)
