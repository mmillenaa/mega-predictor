// Modelos exploratórios. Não atribuímos probabilidade superior a dezenas ou apostas.
import {edition} from "./data.mjs";
import {HISTORICAL_ERAS,TRANSITION_CONTEST} from "./periods.mjs?v=fases-20261225";
import {uniformStatistic,chiSquareTail,SUM_BINS,sumBinLabel} from "./pattern-lab.mjs?v=monte-carlo-v2";

export const MIN_SAMPLE=50;
export const B_VALUES=[199,999,4999];
export const GAP_BINS=[[0,4],[5,9],[10,19],[20,Infinity]];
export const GAP_LABELS=["0–4","5–9","10–19","20 ou mais"];
const range60=()=>new Float64Array(61);
const nums=r=>r.slice(2,8);
const sum=x=>x.reduce((a,b)=>a+b,0);
export function selectCalculatorRows(rows,scope="all",from="1140"){
  return rows.filter(r=>(from!=="1140"||r[0]>=TRANSITION_CONTEST)&&
    (scope==="all"||(scope==="virada"?edition(r)!==null:edition(r)===null)))
    .slice().sort((a,b)=>a[0]-b[0]);
}
export function makeRng(seed=20261226){
  let a=Number(seed)>>>0;
  return ()=>{
    a=(a+0x6D2B79F5)>>>0;let t=a;
    t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
export function sampleSix(rng=Math.random){
  const a=[];
  while(a.length<6){const n=1+Math.floor(rng()*60);if(!a.includes(n))a.push(n);}
  return a.sort((a,b)=>a-b);
}
function freq(rows){
  const f=range60();for(const r of rows)for(const n of nums(r))f[n]++;
  return f;
}
function uniform(rows){
  const n=rows.length,f=freq(rows),stat=uniformStatistic(f,n);
  return {n,stat,p:n>=MIN_SAMPLE?chiSquareTail(stat):null};
}
export function eraGroups(rows){
  const bins=HISTORICAL_ERAS.map(e=>({id:e.id,title:e.title,start:e.start,rows:[],indices:[]}));
  for(let i=0;i<rows.length;i++){
    let j=bins.length-1;while(j>0&&rows[i][1]<bins[j].start)j--;
    bins[j].rows.push(rows[i]);bins[j].indices.push(i);
  }
  return bins.filter(e=>e.rows.length);
}
export function adjacent(a,b,scope){
  return scope==="virada"?edition(a)!==null&&edition(b)===edition(a)+1:b[0]===a[0]+1;
}
function mask(a){
  let lo=0,hi=0;for(const n of a){if(n<=32)lo|=1<<(n-1);else hi|=1<<(n-33);}
  return [lo,hi];
}
function pop32(x){x-=(x>>>1)&0x55555555;x=(x&0x33333333)+((x>>>2)&0x33333333);return (((x+(x>>>4))&0x0f0f0f0f)*0x01010101)>>>24;}
function overlap(a,b){return pop32(a[0]&b[0])+pop32(a[1]&b[1]);}
function edges(g,scope){
  const pairs=[];for(let i=1;i<g.rows.length;i++)if(adjacent(g.rows[i-1],g.rows[i],scope))pairs.push([i-1,i]);
  return pairs;
}
export function serialInfo(rows,scope){
  const masks=rows.map(r=>mask(nums(r)));
  const groups=eraGroups(rows).map(g=>({...g,edges:edges(g,scope)}));
  let count=0,total=0;
  for(const g of groups)for(const [a,b] of g.edges){count++;total+=overlap(masks[g.indices[a]],masks[g.indices[b]]);}
  return {groups,masks,count,total,mean:count?total/count:null};
}
function correlation(a,b){
  const ma=sum(a)/a.length,mb=sum(b)/b.length;
  let cov=0,va=0,vb=0;for(let i=0;i<a.length;i++){let x=a[i]-ma,y=b[i]-mb;cov+=x*y;va+=x*x;vb+=y*y;}
  return va&&vb?cov/Math.sqrt(va*vb):null;
}
export function backtest(rows,split="2020"){
  const cut=split==="2020"?rows.findIndex(r=>r[1]>="2020-01-01"):Math.floor(rows.length*Number(split)/100);
  if(cut<MIN_SAMPLE||rows.length-cut<MIN_SAMPLE)return null;
  const train=rows.slice(0,cut),test=rows.slice(cut),f=freq(train),g=freq(test);
  const p=Array.from(f.slice(1),x=>x/train.length),q=Array.from(g.slice(1),x=>x/test.length);
  const sq=sum(p.map(x=>x*x))/60;
  const losses=test.map(r=>sq+0.1-2*sum(nums(r).map(n=>p[n-1]))/60);
  const historic=sum(losses)/test.length,base=.09,delta=historic-base;
  const se=Math.sqrt(sum(losses.map(x=>(x-historic)**2))/(test.length-1)/test.length);
  return {trainN:train.length,testN:test.length,trainFrom:train[0][1],trainTo:train.at(-1)[1],testFrom:test[0][1],testTo:test.at(-1)[1],
    historic,base,delta,lower:delta-1.96*se,upper:delta+1.96*se,corr:correlation(p,q)};
}
function gapBin(g){return GAP_BINS.findIndex(([a,b])=>g>=a&&g<=b);}
export function gaps(rows){
  const bins=GAP_BINS.map(([a,b],i)=>({label:GAP_LABELS[i],exposures:0,returns:0,reference:.9**a-(Number.isFinite(b)?.9**(b+1):0)}));
  const last=Array(61).fill(-1);
  for(let i=0;i<rows.length;i++){
    const drawn=new Set(nums(rows[i]));
    for(let n=1;n<=60;n++){
      if(last[n]>=0){
        const b=bins[gapBin(i-last[n]-1)];b.exposures++;if(drawn.has(n))b.returns++;
      }
      if(drawn.has(n))last[n]=i;
    }
  }
  const total=sum(bins.map(b=>b.returns));
  return {bins:bins.map(b=>({...b,rate:b.exposures?b.returns/b.exposures:null,share:total?b.returns/total:null})),total,
    tail:last.map(l=>l<0?null:rows.length-l-1)};
}
// Uma assinatura descreve uma classe, nunca a probabilidade da combinação individual.
export function signature(a){
  let m=0;
  for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
    const d=Math.abs(a[i]-a[j]);if(d>=1&&d<=3)m|=1<<(d-1);
  }
  const s=sum(a),b=SUM_BINS.findIndex(([l,h])=>s>=l&&s<=h);
  return m+":"+b;
}
export function profileLabel(key){
  const [m,b]=key.split(":").map(Number);
  const ds=[1,2,3].filter(d=>m&(1<<(d-1)));
  return (ds.length?"Distâncias presentes: "+ds.join(", "):"Sem pares a distância 1–3")+" · soma "+sumBinLabel(b);
}
export function summarize(rows,scope="all",split="2020"){
  const n=rows.length,groups=eraGroups(rows),pmap=new Map(),f=freq(rows),gapData=gaps(rows);
  for(const r of rows){let k=signature(nums(r));pmap.set(k,(pmap.get(k)||0)+1);}
  const profiles=[...pmap].map(([key,count])=>({key,count,label:profileLabel(key)})).sort((a,b)=>b.count-a.count||a.key.localeCompare(b.key));
  const perEra=groups.map(g=>({id:g.id,title:g.title,from:g.rows[0][1],to:g.rows.at(-1)[1],...uniform(g.rows)}));
  const m=perEra.filter(e=>e.p!==null).length;
  const serial=serialInfo(rows,scope);
  return {n,from:rows[0]?.[1],to:rows.at(-1)?.[1],first:rows[0]?.[0],last:rows.at(-1)?.[0],
    uniform:uniform(rows),perEra:perEra.map(e=>({...e,pAdjusted:e.p===null?null:Math.min(1,e.p*m)})),
    serial:{count:serial.count,total:serial.total,mean:serial.mean},
    backtest:backtest(rows,split),gaps:gapData,profiles,perNumber:Array.from({length:60},(_,i)=>({number:i+1,count:f[i+1],rate:n?f[i+1]/n:null,tail:gapData.tail[i+1]}))};
}
function shuffle(a,rng){
  for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;
}
export function homogeneitySetup(rows){
  const group=eraGroups(rows),N=rows.length,all=freq(rows);
  if(group.length<2||group.some(g=>g.rows.length<20))return null;
  const expected=group.map(g=>Array.from(all,x=>x*g.rows.length/N));
  const sizes=group.map(g=>g.rows.length);
  function statistic(order){
    let start=0,stat=0;
    for(let j=0;j<sizes.length;j++){
      const f=range60(),end=start+sizes[j],e=expected[j];
      for(let k=start;k<end;k++){const r=rows[order[k]];for(let i=2;i<8;i++)f[r[i]]++;}
      for(let i=1;i<=60;i++)if(e[i]>0)stat+=(f[i]-e[i])**2/e[i];
      start=end;
    }
    return stat;
  }
  const order=group.flatMap(g=>g.indices);
  return {observed:statistic(order),simulate:rng=>statistic(shuffle(order.slice(),rng))};
}
function simulateUniform(N,rng){
  const f=range60();
  for(let i=0;i<N;i++){const a=[];while(a.length<6){const n=1+Math.floor(rng()*60);if(!a.includes(n)){a.push(n);f[n]++;}}}
  return uniformStatistic(f,N);
}
const mcP=(h,B)=>(h+1)/(B+1);
export async function runAudit(rows,scope="all",B=999,{seed=20261226,onProgress=()=>{},cancelled=()=>false,yieldTask=()=>new Promise(r=>setTimeout(r,0))}={}){
  if(!B_VALUES.includes(B)&&!(Number.isInteger(B)&&B>=1&&B<=4999))throw Error("Número de simulações inválido.");
  if(!rows.length)return null;
  const N=rows.length,observed=uniform(rows).stat,hom=homogeneitySetup(rows),ser=serialInfo(rows,scope),serialOK=ser.count>=20;
  const rng=makeRng(seed);
  let uh=0,hh=0,low=0,high=0,simTotal=0;
  for(let i=0;i<B;i++){
    if(cancelled())return null;
    if(simulateUniform(N,rng)>=observed-1e-10)uh++;
    if(hom&&hom.simulate(rng)>=hom.observed-1e-10)hh++;
    if(serialOK){
      let v=0;
      for(const g of ser.groups){
        const order=shuffle(g.indices.slice(),rng);
        for(const [a,b] of g.edges)v+=overlap(ser.masks[order[a]],ser.masks[order[b]]);
      }
      if(v<=ser.total)low++;if(v>=ser.total)high++;simTotal+=v;
    }
    if((i+1)%16===0||i+1===B){onProgress(i+1,B);await yieldTask();}
  }
  if(cancelled())return null;
  const tests=[{id:"uniform",observed,p:mcP(uh,B),hits:uh}];
  if(hom)tests.push({id:"homogeneity",observed:hom.observed,p:mcP(hh,B),hits:hh});
  if(serialOK)tests.push({id:"serial",observed:ser.mean,p:Math.min(1,2*mcP(Math.min(low,high),B)),nullMean:simTotal/(B*ser.count)});
  // Referência simulada de classes estruturais, separada dos testes de hipótese.
  const ref={};const R=20000;
  for(let i=0;i<R;i++){
    const k=signature(sampleSix(rng));ref[k]=(ref[k]||0)+1;
    if((i+1)%1000===0){if(cancelled())return null;await yieldTask();}
  }
  return {B,seed,tests:tests.map(t=>({...t,pAdjusted:Math.min(1,t.p*tests.length)})),ref,R};
}
// Exemplos sintéticos são sorteados uniformemente *dentro* da classe escolhida.
// Não há pesos por frequência, atraso, teste ou resultado futuro.
export function exampleSets(key,count=3,rng=Math.random,maxAttempts=25000){
  const out=[],seen=new Set();
  for(let i=0;i<maxAttempts&&out.length<count;i++){
    const a=sampleSix(rng),id=a.join(",");
    if(signature(a)===key&&!seen.has(id)){seen.add(id);out.push(a);}
  }
  return out;
}
