import av,json,sys,subprocess
from fractions import Fraction
from pathlib import Path
root=Path(__file__).parent; id=sys.argv[1];frames=root/'frames'/id
data=json.loads((frames/'timeline.json').read_text());silent=frames/'silent.mp4'
out=av.open(str(silent),'w');stream=out.add_stream('libx264',rate=24);stream.width=1920;stream.height=1080;stream.pix_fmt='yuv420p';stream.options={'crf':'23','preset':'veryfast'}
count=0
for item in data:
    c=av.open(str(frames/item['file']));frame=next(c.decode(video=0)).reformat(width=1920,height=1080,format='yuv420p');c.close()
    for _ in range(item['frames']):
        frame.pts=count;frame.time_base=Fraction(1,24);frame.pict_type=av.video.frame.PictureType.NONE;count+=1
        for packet in stream.encode(frame):out.mux(packet)
for packet in stream.encode():out.mux(packet)
out.close()
ffmpeg=Path(__import__('os').environ.get('FFMPEG',str(root/'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe')))
subprocess.run([str(ffmpeg),'-hide_banner','-loglevel','error','-y','-i',str(silent),'-itsoffset','0.416667','-i',str(root/'public'/(id+'.wav')),'-c:v','copy','-c:a','aac','-movflags','+faststart',str(root/'videos'/(id+'.mp4'))],check=True)
