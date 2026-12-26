// Simulações condicionais de classes históricas; não são estimativas das
// probabilidades do próximo sorteio nem recomendações de jogos.
import {signature,profileLabel,eraGroups,adjacent,GAP_BINS,GAP_LABELS} from "./pattern-calculator-model.mjs?v=lab-v1";
export const SCENARIOS=[
  ["shape","Proximidade e soma (moda histórica)"],
  ["sequence","Progressões aritméticas e espelhos"],
  ["transition","Após uma configuração semelhante à última"],
  ["repeat","Repetição entre concursos"],
  ["joint","Cruzamento estrutural (proximidade, soma, progressões, espelhos e repetição)"],
  ["gap","Intervalos de ausência"],
  ["frequency","Frequência histórica acumulada"],
  ["recent","Tendências em janela móvel"],
  ["free","Somente dezenas fixas (simulação livre)"]
];
const nums=r=>r.slice(2,8);
const countKey=c=>c.join(":");
const countBins=(a,classes,k)=>{const c=Array(k).fill(0);for(const n of a){const j=classes[n];if(j===null||j===undefined||j<0)return null;c[j]++;}return countKey(c);};
const gapClass=n=>GAP_BINS.findIndex(([a,b])=>n>=a&&n<=b);
const bandClasses=(f,N)=>{
  const e=N/10,sd=Math.sqrt(.09*N);
  return Array.from({length:61},(_,n)=>n===0?null:f[n]<e-sd?0:f[n]>e+sd?2:1);
};
function sequenceSignature(a){
  const b=a.slice().sort((a,b)=>a-b),s=new Set(b);
  let ap=0,mirrors=0;
  for(let i=0;i<b.length;i++){
    if(b[i]<31&&s.has(61-b[i]))mirrors++;
    for(let j=i+1;j<b.length;j++)if(s.has(2*b[j]-b[i]))ap++;
  }
  return Math.min(ap,2)+":"+mirrors;
}
function overlap(a,b){const s=new Set(b);return a.filter(n=>s.has(n)).length;}
const profileLabels={
  shape:profileLabel,
  transition:profileLabel,
  sequence:key=>{const [p,m]=key.split(":").map(Number);return (p===2?"2 ou mais":p)+" progressão(ões) de 3 · "+m+" par(es) espelhado(s)"},
  repeat:key=>key+" dezena(s) em comum",
  joint:key=>{const [shape,seq,rep]=key.split("|");return profileLabel(shape)+" · "+profileLabels.sequence(seq)+" · "+rep+" em comum";},
  gap:key=>key.split(":").map((n,i)=>n+" na faixa "+GAP_LABELS[i]).join(" · "),
  frequency:key=>key.split(":").map((n,i)=>n+" "+["abaixo","próxima(s)","acima"][i]+" da frequência esperada").join(" · "),
  recent:key=>key.split(":").map((n,i)=>n+" "+["abaixo","próxima(s)","acima"][i]+" da frequência esperada").join(" · "),
  free:()=>"Sem restrição estrutural"
};
export function scenarioProfile(rows,scope="all",mode="shape",window=100){
  const N=rows.length,ordered=rows.slice().sort((a,b)=>a[0]-b[0]), last=ordered.at(-1),hist=new Map();
  const add=k=>{if(k!==null)hist.set(String(k),(hist.get(String(k))||0)+1);};
  let classify=null,description="",eligible=0;
  if(mode==="shape"||mode==="sequence"||mode==="free"){
    classify=mode==="shape"?signature:mode==="sequence"?sequenceSignature:()=>"all";
    for(const r of ordered)add(classify(nums(r)));
    description=mode==="shape"?"Conta exatamente as distâncias 1, 2 e 3 presentes entre pares e a faixa de soma. As demais distâncias 1–3 estão ausentes.":mode==="sequence"?"Conta trios em progressão aritmética (0, 1, 2 ou mais) e pares espelhados cuja soma é 61.":"Exemplos uniformes no conjunto das combinações que contêm as dezenas fixadas.";
  }else if(mode==="transition"||mode==="repeat"||mode==="joint"){
    if(last){
      const anchor=signature(nums(last)),lastNums=nums(last);
      const joint=(a,b)=>signature(a)+"|"+sequenceSignature(a)+"|"+overlap(a,b);
      classify=mode==="transition"?signature:mode==="joint"?a=>joint(a,lastNums):a=>String(overlap(a,lastNums));
      for(const g of eraGroups(ordered)){
        for(let i=1;i<g.rows.length;i++){
          const a=g.rows[i-1],b=g.rows[i];
          if(!adjacent(a,b,scope))continue;
          if(mode==="transition"){if(signature(nums(a))===anchor)add(signature(nums(b)));}
          else if(mode==="joint")add(joint(nums(b),nums(a)));
          else add(String(overlap(nums(a),nums(b))));
        }
      }
      description=mode==="transition"?"Hipótese de dependência: conta as configurações que sucederam uma configuração igual à do último concurso do recorte ("+profileLabel(anchor)+"). As transições não atravessam lacunas nem faixas históricas.":mode==="joint"?"Cruza proximidade, soma, progressões, espelhos e quantidade de repetidas em relação ao concurso anterior. Usa somente transições elegíveis. A combinação de muitas condições pode produzir classes raras; não implica capacidade de previsão.":"Conta quantas dezenas reapareceram nos concursos consecutivos dentro de cada faixa; a classe sintética usa o último concurso do recorte como referência.";
    }
  }else if(mode==="gap"){
    const lastSeen=Array(61).fill(-1);let known=0;
    for(let i=0;i<N;i++){
      const a=nums(ordered[i]);
      if(known===60){
        const classes=lastSeen.map(l=>l<0?null:gapClass(i-l-1));
        add(countBins(a,classes,4));
      }
      for(const n of a){if(lastSeen[n]<0)known++;lastSeen[n]=i;}
    }
    if(known===60){
      const classes=lastSeen.map(l=>l<0?null:gapClass(N-l-1));
      classify=a=>countBins(a,classes,4);
    }
    description="Reproduz classes observadas de seis dezenas por intervalos de ausência (0–4, 5–9, 10–19, 20+ concursos elegíveis). Antes de cada resultado, considera somente o histórico anterior; exige que as 60 dezenas tenham aparecido. Não atribui maior chance às atrasadas.";
  }else if(mode==="frequency"||mode==="recent"){
    const f=Array(61).fill(0);
    const W=[30,60,100,200].includes(Number(window))?Number(window):100;
    const min=mode==="recent"?W:50;
    for(let i=0;i<N;i++){
      const a=nums(ordered[i]),size=mode==="recent"?Math.min(i,W):i;
      if(i>=min)add(countBins(a,bandClasses(f,size),3));
      for(const n of a)f[n]++;
      if(mode==="recent"&&i>=W)for(const n of nums(ordered[i-W]))f[n]--;
    }
    if(N>=min){
      const classes=bandClasses(f,mode==="recent"?W:N);
      classify=a=>countBins(a,classes,3);
    }
    description=(mode==="recent"?"Usa janelas dos "+W+" concursos elegíveis anteriores. ":"Usa todo o histórico anterior a cada resultado (mínimo de 50 concursos). ")+"Agrupa dezenas pelas contagens abaixo, próximas ou acima de N/10 ± um desvio-padrão teórico. A classe descreve quantas dezenas de cada grupo aparecem juntas; não classifica dezenas como mais prováveis.";
  }
  eligible=Array.from(hist.values()).reduce((a,b)=>a+b,0);
  const label=profileLabels[mode]||String;
  const profiles=[...hist].map(([key,count])=>({key,count,label:label(key)})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key));
  return {N,eligible,mode,profiles,classify,description,anchor:last?{contest:last[0],date:last[1]}:null};
}
export function sampleWithFixed(fixed=[],rng=Math.random){
  const a=fixed.slice();
  if(a.length>6||new Set(a).size!==a.length||a.some(n=>!Number.isInteger(n)||n<1||n>60))throw Error("Dezenas fixas inválidas.");
  while(a.length<6){const n=1+Math.floor(rng()*60);if(!a.includes(n))a.push(n);}
  return a.sort((a,b)=>a-b);
}
// Referência uniforme condicionada somente às dezenas fixas; exemplos
// condicionados também à classe escolhida. Não calcula chances do evento real.
export function simulateScenario(model,key,fixed=[],{count=3,rng=Math.random,referenceN=10000,maxAttempts=40000}={}){
  if(!model?.classify||!model.profiles.some(p=>p.key===key))return {examples:[],reference:null,referenceN:0,attempts:0};
  const out=[],seen=new Set();let hits=0,attempts=0;
  if(fixed.length===6){
    const a=sampleWithFixed(fixed,rng),hit=String(model.classify(a))===String(key);
    return {examples:hit?[a]:[],reference:hit?1:0,referenceN:1,attempts:1};
  }
  const limit=Math.max(referenceN,maxAttempts);
  for(let i=0;i<limit;i++){
    if(i>=referenceN&&out.length>=count)break;
    const a=sampleWithFixed(fixed,rng),match=String(model.classify(a))===String(key);
    attempts++;
    if(match){
      if(i<referenceN)hits++;
      const id=a.join(",");
      if(out.length<count&&!seen.has(id)){seen.add(id);out.push(a);}
    }
  }
  return {examples:out,reference:hits/referenceN,referenceN,attempts};
}
