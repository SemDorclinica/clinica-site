from faster_whisper import WhisperModel
from pathlib import Path
import json,sys
root=Path(__file__).parent
model=WhisperModel('base',device='cpu',compute_type='int8',download_root=str(root/'whisper-models'))
for file in sorted((root/'audio').glob('batch*.mp3')):
    out=file.with_suffix('.json')
    if out.exists(): continue
    segments,info=model.transcribe(str(file),language='pt',word_timestamps=True,beam_size=5)
    data=[{'start':s.start,'end':s.end,'text':s.text,'words':[{'start':w.start,'end':w.end,'word':w.word} for w in s.words]} for s in segments]
    out.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
    print(file.name,len(data),flush=True)
