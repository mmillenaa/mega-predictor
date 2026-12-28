// Análise descritiva dos concursos recebidos. Nenhuma regra gera apostas ou previsões.
import {edition} from "./data.mjs";
export const TOTAL_COMBINATIONS=50063860;
export function choose(n,k){
  if(k<0||n<k||n<0)return 0;
  let x=1;for(let i=1;i<=Math.min(k,n-k);i++)x=x*(n-i+1)/i;return Math.round(x);
}
const nums=r=>r.slice(2,8);
const fmt=x=>Number(x).toLocaleString("pt-BR",{maximumFractionDigits:2});
const pad=x=>String(x).padStart(2,"0");
const date=r=>r[1].split("-").reverse().join("/");
const label=r=>"Concurso "+r[0]+" · "+date(r);
const key=a=>a.map(pad).join("-");
const group=(arr,k,fn)=>{
  const selected=[];
  function step(start){if(selected.length===k){fn(selected.slice());return;}for(let i=start;i<=arr.length-k+selected.length;i++){selected.push(arr[i]);step(i+1);selected.pop();}}
  step(0);
};
const allNums=Array.from({length:60},(_,i)=>i+1);
export const SUM_BINS=[[0,99],[100,139],[140,179],[180,219],[220,259],[260,360]];
export const sumBinLabel=i=>i===0?"Até 99":i===5?"260 ou mais":SUM_BINS[i].join("–");
const sum=x=>x.reduce((a,b)=>a+b,0);
export function sumReference(){
  const dp=Array.from({length:7},()=>new Float64Array(361));dp[0][0]=1;
  for(let n=1;n<=60;n++)for(let k=6;k>=1;k--)for(let s=n;s<=360;s++)dp[k][s]+=dp[k-1][s-n];
  return SUM_BINS.map(([a,b])=>sum(Array.from(dp[6].slice(a,b+1)))/TOTAL_COMBINATIONS);
}
const sumRef=sumReference();
export const mirrorReference=k=>choose(30,k)*choose(30-k,6-2*k)*2**(6-2*k)/TOTAL_COMBINATIONS;
// Qui-quadrado no subespaço dos 60 totais: a extração sem reposição
// reduz a variância em relação a seis extrações independentes.
export function uniformStatistic(freq,N){
  if(!N)return 0;
  const e=N/10;return freq.slice(1).reduce((s,v)=>s+(v-e)**2/e,0)*59/54;
}
// Q(a,x), regularizada: série para P quando x<a+1, fração contínua para Q.
// logGamma usa aproximação de Lanczos.
function logGamma(z){
  const p=[676.5203681218851,-1259.1392167224028,771.3234287776531,-176.6150291621406,12.507343278686905,-.13857109526572012,9.984369578019572e-6,1.5056327351493116e-7];
  if(z<.5)return Math.log(Math.PI)-Math.log(Math.sin(Math.PI*z))-logGamma(1-z);
  z--;let x=.99999999999980993;for(let i=0;i<p.length;i++)x+=p[i]/(z+i+1);const t=z+p.length-.5;
  return .5*Math.log(2*Math.PI)+(z+.5)*Math.log(t)-t+Math.log(x);
}
export function chiSquareTail(stat,df=59){
  if(!Number.isFinite(stat)||stat<0||df<=0)return null;if(stat===0)return 1;
  const a=df/2,x=stat/2,front=Math.exp(-x+a*Math.log(x)-logGamma(a));
  if(x<a+1){let term=1/a,s=term;for(let i=1;i<1000;i++){term*=x/(a+i);s+=term;if(Math.abs(term)<Math.abs(s)*1e-14)break;}return Math.max(0,Math.min(1,1-s*front));}
  const tiny=1e-300;let b=x+1-a,c=1/tiny,d=1/b,h=d;
  for(let i=1;i<1000;i++){const an=-i*(i-a);b+=2;d=an*d+b;if(Math.abs(d)<tiny)d=tiny;c=b+an/c;if(Math.abs(c)<tiny)c=tiny;d=1/d;const delta=d*c;h*=delta;if(Math.abs(delta-1)<1e-14)break;}
  return Math.max(0,Math.min(1,h*front));
}
const emptyFreq=()=>Array(61).fill(0);
function uniform(rows){const f=emptyFreq();for(const r of rows)for(const n of nums(r))f[n]++;const stat=uniformStatistic(f,rows.length);return {N:rows.length,f,stat,p:rows.length>=50?chiSquareTail(stat):null};}
function allGroups(k,map,predicate=()=>true){
  const out=[];group(allNums,k,a=>{if(predicate(a)){const id=key(a),hits=map.get(id)||[];out.push({id,numbers:a,hits,count:hits.length});}});
  return out.sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));
}
function add(map,id,i){let v=map.get(id);if(!v)map.set(id,v=[]);v.push(i);}
// Soma C(frequência do grupo,2) para cada grupo de k dezenas.
// Um par de concursos com j dezenas comuns contribui C(j,k) vezes.
// Subtraindo as categorias superiores, obtemos os totais exatos sem
// guardar milhões de pares nem alterar a lista detalhada de 4 a 6.
function exactOverlapStats(rows,byNumber,pairMap,tripleMap,almost){
  // Cada linha conta os OUTROS concursos com exatamente k dezenas comuns.
  // As frequências dos subconjuntos incluem o próprio jogo: subtraímos 1.
  // Inversão dos momentos binomiais evita materializar milhões de pares.
  const perContest=rows.map(()=>Array(7).fill(0));
  for(const hit of almost){
    perContest[hit.a][hit.size]++;
    perContest[hit.b][hit.size]++;
  }
  const pairCounts=Array(7).fill(0),contestCounts=Array(7).fill(0),maximumCounts=Array(7).fill(0);
  let isolated=0;
  for(let i=0;i<rows.length;i++){
    const counts=perContest[i],a=nums(rows[i]).slice().sort((x,y)=>x-y);
    const moments=[rows.length-1,0,0,0];
    for(const n of a)moments[1]+=byNumber[n].length-1;
    group(a,2,t=>{moments[2]+=pairMap.get(key(t)).length-1;});
    group(a,3,t=>{moments[3]+=tripleMap.get(key(t)).length-1;});
    for(let k=3;k>=0;k--){
      counts[k]=moments[k];
      for(let j=k+1;j<=6;j++)counts[k]-=choose(j,k)*counts[j];
    }
    for(let k=0;k<=6;k++){
      pairCounts[k]+=counts[k];
      if(counts[k]>0)contestCounts[k]++;
    }
    if(!counts.slice(1).some(n=>n>0))isolated++;
    // Categoria exclusiva: guarda apenas a maior coincidência com OUTRO
    // concurso. Com menos de dois concursos, não existe comparação.
    const maximum=counts.findLastIndex(n=>n>0);
    if(maximum>=0)maximumCounts[maximum]++;
  }
  // Cada par não ordenado foi contado nas duas pontas. A participação
  // por categoria, ao contrário, conta cada concurso apenas uma vez.
  return {pairCounts:pairCounts.map(n=>n/2),contestCounts,maximumCounts,perContest,isolated};
}
export function buildPatternLab(input,scope="all"){
  const rows=input.filter(r=>scope==="all"||(scope==="virada"?edition(r)!==null:edition(r)===null)).slice().sort((a,b)=>a[0]-b[0]);
  const N=rows.length,frequencies=uniform(rows),byNumber=Array.from({length:61},()=>[]),pairMap=new Map(),tripleMap=new Map(),quartets=new Map(),almostMap=new Map();
  const mirrorGroups=Array.from({length:4},()=>[]),sumGroups=Array.from({length:6},()=>[]),sums=[],mirrorMatches=[];
  let low=null,high=null,apDraws=0,apCount=0;
  for(let i=0;i<N;i++){
    const a=nums(rows[i]).slice().sort((x,y)=>x-y),set=new Set(a);
    for(const n of a)byNumber[n].push(i);
    group(a,2,t=>add(pairMap,key(t),i));
    let ap=false;
    group(a,3,t=>{add(tripleMap,key(t),i);if(t[1]-t[0]===t[2]-t[1]){ap=true;apCount++;}});
    if(ap)apDraws++;
    group(a,4,t=>{const id=key(t);for(const j of quartets.get(id)||[]){
      const pk=j+":"+i;if(!almostMap.has(pk)){const common=nums(rows[j]).filter(n=>set.has(n));almostMap.set(pk,{a:j,b:i,common,size:common.length});}
    }add(quartets,id,i);});
    const mirror=a.filter(n=>n<=30&&set.has(61-n)).map(n=>[n,61-n]);mirrorMatches[i]=mirror;mirrorGroups[mirror.length].push(i);
    const s=sum(a);sums[i]=s;const bin=SUM_BINS.findIndex(([a,b])=>s>=a&&s<=b);sumGroups[bin].push(i);
    if(low===null||s<sums[low])low=i;if(high===null||s>sums[high])high=i;
  }
  const gaps=allNums.map(n=>{
    const a=byNumber[n];let length=-1,prev=null,next=null;
    for(let j=1;j<a.length;j++){const g=a[j]-a[j-1]-1;if(g>length){length=g;prev=a[j-1];next=a[j];}}
    return {n,length,prev,next,tail:a.length?N-1-a.at(-1):N};
  }).sort((a,b)=>b.length-a.length||a.n-b.n);
  const pairs=allGroups(2,pairMap),triples=allGroups(3,tripleMap),progressions=triples.filter(t=>t.numbers[1]-t.numbers[0]===t.numbers[2]-t.numbers[1]);
  const almost=[...almostMap.values()].sort((a,b)=>b.size-a.size||b.b-a.b||b.a-a.a);
  const overlap=exactOverlapStats(rows,byNumber,pairMap,tripleMap,almost),overlapCounts=overlap.pairCounts;
  return {rows,N,frequencies,byNumber,pairs,triples,progressions,apDraws,apCount,almost,overlapCounts,overlapContestCounts:overlap.contestCounts,maxOverlapCounts:overlap.maximumCounts,overlapPartnersByContest:overlap.perContest,isolatedContestCount:overlap.isolated,mirrorGroups,mirrorMatches,sumGroups,sums,mean:N?sum(sums)/N:null,low,high,gaps,
    before:uniform(rows.filter(r=>r[0]<1140)),after:uniform(rows.filter(r=>r[0]>=1140))};
}
export function simulateUniform(N,rng=Math.random){
  const f=emptyFreq();
  for(let i=0;i<N;i++){
    const drawn=[];
    while(drawn.length<6){const n=1+Math.floor(rng()*60);if(!drawn.includes(n)){drawn.push(n);f[n]++;}}
  }
  return uniformStatistic(f,N);
}
const state={model:null,root:null,scope:null,input:null,ui:null,token:0};
const balls=(a,hi=a)=>'<span class="pattern-balls">'+a.map(n=>'<span class="pattern-ball'+(hi.includes(n)?' is-hit':'')+'">'+pad(n)+'</span>').join("")+'</span>';
const draw=(r,hi=nums(r),extra="")=>'<div class="pattern-draw"><span>'+label(r)+(extra?' · '+extra:"")+'</span>'+balls(nums(r),hi)+'</div>';
const note=s=>'<p class="note">'+s+'</p>';
const metric=(name,v)=>'<div class="pattern-metric"><small>'+name+'</small><strong>'+v+'</strong></div>';
const empty=()=>'<p class="empty">Nenhum resultado neste recorte.</p>';
const btn=(text,action,value="",disabled=false)=>'<button type="button" data-p-action="'+action+'" data-p-value="'+value+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
const sec=(id,title,desc,body,green=false)=>'<section id="'+id+'" class="card pattern-card'+(green?' pattern-green':'')+'"><h3>'+title+'</h3><p>'+desc+'</p>'+body+'</section>';
function pagebar(id,page,len,size){const total=Math.max(1,Math.ceil(len/size));return '<div class="pattern-page"><small>'+fmt(len)+' itens · Página '+(page+1)+' / '+total+'</small><div>'+btn("Anterior",id,-1,page===0)+" "+btn("Próxima",id,1,page>=total-1)+'</div></div>';}
const clampPage=(p,len,size)=>Math.max(0,Math.min(p,Math.max(0,Math.ceil(len/size)-1)));
function pText(v){return v===null?"Amostra pequena":v<.000001?"&lt; 0,000001":v.toLocaleString("pt-BR",{maximumFractionDigits:6});}
const find=id=>state.root.querySelector("#"+id);
function set(id,html){const el=find(id);if(el)el.innerHTML=html;}
const entryList=(idx,highlight=()=>[],extra=()=>"")=>idx.length?'<div class="pattern-evidence-list">'+idx.map(i=>draw(state.model.rows[i],highlight(i),extra(i))).join("")+'</div>':empty();
function barRows(values,action){
  const max=Math.max(1,...values.flatMap(v=>[v.count,v.expected||0]));
  return '<div class="pattern-bars" aria-label="Gráfico de barras; selecione uma categoria">'+values.map(v=>'<button type="button" class="pattern-bar-row'+(v.active?' is-selected':'')+'" data-p-action="'+action+'" data-p-value="'+v.id+'" aria-pressed="'+Boolean(v.active)+'" title="'+v.count+' observado'+(v.expected===undefined?'':'; '+fmt(v.expected)+' esperado')+'"><span class="pattern-bar-label">'+v.label+'</span><span class="pattern-track"><i style="width:'+100*v.count/max+'%"></i>'+(v.expected===undefined?'':'<b style="left:'+100*v.expected/max+'%"></b>')+'</span><span class="pattern-bar-value">'+fmt(v.count)+(v.expected===undefined?'':'<small>ref. '+fmt(v.expected)+'</small>')+'</span></button>').join("")+'</div>';
}
const refs=note('<span class="pattern-key">■</span> Observado &nbsp; <span class="pattern-ref-key">│</span> Referência matemática');
function uniformMarkup(){
  const {model:m,ui:u}=state,f=m.frequencies.f,e=m.N/10,max=Math.max(1,e,...f),n=u.uniformNumber;
  const graph='<div class="pattern-frequency-scroll"><div class="pattern-frequency" aria-label="Gráfico de frequência das 60 dezenas">'+allNums.map(i=>'<button type="button" data-p-action="uniform-number" data-p-value="'+i+'" class="'+(i===n?'is-selected':'')+'" title="Dezena '+pad(i)+': '+f[i]+' aparições; referência '+fmt(e)+'" aria-label="Dezena '+pad(i)+', '+f[i]+' aparições"><span class="pattern-frequency-track"><i style="height:'+100*f[i]/max+'%"></i><b style="bottom:'+100*e/max+'%"></b></span><small>'+pad(i)+'</small></button>').join("")+'</div></div>';
  const table='<div class="table-scroll"><table><thead><tr><th>Recorte</th><th>Concursos</th><th>Estatística</th><th>Valor-p aproximado</th></tr></thead><tbody>'+[["Antes de 1.140",m.before],["A partir de 1.140",m.after],["Seleção atual",m.frequencies]].map(([name,v])=>'<tr><th>'+name+'</th><td>'+fmt(v.N)+'</td><td>'+fmt(v.stat)+'</td><td>'+pText(v.p)+'</td></tr>').join("")+'</tbody></table></div>';
  const selected=m.byNumber[n]||[],page=clampPage(u.uniformPage,selected.length,8);u.uniformPage=page;
  return '<div class="pattern-metrics">'+metric("Aparições esperadas por dezena",fmt(e))+metric("Valor-p aproximado",pText(m.frequencies.p))+'</div>'+note("Clique em uma coluna ou escolha uma dezena para consultar seus concursos. Valores-p avaliam a dispersão do conjunto, não a chance de ganhar.")+graph+refs+'<div class="field pattern-field"><label for="p-number">Dezena em destaque</label><select id="p-number">'+allNums.map(i=>'<option value="'+i+'"'+(i===n?' selected':'')+'>'+pad(i)+'</option>').join("")+'</select></div><div class="pattern-metrics">'+metric("Dezena",balls([n]))+metric("Aparições",fmt(f[n]))+'</div>'+entryList(selected.slice(page*8,page*8+8),()=>[n])+pagebar("uniform-page",page,selected.length,8)+table+note("Qui-quadrado ajustado pela covariância da extração sem reposição (59 graus de liberdade). O corte 1.140 é exploratório; não é prova de causa mecânica. Valores-p não são exibidos abaixo de 50 concursos.");
}
function rankMarkup(kind){
  const m=state.model,u=state.ui[kind],list=m[kind],k=kind==="pairs"?2:3,expected=m.N*choose(60-k,6-k)/TOTAL_COMBINATIONS;
  const terms=u.query.trim().split(/\D+/).filter(Boolean).map(Number),filtered=terms.length?list.filter(d=>terms.every(n=>d.numbers.includes(n))):list;
  u.page=clampPage(u.page,filtered.length,12);
  const top=filtered.slice(0,8);
  const graph=barRows(top.map(d=>({id:d.id,label:balls(d.numbers),count:d.count,expected,active:u.selected===d.id})),"rank-"+kind);
  const selected=list.find(d=>d.id===u.selected);
  const page=selected?clampPage(u.matchPage,selected.count,8):0;u.matchPage=page;
  const table='<div class="table-scroll"><table class="pattern-ranking"><thead><tr><th>Dezenas</th><th>Aparições</th><th>Concursos</th></tr></thead><tbody>'+filtered.slice(u.page*12,u.page*12+12).map(d=>'<tr><th>'+balls(d.numbers)+'</th><td>'+fmt(d.count)+'</td><td>'+btn("Consultar","rank-"+kind,d.id)+'</td></tr>').join("")+'</tbody></table></div>';
  return '<div class="pattern-metrics">'+metric("Grupos possíveis",fmt(list.length))+metric("Espera por grupo",fmt(expected))+(kind==="progressions"?metric("Concursos com progressão",fmt(m.apDraws))+metric("Trios encontrados",fmt(m.apCount)):"")+'</div><div class="field pattern-field"><label for="p-search-'+kind+'">Buscar dezenas do grupo</label><input id="p-search-'+kind+'" autocomplete="off" placeholder="Ex.: 05 27" value="'+u.query.replace(/[^\d ,;-]/g,"")+'"></div><div id="p-rank-body-'+kind+'">'+graph+refs+(filtered.length?table:empty())+pagebar("rank-page-"+kind,u.page,filtered.length,12)+(selected?'<div class="pattern-detail"><h4>Concursos: '+balls(selected.numbers)+' · '+fmt(selected.count)+' ocorrências</h4>'+entryList(selected.hits.slice(page*8,page*8+8),()=>selected.numbers)+pagebar("match-page-"+kind,page,selected.count,8)+'</div>':note("Toque em uma barra ou em Consultar para ver as seis dezenas sorteadas."))+'</div>';
}
function overlapSummaryMarkup(m){
  if(m.N<2)return '<p class="note" id="p-almost-small-note">É preciso haver pelo menos dois concursos no recorte para calcular coincidências históricas.</p>';
  const percent=n=>(100*n/m.N).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:4})+"%";
  const countText=n=>fmt(n)+(n===1?" concurso":" concursos")+" ("+percent(n)+")";
  const items=[6,5,4,3,2,1].map(k=>k+(k===1?" dezena: ":" dezenas: ")+countText(m.overlapContestCounts[k]));
  return '<p class="note" id="p-almost-small-note">Concursos distintos com pelo menos uma coincidência exata de cada tamanho (base: '+fmt(m.N)+' concursos): '+items.join("; ")+'. Sem nenhuma dezena em comum com qualquer outro concurso do recorte: '+countText(m.isolatedContestCount)+'. Cada concurso entra uma única vez por categoria, independentemente de quantas coincidências tenha. Pode aparecer em várias categorias, portanto os percentuais não somam 100%. Nenhuma coincidência histórica altera a chance de uma combinação em um sorteio independente.</p>';
}
function maxOverlapMarkup(m){
  const title='<details class="lab-method" id="p-almost-max-detail"><summary>Maior coincidência por concurso — distribuição exclusiva</summary>';
  if(m.N<2)return title+note("É preciso haver pelo menos dois concursos no recorte para calcular a maior coincidência.")+'</details>';
  // Arredondamento por maiores restos: a soma visível é exatamente 100%.
  const scale=1000000;
  const rates=m.maxOverlapCounts.map((n,k)=>{
    const raw=n*scale/m.N,units=Math.floor(raw);
    return {k,units,remainder:raw-units};
  });
  const remaining=scale-rates.reduce((sum,r)=>sum+r.units,0);
  const order=rates.slice().sort((a,b)=>b.remainder-a.remainder||b.k-a.k);
  for(let i=0;i<remaining;i++)order[i].units++;
  const percent=k=>(rates[k].units/10000).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:4})+"%";
  const rows=[6,5,4,3,2,1,0].map(k=>'<tr><th scope="row">'+k+(k===1?' dezena':' dezenas')+'</th><td class="num">'+fmt(m.maxOverlapCounts[k])+'</td><td class="num">'+percent(k)+'</td></tr>').join("");
  return title+note("Cada concurso é classificado somente pela sua maior coincidência com qualquer outro concurso do recorte, em qualquer data. Exemplo: quem tem um gêmeo de cinco dezenas não entra nas categorias de quatro ou três. Zero significa que não há nenhuma dezena em comum com qualquer outro concurso. Esta distribuição é complementar e não altera as estatísticas de pares nem a nota anterior.")+'<div class="table-scroll"><table class="pattern-ranking" aria-label="Maior coincidência por concurso"><thead><tr><th scope="col">Maior coincidência</th><th scope="col" class="num">Concursos</th><th scope="col" class="num">Proporção</th></tr></thead><tbody>'+rows+'</tbody><tfoot><tr><th scope="row">Total</th><td class="num">'+fmt(m.N)+'</td><td class="num">100%</td></tr></tfoot></table></div></details>';
}
function almostMarkup(){
  const m=state.model,u=state.ui,total=choose(m.N,2),values=[4,5,6].map(id=>({id,label:id+" em comum",count:m.overlapCounts[id],expected:total*choose(6,id)*choose(54,6-id)/TOTAL_COMBINATIONS}));
  const list=m.almost.filter(x=>x.size===u.almostSize);u.almostPage=clampPage(u.almostPage,list.length,5);
  return barRows(values.map(v=>({...v,active:v.id===u.almostSize})),"almost-size")+refs+note("As barras e detalhes mostram pares de concursos com exatamente quatro, cinco ou seis dezenas em comum, inclusive em datas distantes. A nota ao final conta concursos distintos, não pares.")+(list.length?list.slice(u.almostPage*5,u.almostPage*5+5).map(x=>'<div class="pattern-detail"><h4>'+x.size+' dezenas em comum '+balls(x.common)+'</h4>'+draw(m.rows[x.a],x.common)+draw(m.rows[x.b],x.common)+'</div>').join(""):empty())+pagebar("almost-page",u.almostPage,list.length,5)+overlapSummaryMarkup(m)+maxOverlapMarkup(m);
}
function mirrorMarkup(){
  const m=state.model,u=state.ui,list=m.mirrorGroups[u.mirror];u.mirrorPage=clampPage(u.mirrorPage,list.length,8);
  const values=m.mirrorGroups.map((a,i)=>({id:i,label:i+" "+(i===1?"par":"pares"),count:a.length,expected:m.N*mirrorReference(i),active:u.mirror===i}));
  return barRows(values,"mirror-size")+refs+(list.length?list.slice(u.mirrorPage*8,u.mirrorPage*8+8).map(i=>'<div class="pattern-detail">'+draw(m.rows[i],m.mirrorMatches[i].flat())+'<div class="pattern-mirrors">'+m.mirrorMatches[i].map(p=>'<span>'+balls([p[0]])+' <small>+</small> '+balls([p[1]])+' <small>= 61</small>'+'</span>').join("")+'</div></div>').join(""):empty())+pagebar("mirror-page",u.mirrorPage,list.length,8);
}
function sumMarkup(){
  const m=state.model,u=state.ui,list=m.sumGroups[u.sumBin];u.sumPage=clampPage(u.sumPage,list.length,8);
  return '<div class="pattern-metrics">'+metric("Soma média observada",m.mean===null?"—":fmt(m.mean))+metric("Soma média teórica","183")+'</div>'+barRows(m.sumGroups.map((a,i)=>({id:i,label:sumBinLabel(i),count:a.length,expected:m.N*sumRef[i],active:u.sumBin===i})),"sum-bin")+refs+(m.N?'<div class="pattern-records"><div class="pattern-detail"><h4>Menor soma · '+m.sums[m.low]+'</h4>'+draw(m.rows[m.low])+'</div><div class="pattern-detail"><h4>Maior soma · '+m.sums[m.high]+'</h4>'+draw(m.rows[m.high])+'</div></div>':"")+(m.N>1&&m.rows[m.low][1]!==m.rows[m.high][1]&&m.rows[m.low][1].slice(5)===m.rows[m.high][1].slice(5)?note("Curiosidade: os dois recordes de soma ocorreram no mesmo dia e mês, em anos distintos. Uma coincidência encontrada retrospectivamente."):"")+'<h4>Concursos da faixa '+sumBinLabel(u.sumBin)+'</h4>'+entryList(list.slice(u.sumPage*8,u.sumPage*8+8),i=>nums(m.rows[i]),i=>"Soma "+m.sums[i])+pagebar("sum-page",u.sumPage,list.length,8);
}
function gapMarkup(){
  const m=state.model,u=state.ui,list=m.gaps.filter(v=>v.length>=0);u.gapPage=clampPage(u.gapPage,list.length,12);
  const d=list.find(x=>x.n===u.gapNumber);
  return barRows(list.slice(0,8).map(v=>({id:v.n,label:balls([v.n]),count:v.length,active:v.n===u.gapNumber})),"gap-number")+note("O gráfico mede máximos completos entre duas aparições. Contamos exclusivamente concursos elegíveis deste recorte; não se trata de dias nem de atraso preditivo.")+(d?'<div class="pattern-detail"><h4>'+balls([d.n])+' · '+fmt(d.length)+' concursos sem aparecer</h4>'+draw(m.rows[d.prev],[d.n])+draw(m.rows[d.next],[d.n])+'</div>':empty())+'<div class="table-scroll"><table class="pattern-ranking"><thead><tr><th>Dezena</th><th>Maior ausência completa</th><th>Consulta</th></tr></thead><tbody>'+list.slice(u.gapPage*12,u.gapPage*12+12).map(v=>'<tr><th>'+balls([v.n])+'</th><td>'+fmt(v.length)+'</td><td>'+btn("Consultar","gap-number",v.n)+'</td></tr>').join("")+'</tbody></table></div>'+pagebar("gap-page",u.gapPage,list.length,12);
}
function initialUi(model){
  const rank=()=>({page:0,matchPage:0,query:"",selected:null});
  const best=model.frequencies.f.slice(1).reduce((a,b,i,arr)=>b>arr[a]?i:a,0)+1;
  return {uniformNumber:best,uniformPage:0,pairs:rank(),triples:rank(),progressions:rank(),almostSize:5,almostPage:0,mirror:model.mirrorGroups.reduce((max,g,i)=>g.length?i:max,0),mirrorPage:0,sumBin:3,sumPage:0,gapNumber:model.gaps[0].n,gapPage:0};
}
function sectionBody(id,markup){return '<div id="'+id+'">'+markup+'</div>';}
export function renderPatternLab(root,input,scope="all"){
  if(!root?.dataset?.patternLab)return;
  if(state.root===root&&state.input===input&&state.scope===scope)return;
  state.token++;state.root=root;state.input=input;state.scope=scope;state.model=buildPatternLab(input,scope);state.ui=initialUi(state.model);
  const m=state.model;
  root.innerHTML='<div class="pattern-lab-heading"><h3>Outras coincidências do acaso</h3><p class="note">'+fmt(m.N)+' concursos no recorte atual. Todos os gráficos são recalculados com os filtros acima, não são números fixos.</p></div>'+
    sec("p-uniform","Auditoria estatística da uniformidade","As 60 dezenas aparecem com frequências semelhantes? Compare os registros com o modelo de seis extrações uniformes sem reposição.",sectionBody("p-uniform-body",uniformMarkup()),true)+
    sec("p-pairs","Pares recorrentes — todas as distâncias","A associação entre duas dezenas é contada mesmo quando estão longe no volante.",sectionBody("p-pairs-body",rankMarkup("pairs")))+
    sec("p-triples","Trios recorrentes","Todos os grupos possíveis de três dezenas, inclusive aqueles que nunca apareceram.",sectionBody("p-triples-body",rankMarkup("triples")),true)+
    sec("p-arith","Progressões aritméticas","Três dezenas igualmente espaçadas: por exemplo, 09–25–41. Um concurso pode conter mais de uma progressão.",sectionBody("p-arith-body",rankMarkup("progressions")))+
    sec("p-almost","Concursos quase idênticos","Quais sorteios de quaisquer datas compartilham quatro, cinco ou seis dezenas?",sectionBody("p-almost-body",almostMarkup()),true)+
    sec("p-mirror","Dezenas espelhadas","Dezenas complementares cuja soma é 61, como 03 e 58. Até três pares podem aparecer no mesmo sorteio.",sectionBody("p-mirror-body",mirrorMarkup()))+
    sec("p-sum","Soma das seis dezenas","Compare a curva histórica das somas com as probabilidades combinatórias exatas e descubra os concursos extremos.",sectionBody("p-sum-body",sumMarkup()),true)+
    sec("p-gap","Recordes de ausência","As maiores distâncias entre aparições da mesma dezena. A ausência passada não altera a chance futura.",sectionBody("p-gap-body",gapMarkup()))+
    sec("p-sim","Laboratório de Monte Carlo","O computador simula histórias fictícias da Mega-Sena, com a mesma quantidade de concursos e sem favorecer nenhuma dezena. Se apenas 1 de 500 séries apresentar frequências tão desiguais quanto as reais ou mais, essa desigualdade é incomum sob o modelo uniforme. Isso não comprova irregularidades nem permite prever sorteios.",'<div class="field pattern-field"><label for="p-sim-count">Séries simuladas</label><select id="p-sim-count"><option value="100">100</option><option value="500">500</option><option value="1000">1.000</option></select></div><button type="button" data-p-action="simulate" data-p-value=""'+(m.N?'':' disabled')+'>Executar simulação</button><div id="p-sim-output" aria-live="polite">'+note("A simulação roda no próprio dispositivo. Não gera jogos recomendados.")+'</div>',true);
  root.onclick=handleClick;
  root.onchange=e=>{if(e.target.id==="p-number"){state.ui.uniformNumber=Number(e.target.value);state.ui.uniformPage=0;set("p-uniform-body",uniformMarkup());}};
  root.oninput=e=>{
    const k=e.target.id?.replace("p-search-","");if(!["pairs","triples","progressions"].includes(k))return;
    const u=state.ui[k];u.query=e.target.value;u.page=0;u.matchPage=0;u.selected=null;
    // Recria somente o resultado, preservando o campo de digitação e o foco.
    const temp=document.createElement("div");temp.innerHTML=rankMarkup(k);
    const old=find("p-rank-body-"+k),next=temp.querySelector("#p-rank-body-"+k);
    if(old&&next)old.innerHTML=next.innerHTML;
  };
}
function handleClick(e){
  const button=e.target.closest("button[data-p-action]");if(!button||!state.root.contains(button))return;
  const action=button.dataset.pAction,v=button.dataset.pValue,u=state.ui;
  for(const k of ["pairs","triples","progressions"]){
    if(["rank-"+k,"rank-page-"+k,"match-page-"+k].includes(action)){
      if(action==="rank-"+k){u[k].selected=v;u[k].matchPage=0;}
      else if(action==="rank-page-"+k)u[k].page+=Number(v);
      else u[k].matchPage+=Number(v);
      set(k==="progressions"?"p-arith-body":"p-"+k+"-body",rankMarkup(k));
      if(action==="rank-"+k)find(k==="progressions"?"p-arith-body":"p-"+k+"-body")?.querySelector(".pattern-detail")?.scrollIntoView({block:"nearest"});
      return;
    }
  }
  if(action==="uniform-number"){u.uniformNumber=Number(v);u.uniformPage=0;}
  if(action==="uniform-page")u.uniformPage+=Number(v);
  if(action.startsWith("uniform-"))set("p-uniform-body",uniformMarkup());
  if(action==="almost-size"){u.almostSize=Number(v);u.almostPage=0;}
  if(action==="almost-page")u.almostPage+=Number(v);
  if(action.startsWith("almost-"))set("p-almost-body",almostMarkup());
  if(action==="mirror-size"){u.mirror=Number(v);u.mirrorPage=0;}
  if(action==="mirror-page")u.mirrorPage+=Number(v);
  if(action.startsWith("mirror-"))set("p-mirror-body",mirrorMarkup());
  if(action==="sum-bin"){u.sumBin=Number(v);u.sumPage=0;}
  if(action==="sum-page")u.sumPage+=Number(v);
  if(action.startsWith("sum-"))set("p-sum-body",sumMarkup());
  if(action==="gap-number")u.gapNumber=Number(v);
  if(action==="gap-page")u.gapPage+=Number(v);
  if(action.startsWith("gap-"))set("p-gap-body",gapMarkup());
  if(action==="simulate")runSimulation(button);
}
function runSimulation(button){
  const m=state.model,R=Number(find("p-sim-count")?.value)||100,token=++state.token;
  if(!m.N||![100,500,1000].includes(R))return;
  button.disabled=true;let done=0,hits=0;const stats=[];
  const chunk=()=>{
    if(state.token!==token)return;
    const stop=Math.min(R,done+5);
    for(;done<stop;done++){const value=simulateUniform(m.N);stats.push(value);if(value>=m.frequencies.stat)hits++;}
    set("p-sim-output",'<progress max="'+R+'" value="'+done+'"></progress>'+note(fmt(done)+" de "+fmt(R)+" séries simuladas."));
    if(done<R)setTimeout(chunk,0);
    else{button.disabled=false;set("p-sim-output",'<div class="pattern-metrics">'+metric("Séries com desigualdade igual ou superior à histórica",fmt(hits)+" / "+fmt(R))+metric("Frequência estimada no acaso (com ajuste)",((hits+1)/(R+1)*100).toLocaleString("pt-BR",{maximumFractionDigits:2})+"%")+'</div>'+simulationChart(stats,m.frequencies.stat)+note("Resultado variável a cada execução. O valor não é uma probabilidade de viés ou de ganhar; testes exploratórios exigem validação independente."));}
  };
  setTimeout(chunk,0);
}

function simulationChart(stats,observed){
  const max=Math.max(1,...stats,observed),step=Math.ceil(max/10),bins=Array(10).fill(0);
  for(const v of stats)bins[Math.min(9,Math.floor(v/step))]++;
  const height=Math.max(1,...bins);
  return '<div class="pattern-sim-chart" aria-label="Histograma da dispersão nas séries simuladas"><div class="pattern-sim-columns">'+bins.map((n,i)=>'<div title="'+fmt(i*step)+' até '+fmt((i+1)*step)+': '+n+' séries"><i style="height:'+100*n/height+'%"></i><small>'+fmt(i*step)+'</small></div>').join("")+'<b class="pattern-sim-observed" style="left:'+Math.min(99.9,100*observed/(10*step))+'%" title="Dispersão da série histórica: '+fmt(observed)+'"></b></div></div>'+note("Barras: séries simuladas. Linha vermelha: estatística histórica ("+fmt(observed)+"). Eixo horizontal: dispersão.");
}
