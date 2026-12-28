import {adjacent,seedRandom,randomDraw,overlapReference} from "./relations-model.mjs";
export const MODEL_NAMES={uniform:"Uniforme (acaso)",frequency:"Frequência acumulada",moving:"Janela de 100 concursos",bayes:"Bayes · Beta(10,90)",hazard:"Função de risco",markov:"Markov · um concurso",graph:"Rede de coocorrência",maxent:"Log-linear · máxima entropia aproximada",ml:"Aprendizado online logístico",hybrid:"Híbrido (média fixa)"};
export const MODEL_IDS=Object.keys(MODEL_NAMES);
const range=()=>Array.from({length:60},(_,i)=>i);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const logit=p=>Math.log(p/(1-p)),sigmoid=x=>1/(1+Math.exp(-x));
const balls=r=>r.slice(2,8).map(x=>x-1);
export function normalize(raw){
 const odds=raw.map(p=>{p=clamp(Number.isFinite(p)?p:.1,.0001,.9999);return p/(1-p);});
 let lo=0,hi=1;while(odds.reduce((s,o)=>s+hi*o/(1+hi*o),0)<6)hi*=2;
 for(let j=0;j<44;j++){const a=(lo+hi)/2;if(odds.reduce((s,o)=>s+a*o/(1+a*o),0)<6)lo=a;else hi=a;}
 return odds.map(o=>((lo+hi)/2)*o/(1+((lo+hi)/2)*o));
}
export function ranking(p,seed){const rng=seedRandom(seed);return range().map(i=>({num:i+1,p:p[i],tie:rng()})).sort((a,b)=>b.p-a.p||a.tie-b.tie).map(x=>x.num);}
export function score(p,result,seed){
 const hits=new Set(result),r=ranking(p,seed),top6=r.slice(0,6).filter(x=>hits.has(x)).length,top10=r.slice(0,10).filter(x=>hits.has(x)).length;
 let brier=0,log=0;const bins=Array.from({length:5},()=>({n:0,sum:0,hits:0}));
 for(let i=0;i<60;i++){const y=+hits.has(i+1),v=clamp(p[i],1e-9,1-1e-9);brier+=(v-y)**2;log-=y*Math.log(v)+(1-y)*Math.log(1-v);const b=bins[Math.min(4,Math.floor(v/.05))];b.n++;b.sum+=v;b.hits+=y;}
 return {top6,top10,brier:brier/60,log:log/60,bins};
}
function state(){
 return {n:0,f:new Uint32Array(60),w:new Uint32Array(60),queue:[],co:new Uint32Array(3600),transition:new Uint32Array(3600),den:new Uint32Array(60),riskN:new Uint32Array(60*31),riskH:new Uint32Array(60*31),age:new Int16Array(60).fill(-1),last:null,weights:new Float64Array(11),graph:Array(60).fill(.1),maxent:Array(60).fill(.1),ess:0,fittedAt:-1};
}
function refit(s){
 if(s.n<30)return;
 const graph=range().map(i=>{let excess=0;for(let j=0;j<60;j++)if(i!==j){const expected=s.n/118;excess+=Math.max(0,(s.co[i*60+j]-expected)/Math.sqrt(expected*(117/118)));}return sigmoid(logit(.1)+clamp((excess/59-.4)*.35,-.5,.5));});
 s.graph=normalize(graph);
 const theta=range().map(i=>logit((s.f[i]+10)/(s.n+100))-logit(.1));
 const interaction=new Float64Array(3600),expected=s.n/118;for(let i=0;i<60;i++)for(let j=i+1;j<60;j++)interaction[i*60+j]=.18*clamp(Math.log((s.co[i*60+j]+8)/(expected+8)),-1,1);
 // Approximate log-linear distribution on six-element subsets: fixed-seed uniform importance sampling.
 // This is NOT a maximum-likelihood fit of pairwise parameters. Fixed shrinkage avoids optimization leakage.
 const rng=seedRandom(20261227+s.n),count=new Float64Array(60);let total=0,sq=0;
 for(let b=0;b<2048;b++){const a=randomDraw(rng);let exponent=0;for(let i=0;i<6;i++){exponent+=theta[a[i]];for(let j=i+1;j<6;j++)exponent+=interaction[a[i]*60+a[j]];}const w=Math.exp(clamp(exponent,-12,12));total+=w;sq+=w*w;for(const i of a)count[i]+=w;}
 s.ess=total*total/sq;s.maxent=normalize(range().map(i=>.65*count[i]/total+.35*.1));s.fittedAt=s.n;
}
function probabilities(s,continuous){
 if(s.n>=30&&(s.fittedAt<0||s.n-s.fittedAt>=40))refit(s);
 const uniform=Array(60).fill(.1),frequency=normalize(range().map(i=>(s.f[i]+1)/(s.n+10))),moving=normalize(range().map(i=>(s.w[i]+2)/(s.queue.length+20))),bayes=normalize(range().map(i=>(s.f[i]+10)/(s.n+100)));
 const hazard=normalize(range().map(i=>{if(!continuous||s.age[i]<0)return .1;const j=i*31+Math.min(s.age[i],30);return (s.riskH[j]+5)/(s.riskN[j]+50);}));
 const previous=s.last?balls(s.last):[],markov=normalize(range().map(i=>{if(!continuous||!previous.length)return .1;return previous.reduce((sum,j)=>sum+(s.transition[j*60+i]+5)/(s.den[j]+50),0)/6;}));
 const graph=s.graph,maxent=s.maxent;
 const feats=range().map(i=>{const a=(frequency[i]-.1)*8,b=(moving[i]-.1)*8,c=(hazard[i]-.1)*8,d=(markov[i]-.1)*8,e=(graph[i]-.1)*8;return [1,a,b,c,d,e,a*a,b*b,c*c,a*c,b*d];});
 const mlRaw=feats.map(f=>sigmoid(logit(.1)+f.reduce((v,x,j)=>v+x*s.weights[j],0)));
 const ml=normalize(mlRaw),hybrid=normalize(range().map(i=>(bayes[i]+moving[i]+hazard[i]+markov[i]+graph[i]+maxent[i]+ml[i])/7));
 return {p:{uniform,frequency,moving,bayes,hazard,markov,graph,maxent,ml,hybrid},feats,mlRaw};
}
function observe(s,row,scope,continuous,forecast){
 const a=balls(row),set=new Set(a);
 const eta=.12/Math.sqrt(1+s.n/300);
 for(let j=0;j<s.weights.length;j++){let grad=0;for(let i=0;i<60;i++)grad+=(+set.has(i)-forecast.mlRaw[i])*forecast.feats[i][j];s.weights[j]=clamp(s.weights[j]+eta*(grad/60-.008*s.weights[j]),-3,3);}
 if(!continuous)s.age.fill(-1);
 if(continuous&&s.last){for(const i of balls(s.last)){s.den[i]++;for(const j of a)s.transition[i*60+j]++;}}
 for(let i=0;i<60;i++){if(s.age[i]>=0){let j=i*31+Math.min(s.age[i],30);s.riskN[j]++;s.riskH[j]+=+set.has(i);}s.age[i]=set.has(i)?0:s.age[i]<0?-1:Math.min(30000,s.age[i]+1);}
 for(const i of a){s.f[i]++;s.w[i]++;}
 for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){s.co[a[i]*60+a[j]]++;s.co[a[j]*60+a[i]]++;}
 s.queue.push(a);if(s.queue.length>100)for(const i of s.queue.shift())s.w[i]--;s.n++;s.last=row;
}
const blank=()=>({n:0,brier:0,log:0,top6:0,top10:0,hist6:Array(7).fill(0),hist10:Array(7).fill(0),bins:Array.from({length:5},()=>({n:0,sum:0,hits:0}))});
export function runModels(rows,scope="all",fraction=.7){
 if(rows.length<60)return null;
 fraction=[.5,.6,.7,.8].includes(fraction)?fraction:.7;const cut=Math.min(rows.length-20,Math.max(30,Math.floor(rows.length*fraction))),s=state();
 const results=Object.fromEntries(MODEL_IDS.map(id=>[id,blank()]));const timeline=[];
 for(let i=0;i<rows.length;i++){
  const row=rows[i],continuous=adjacent(s.last,row,scope),f=probabilities(s,continuous);
  if(i>=cut){for(const id of MODEL_IDS){const v=score(f.p[id],row.slice(2,8),row[0]),r=results[id];r.n++;r.brier+=v.brier;r.log+=v.log;r.top6+=v.top6;r.top10+=v.top10;r.hist6[v.top6]++;r.hist10[v.top10]++;v.bins.forEach((b,j)=>{r.bins[j].n+=b.n;r.bins[j].sum+=b.sum;r.bins[j].hits+=b.hits;});}if((i-cut)%20===0||i===rows.length-1)timeline.push({contest:row[0],scores:MODEL_IDS.map(id=>results[id].brier/results[id].n)});}
  observe(s,row,scope,continuous,f);
 }
 const next=probabilities(s,true).p;
 return {cut,evaluated:rows.length-cut,first:rows[cut][0],last:rows.at(-1)[0],results,timeline,next,ess:s.ess,baseline6:Array.from({length:7},(_,h)=>overlapReference(6,h)),baseline10:Array.from({length:7},(_,h)=>overlapReference(10,h))};
}
export function evaluateRecord(item,archive){
 const row=archive.find(r=>r[0]===item.contest);if(!row)return null;
 return Object.fromEntries(MODEL_IDS.filter(id=>Array.isArray(item.p?.[id])&&item.p[id].length===60&&item.p[id].every(v=>Number.isFinite(v)&&v>=0&&v<=1)).map(id=>[id,score(item.p[id],row.slice(2,8),item.contest)]));
}
