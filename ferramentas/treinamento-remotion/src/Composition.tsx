import {AbsoluteFill, Composition, interpolate, useCurrentFrame} from 'remotion';
import catalogo from '../../../portal/profissional/treinamento/catalogo.json';

type Passo={titulo:string;detalhe:string;tela:string;acao:string};
type Aula={id:string;titulo:string;grupo:string;papel:string;resumo:string;passos:Passo[]};
const aulas=catalogo as Aula[];
const intro=55,passoFrames=145,duracao=intro+3*passoFrames+35;
const fade=(f:number,a:number,b:number)=>interpolate(f,[a,b],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
const sair=(f:number,a:number,b:number)=>interpolate(f,[a,b],[1,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});

const Tela=({aula,passo}:{aula:Aula;passo:Passo})=><div className="tela">
  <div className="tela-topo"><span className="marca-simbolo">✳</span><span className="marca-nome">Clínica SemDor <small>CONSULTÓRIO</small></span><span className="tela-perfil">Profissional de demonstração <b>LS</b></span></div>
  <div className="tela-baixo"><aside className="tela-menu"><span className="tela-menu-grupo">ÁREAS DE TRABALHO</span>{['Meu dia','Pacientes','Documentos','Fila de infusões','Enfermagem','Pendências','Termos'].map((item,i)=><div className={item===({'Primeiros passos':'Meu dia','Atendimento médico':'Meu dia','Prontuário':'Pacientes','Documentos':'Documentos','Infusões':'Fila de infusões','Enfermagem':'Enfermagem','Continuidade':'Pendências','Atendimento presencial':'Termos'} as Record<string,string>)[aula.grupo]?'tela-menu-ativo':''} key={item}><span className="icone">{['◫','▤','▧','◈','♙','◌','▷'][i]}</span>{item}</div>)}</aside>
    <div className="tela-conteudo"><span className="tela-kicker">{aula.grupo.toUpperCase()}</span><h3>{passo.tela}</h3><p className="tela-sub">Dados fictícios para treinamento</p><div className="tela-caixa"><div className="tela-linha"><span className="tela-circulo"/>Paciente de demonstração <span className="tela-tag">Exemplo</span></div><div className="tela-linha secundario">Confira os dados antes de continuar</div><div className="tela-detalhes"><span/><span/><span/></div><div className="tela-acao">{passo.acao}<span>→</span></div></div><p className="tela-aviso">A função aparece conforme a permissão do seu perfil.</p></div>
  </div>
</div>;

const PassoVisual=({aula,passo,numero,frame}:{aula:Aula;passo:Passo;numero:number;frame:number})=>{
  const opacidade=fade(frame,0,12)*sair(frame,passoFrames-16,passoFrames-1);
  const deslocamento=interpolate(frame,[0,16],[26,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
  return <div className="cena-passo" style={{opacity:opacidade,transform:`translateY(${deslocamento}px)`}}>
    <div className="explicacao"><span className="passo-selo">PASSO {String(numero).padStart(2,'0')} / 03</span><h1>{passo.titulo}</h1><p>{passo.detalhe}</p><div className="explicacao-meta"><span className="bolinha"/> {aula.papel}</div></div><Tela aula={aula} passo={passo}/>
  </div>;
};

export const VideoTreinamento=({aula,indice}:{aula:Aula;indice:number})=>{
  const frame=useCurrentFrame(),cena=frame<intro?-1:Math.min(3,Math.floor((frame-intro)/passoFrames));
  return <AbsoluteFill className="video">
    <div className="video-topo"><span className="video-marca"><span>✳</span> CLÍNICA SEMDOR</span><span className="video-serie">TREINAMENTO DO CONSULTÓRIO <b>{String(indice+1).padStart(2,'0')} / {aulas.length}</b></span></div>
    {cena===-1&&<div className="cena-abertura" style={{opacity:fade(frame,0,14)*sair(frame,intro-12,intro-1)}}><span className="abertura-pilula">{aula.grupo}</span><h1>{aula.titulo}</h1><p>{aula.resumo}</p><span className="abertura-papel">{aula.papel}</span></div>}
    {[0,1,2].map(i=>{const inicio=intro+i*passoFrames;return frame>=inicio&&frame<inicio+passoFrames?<PassoVisual key={i} aula={aula} passo={aula.passos[i]} numero={i+1} frame={frame-inicio}/>:null;})}
    {cena===3&&<div className="cena-final" style={{opacity:fade(frame,intro+3*passoFrames,intro+3*passoFrames+12)}}><span className="final-check">✓</span><h1>Pronto para praticar</h1><p>Abra a função no consultório e use este vídeo sempre que precisar.</p><span>Clínica SemDor · Treinamento</span></div>}
    <div className="video-rodape"><span>Exemplo com dados fictícios · Nenhuma ação clínica foi executada</span><div className="progresso"><span style={{width:`${Math.max(0,Math.min(100,frame/(duracao-1)*100))}%`}}/></div></div>
  </AbsoluteFill>;
};

export const Composicoes=()=> <>{aulas.map((aula,indice)=><Composition key={aula.id} id={aula.id} component={VideoTreinamento} defaultProps={{aula,indice}} durationInFrames={duracao} fps={30} width={1280} height={720}/>)}</>;
