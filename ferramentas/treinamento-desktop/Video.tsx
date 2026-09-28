import React from 'react';
import {AbsoluteFill,Composition,Html5Audio,Img,Sequence,registerRoot,staticFile,useCurrentFrame} from 'remotion';
type Props={id:string,title:string,category:string,duration:number,audio:string,scenes:{at:number,file:string,title:string}[],captions:[number,number,string][]};
const Lesson=(p:Props)=>{
 const frame=useCurrentFrame(),t=frame/24;
 const scene=[...p.scenes].reverse().find(s=>t>=s.at)??p.scenes[0];
 const caption=p.captions.find(c=>t>=c[0]&&t<c[1])?.[2]??'';
 const scale=924/911,w=1584*scale;
 return <AbsoluteFill style={{background:'#e9eef6',fontFamily:'Segoe UI, Arial',color:'#17294b'}}>
  <Sequence from={10}><Html5Audio src={staticFile(p.audio)}/></Sequence>
  <div style={{height:54,background:'#123995',color:'white',display:'flex',alignItems:'center',justifyContent:'space-between',padding:'0 30px',fontSize:23}}><b>{p.title}</b><span style={{fontSize:18}}>SEMDOR · TREINAMENTO · DADOS FICTÍCIOS</span></div>
  <Img src={staticFile(scene.file)} style={{position:'absolute',left:(1920-w)/2,top:62,width:w,height:924,border:'1px solid #cbd5e3'}}/>
  <div style={{position:'absolute',bottom:5,height:84,left:0,right:0,background:'#142844',color:'white',display:'flex',alignItems:'center',justifyContent:'center',fontSize:27,lineHeight:1.35,padding:'6px 120px',textAlign:'center'}}>{caption}</div>
  <div style={{position:'absolute',bottom:0,height:5,width:`${Math.min(100,t/p.duration*100)}%`,background:'#e9a42e'}}/>
 </AbsoluteFill>;
};
registerRoot(()=> <Composition id="Aula" component={Lesson} fps={24} width={1920} height={1080} durationInFrames={240} calculateMetadata={({props})=>({durationInFrames:Math.ceil(props.duration*24)})} defaultProps={{id:'',title:'Treinamento',category:'',duration:10,audio:'',scenes:[],captions:[]}}/>);
