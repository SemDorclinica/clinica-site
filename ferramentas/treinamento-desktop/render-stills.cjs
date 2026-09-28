const path=require('path'),fs=require('fs'),crypto=require('crypto'),cp=require('child_process');
const {bundle}=require('@remotion/bundler');
const {renderStill,selectComposition,openBrowser}=require('@remotion/renderer');
(async()=>{
const root=__dirname,out=path.join(root,'videos');fs.mkdirSync(out,{recursive:true});
const lessons=JSON.parse(fs.readFileSync(path.join(root,'lessons.json'),'utf8'));
const serveUrl=await bundle({entryPoint:path.join(root,'Video.tsx'),publicDir:path.join(root,'public'),webpackOverride:c=>({...c,resolve:{...c.resolve,modules:[path.resolve(root,'node_modules'),'node_modules']}})});
const browser=await openBrowser('chrome');
try{for(const lesson of lessons){
 const outputLocation=path.join(out,lesson.id+'.mp4');
 if(fs.existsSync(outputLocation)&&fs.existsSync(outputLocation+'.sha256'))continue;
 const composition=await selectComposition({serveUrl,id:'Aula',inputProps:lesson,puppeteerInstance:browser});
 const boundaries=[0,...lesson.captions.flatMap(c=>[c[0],c[1]]),...lesson.scenes.map(s=>s.at),lesson.duration];
 const points=[...new Set(boundaries.map(t=>Math.min(composition.durationInFrames,Math.max(0,Math.ceil(t*24)))))].sort((a,b)=>a-b);
 const dir=path.join(root,'frames',lesson.id);fs.mkdirSync(dir,{recursive:true});const timeline=[];
 for(let i=0;i<points.length-1;i++){
  const file=i+'.jpg';
  await renderStill({serveUrl,composition,inputProps:lesson,frame:points[i],output:path.join(dir,file),imageFormat:'jpeg',jpegQuality:95,puppeteerInstance:browser});
  timeline.push({file,frames:points[i+1]-points[i]});
 }
 fs.writeFileSync(path.join(dir,'timeline.json'),JSON.stringify(timeline));
 cp.execFileSync(process.env.PYTHON || 'python',[path.join(root,'encode.py'),lesson.id],{stdio:'inherit'});
 fs.writeFileSync(outputLocation+'.sha256',crypto.createHash('sha256').update(fs.readFileSync(outputLocation)).digest('hex'));
 console.log('DONE',lesson.id,lesson.duration);
}}finally{await browser.close({silent:true});}
})().catch(e=>{console.error(e);process.exitCode=1});
