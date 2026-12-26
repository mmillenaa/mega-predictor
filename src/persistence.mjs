// Sequências temporais máximas dentro do recorte, não previsões.
// A unidade é uma dezena em concursos sucessivos, nunca uma combinação.
import {edition} from "./data.mjs";
import {HISTORICAL_ERAS} from "./periods.mjs?v=fases-20261225";
import {scopeRows,comparisonRule} from "./coincidencias.mjs?v=fases-20261225";

const adjacent=(a,b,scope)=>scope==="virada"?edition(b)===edition(a)+1:b[0]===a[0]+1;
export const PERSISTENCE_START=HISTORICAL_ERAS.find(e=>e.id==="espaco-da-sorte").start;
export function persistenceRows(rows,period="global"){
  return period==="paulista"?rows.filter(r=>r[1]>=PERSISTENCE_START):rows;
}
// Uma linha para cada concurso elegível, em ordem cronológica.
// Não inferimos ausências nem retornos através de concursos excluídos.
export function buildTrajectory(rows,number,scope="all"){
  if(!Number.isInteger(number)||number<1||number>60)throw Error("Dezena inválida.");
  const selected=scopeRows(rows,scope),entries=[],intervals=[];
  let previous=null,segmentStart=0;
  for(let i=0;i<selected.length;i++){
    const row=selected[i],gapBefore=i>0&&!adjacent(selected[i-1],row,scope);
    if(gapBefore){previous=null;segmentStart=i;}
    const hit=row.slice(2,8).includes(number);
    const since=previous?i-previous.index:null;
    const entry={row,index:i,hit,gapBefore,since,previous:previous?.row||null,
      distance:hit&&since!=null?since:null,
      misses:hit&&since!=null?since-1:null,
      days:hit&&previous?Math.round((Date.parse(row[1])-Date.parse(previous.row[1]))/86400000):null};
    entries.push(entry);
    if(hit){if(entry.distance!=null)intervals.push(entry);previous=entry;}
  }
  const hits=entries.filter(e=>e.hit),distances=intervals.map(e=>e.distance).sort((a,b)=>a-b),n=distances.length;
  const last=entries.at(-1),tail=last?(last.hit?0:last.since):null;
  return {number,n:selected.length,entries,hits,intervals,first:hits[0]||null,last:hits.at(-1)||null,
    mean:n?distances.reduce((a,b)=>a+b,0)/n:null,
    median:n?(distances[Math.floor((n-1)/2)]+distances[Math.floor(n/2)])/2:null,
    max:n?distances.at(-1):null,min:n?distances[0]:null,
    tail,tailLowerBound:last&&tail==null?last.index-segmentStart+1:null,scope};
}

export function buildPersistence(rows,scope="all"){
  const selected=scopeRows(rows,scope),records=Array.from({length:60},(_,i)=>({number:i+1,appearances:0,runs:[],eligible:0,repeats:0}));
  const active=new Map();
  const finish=n=>{const run=active.get(n);if(run){records[n-1].runs.push(run);active.delete(n);}};
  let comparisons=0;
  for(let i=0;i<selected.length;i++){
    const row=selected[i],present=new Set(row.slice(2,8)),prev=selected[i-1];
    const continuous=i>0&&adjacent(prev,row,scope);
    if(continuous){
      comparisons++;
      for(const n of prev.slice(2,8)){records[n-1].eligible++;if(present.has(n))records[n-1].repeats++;}
    }
    for(const n of active.keys())if(!continuous||!present.has(n))finish(n);
    for(const n of present){
      records[n-1].appearances++;
      if(!active.has(n))active.set(n,[]);
      active.get(n).push(row);
    }
  }
  for(const n of active.keys())finish(n);
  let longest=0;const distribution={};
  for(const r of records){
    r.counts={};r.longest=0;
    for(const x of r.runs){
      r.counts[x.length]=(r.counts[x.length]||0)+1;
      r.longest=Math.max(r.longest,x.length);
      if(x.length>=2)distribution[x.length]=(distribution[x.length]||0)+1;
    }
    r.repeatedRuns=r.runs.filter(x=>x.length>=2).length;
    r.rate=r.eligible?r.repeats/r.eligible:null;
    longest=Math.max(longest,r.longest);
  }
  return {records,distribution,longest,comparisons,n:selected.length,scope};
}
export function orderPersistence(records,sort="longest"){
  const rate=r=>r.rate??-1;
  const longest=(a,b)=>b.longest-a.longest||b.repeatedRuns-a.repeatedRuns||b.repeats-a.repeats||a.number-b.number;
  const orders={longest,repeated:(a,b)=>b.repeatedRuns-a.repeatedRuns||longest(a,b),rate:(a,b)=>rate(b)-rate(a)||b.eligible-a.eligible||a.number-b.number,number:(a,b)=>a.number-b.number};
  return records.slice().sort(orders[sort]||longest);
}
export function selectedRuns(model,number,length="all"){
  const records=number?model.records.filter(r=>r.number===Number(number)):model.records;
  return records.flatMap(r=>r.runs.filter(x=>x.length>=2&&(length==="all"||(length==="5+"?x.length>=5:x.length===Number(length)))).map(rows=>({number:r.number,rows})))
    .sort((a,b)=>b.rows.length-a.rows.length||b.rows[0][0]-a.rows[0][0]||a.number-b.number);
}
const fmt=n=>Number(n).toLocaleString("pt-BR");
const pad=n=>String(n).padStart(2,"0");
const date=s=>s.split("-").reverse().join("/");
const pct=n=>n==null?"—":(100*n).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:2})+"%";
const note=s=>'<p class="note">'+s+'</p>';
const metric=(l,v)=>'<div class="pattern-metric"><small>'+l+'</small><strong>'+v+'</strong></div>';
const scopeName={all:"Todos os concursos",regular:"Mega-Sena comum",virada:"Mega da Virada"};
const limit=15,runLimit=5,traceLimit=20;
const decimal=n=>n==null?"—":Number(n).toLocaleString("pt-BR",{maximumFractionDigits:2});
let state=null;
const el=id=>state.root.querySelector("#"+id);
const markup=()=>`
  <h3>Persistência das dezenas</h3>
  <p>Escolha uma dezena para acompanhar sua trajetória concurso a concurso, medir o intervalo entre aparições e consultar sequências consecutivas.</p>
  <p class="note" id="persistence-context"></p>
  <div class="sky-fields nao-imprime persistence-controls">
    <div class="field"><label for="persist-number">Consultar uma dezena</label><select id="persist-number"><option value="">Todas as dezenas</option>${Array.from({length:60},(_,i)=>'<option value="'+(i+1)+'">'+pad(i+1)+'</option>').join("")}</select></div>
    <div class="field"><label for="persist-period">Recorte desta consulta</label><select id="persist-period"><option value="global">Recorte global do site</option><option value="paulista">Desde o Espaço da Sorte (09/12/2021)</option></select></div>
    <div class="field"><label for="persist-order">Ordenar por</label><select id="persist-order"><option value="longest">Maior sequência</option><option value="repeated">Mais sequências de 2 ou mais</option><option value="rate">Maior taxa de continuidade</option><option value="number">Ordem numérica</option></select></div>
  </div>
  <div id="persistence-summary"></div>
  <div id="persistence-table"></div>
  <div id="persistence-trajectory"></div>
  <div id="persistence-evidence" aria-live="polite"></div>
  <details class="lab-method"><summary>Como contamos e interpretamos essas sequências?</summary>
  <p>Uma sequência de três concursos é um único bloco de comprimento três, não dois blocos de comprimento dois. Se uma dezena aparece uma vez e depois fica ausente, inicia-se outro bloco. Lacunas de concurso ou de edição interrompem o bloco. A duração é observada no recorte escolhido; uma sequência pode continuar além dos seus limites.</p>
  <p>Distância entre aparições = número de concursos consecutivos decorridos até a próxima ocorrência (1 significa repetição imediata; 0 concursos ausentes entre elas). Não calculamos intervalos atravessando lacunas, nem antes da primeira aparição conhecida. A ausência atual é observada até o último concurso do recorte, e não um intervalo de retorno concluído. Na Virada, a unidade é a edição anual.</p>
  <p>Taxa de continuidade = repetições no concurso imediatamente seguinte / aparições com próximo concurso elegível. A última aparição sem sucessor no recorte não entra nesse denominador. A referência teórica para a mesma dezena reaparecer é 10% em sorteios uniformes e independentes. Sequências longas e taxas altas não significam que a dezena continuará a sair.</p>
  </details>
  <details class="lab-method"><summary>Hipótese material e limites da documentação</summary>
  <p>Uma dezena é um rótulo, não um identificador da bola física. O marco do Espaço da Sorte é a mudança documental de sede, não a comprovação de que o mesmo conjunto de bolas foi utilizado em todos os concursos desde então. A CAIXA informa bolas de borracha maciça com 66 g e 50 mm e aferições periódicas. O regulamento anterior menciona registros de lacres e manutenção; isso não comprova procedimentos específicos de lavagem, polimento ou substituição. Seriam necessários laudos, identificadores dos conjuntos, datas de troca e registros de manutenção associados a cada concurso para testar uma hipótese de desgaste. <a href="https://loterias.caixa.gov.br/Paginas/regras-sorteios.aspx" target="_blank" rel="noopener noreferrer">Regras atuais</a> · <a href="https://www.caixa.gov.br/downloads/loterias-comunicados-importantes/Regras_dos_sorteios.pdf" target="_blank" rel="noopener noreferrer">Regulamento anterior</a> · <a href="https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2025/12-DEZEMBRO/Mega-da-Virada-2025-conhe%C3%A7a-5-verdades-para-n%C3%A3o-cair-em-fake-news.aspx" target="_blank" rel="noopener noreferrer">CAIXA, 2025</a>.</p>
  </details>`;
function totals(){
  const m=state.model,entries=Object.entries(m.distribution).map(([k,v])=>[Number(k),v]).sort((a,b)=>a[0]-b[0]);
  const max=Math.max(1,...entries.map(x=>x[1]));
  const bars=entries.map(([k,v])=>'<button type="button" class="persistence-bar" data-persist-number="0" data-persist-length="'+k+'" aria-label="'+fmt(v)+' sequências de '+k+' concursos; consultar"><span>'+k+' seguidos</span><i style="--fill:'+100*v/max+'%"></i><strong>'+fmt(v)+'</strong></button>').join("");
  el("persistence-context").textContent=(state.period==="paulista"?"Desde 09/12/2021, dentro do recorte global · ":"Recorte global · ")+scopeName[m.scope]+" · "+fmt(m.n)+" concursos · "+fmt(m.comparisons)+" transições elegíveis. "+comparisonRule(m.scope);
  el("persistence-summary").innerHTML='<div class="pattern-metrics">'+metric("Maior sequência observada",m.longest?fmt(m.longest)+" concursos":"—")+metric("Sequências de 2 ou mais",fmt(entries.reduce((a,x)=>a+x[1],0)))+'</div>'+(bars?'<div class="persistence-bars"><p class="note">Sequências máximas por duração (clique para consultar)</p>'+bars+'</div>':note("Nenhuma repetição consecutiva no recorte."));
}
function countButton(n,k,label,v){
  return v?'<button class="persistence-link" type="button" data-persist-number="'+n+'" data-persist-length="'+k+'" aria-label="Dezena '+pad(n)+', '+label+': '+v+' sequências">'+fmt(v)+'</button>':"0";
}
function table(){
  const m=state.model,q=Number(el("persist-number").value)||0;
  const list=orderPersistence(q?m.records.filter(r=>r.number===q):m.records,el("persist-order").value);
  const pages=Math.max(1,Math.ceil(list.length/limit));state.page=Math.max(0,Math.min(state.page,pages-1));
  const rows=list.slice(state.page*limit,state.page*limit+limit).map(r=>{
    const five=Object.entries(r.counts).filter(([k])=>Number(k)>=5).reduce((n,[,v])=>n+v,0);
    return '<tr'+(state.number===r.number?' class="persistence-selected"':'')+'><th scope="row"><button class="persistence-link" type="button" data-persist-number="'+r.number+'" data-persist-length="all">'+pad(r.number)+'</button></th><td>'+fmt(r.appearances)+'</td>'+[2,3,4].map(k=>'<td>'+countButton(r.number,k,k+' concursos',r.counts[k]||0)+'</td>').join("")+'<td>'+countButton(r.number,"5+","5 ou mais",five)+'</td><td>'+fmt(r.longest)+'</td><td>'+pct(r.rate)+'<small>'+fmt(r.repeats)+' / '+fmt(r.eligible)+'</small></td></tr>';
  }).join("");
  el("persistence-table").innerHTML='<div class="table-scroll"><table class="persistence-table"><thead><tr><th>Dezena</th><th>Aparições</th><th>2</th><th>3</th><th>4</th><th>5+</th><th>Maior sequência</th><th>Continuidade</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+note("2, 3, 4 e 5+: quantidade de blocos máximos com exatamente essa duração (5+ agrupa durações maiores).")+'<div class="pagination"><span>Página '+(state.page+1)+' / '+pages+' · '+fmt(list.length)+' dezenas</span><div class="controls"><button type="button" data-persist-page="-1"'+(state.page===0?" disabled":"")+'>Anterior</button><button type="button" data-persist-page="1"'+(state.page===pages-1?" disabled":"")+'>Próxima</button></div></div>';
}

function ballRow(row,n){
  return '<span class="pattern-balls">'+row.slice(2,8).map(v=>'<span class="pattern-ball'+(v===n?' is-hit':'')+'">'+pad(v)+'</span>').join("")+'</span>';
}
function gapChart(trace){
  const {intervals,n}=trace;
  if(!intervals.length)return note("Ainda não há um intervalo de retorno completo que permita construir a curva.");
  const W=Math.min(1200,Math.max(620,intervals.length*9+50)),H=180,L=35,R=12,T=12,B=30,top=Math.max(10,Math.ceil(trace.max/10)*10);
  const x=i=>L+(W-L-R)*i/Math.max(n-1,1),y=d=>T+(H-T-B)*(1-d/top);
  const guides=[0,top/2,top].map(v=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#d7e2d4"/><text x="'+(L-6)+'" y="'+(y(v)+4)+'" text-anchor="end">'+decimal(v)+'</text>').join("");
  const path=[];let last=null;
  for(const e of intervals){const same=last&&e.previous?.[0]===last.row[0];path.push((same?"L":"M")+x(e.index).toFixed(2)+" "+y(e.distance).toFixed(2));last=e;}
  const marks=intervals.map(e=>'<circle cx="'+x(e.index).toFixed(2)+'" cy="'+y(e.distance).toFixed(2)+'" r="4" data-trace-go="'+e.row[0]+'" fill="'+(e.distance===1?'#ac4141':'#286044')+'"><title>Concurso '+fmt(e.row[0])+' · '+date(e.row[1])+' · retorno em '+fmt(e.distance)+(trace.scope==='virada'?' edições':' concursos')+'</title></circle>').join("");
  return '<div class="trajectory-chart"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Intervalos de retorno ao longo da série; eixo vertical em intervalos de sorteios"><g font-size="11" fill="#52675d">'+guides+'<text x="'+L+'" y="'+(H-8)+'">'+date(trace.entries[0].row[1])+'</text><text x="'+(W-R)+'" y="'+(H-8)+'" text-anchor="end">'+date(trace.entries.at(-1).row[1])+'</text></g><path d="'+path.join(" ")+'" stroke="#588666" fill="none" stroke-width="1.5"/>'+marks+'</svg></div>'+note("Cada ponto é uma aparição após a anterior. Vermelho: retorno imediato (distância 1). Clique num ponto para abrir o concurso; a tabela também permite navegar.")
}
function traceList(trace){return state.traceMode==="hits"?trace.hits:trace.entries;}
function jumpTrace(id){
  if(!Number.isSafeInteger(id))return;
  let t=state.trace;if(!t)return;
  let index=traceList(t).findIndex(e=>e.row[0]===id);
  if(index<0&&state.traceMode==="hits"&&t.entries.some(e=>e.row[0]===id)){state.traceMode="all";index=traceList(t).findIndex(e=>e.row[0]===id);}
  if(index<0){const status=el("trace-status");if(status)status.textContent="Concurso não encontrado no recorte.";return;}
  state.tracePage=Math.floor(index/traceLimit);state.traceFocus=id;trajectory();
  el("trace-row-"+id)?.scrollIntoView?.({block:"nearest",behavior:"smooth"});
}
function trajectory(){
  const n=Number(el("persist-number").value)||0,root=el("persistence-trajectory");
  if(!n){state.trace=null;root.innerHTML="";return;}
  if(!state.trace||state.trace.number!==n)state.trace=buildTrajectory(state.filteredRows,n,state.scope);
  const t=state.trace,unit=t.scope==="virada"?"edições":"concursos";
  const last=t.last?("#"+fmt(t.last.row[0])+" · "+date(t.last.row[1])):"Nenhuma no recorte";
  const tail=t.tail==null?(t.tailLowerBound==null?"—":"≥ "+fmt(t.tailLowerBound)):fmt(t.tail);
  const list=traceList(t),pages=Math.max(1,Math.ceil(list.length/traceLimit));
  state.tracePage=Math.max(0,Math.min(state.tracePage,pages-1));
  const rows=list.slice(state.tracePage*traceLimit,state.tracePage*traceLimit+traceLimit).map(e=>{
    let status=e.hit?'<strong class="trajectory-hit">Apareceu</strong>':'<span class="trajectory-miss">Ausente</span>';
    let distance=e.hit?(e.distance==null?'Primeira no trecho':fmt(e.distance)+' · '+fmt(e.misses)+' sem sair'):(e.since==null?'—':fmt(e.since)+' sem sair');
    return '<tr id="trace-row-'+e.row[0]+'" class="'+(e.hit?'trajectory-present ':'')+(e.row[0]===state.traceFocus?'trajectory-focus ':'')+(e.gapBefore?'trajectory-gap':'')+'"><th scope="row">'+fmt(e.row[0])+(e.gapBefore?'<small>Lacuna anterior</small>':'')+'</th><td>'+date(e.row[1])+'</td><td>'+ballRow(e.row,n)+'</td><td>'+status+'</td><td>'+distance+'</td><td>'+(e.days==null?'—':fmt(e.days))+'</td></tr>';
  }).join("");
  root.innerHTML='<div class="trajectory-panel"><h4>Trajetória da dezena '+pad(n)+'</h4>'+note((t.n?fmt(t.n)+' '+unit+' · '+date(t.entries[0].row[1])+' – '+date(t.entries.at(-1).row[1]):"Nenhum concurso no recorte")+' · última aparição: '+last)+
    '<div class="pattern-metrics trajectory-metrics">'+metric("Aparições",fmt(t.hits.length))+metric("Distância média",decimal(t.mean))+metric("Mediana",decimal(t.median))+metric("Maior distância",decimal(t.max))+metric("Ausência atual",tail)+'</div>'+
    note("Distâncias em "+unit+": 1 = saiu de novo no seguinte; 0 concursos ausentes entre as duas aparições. ≥ indica ausência observada sem aparição anterior conhecida no trecho.")+
    '<details class="lab-method" id="trajectory-graph"'+(state.traceChartOpen?' open':'')+'><summary>Evolução dos intervalos entre aparições · '+fmt(t.intervals.length)+' retornos medidos</summary>'+gapChart(t)+'</details>'+
    '<div class="trajectory-toolbar nao-imprime"><label>Exibir <select id="trace-mode"><option value="all"'+(state.traceMode==="all"?' selected':'')+'>Todos os concursos, em ordem</option><option value="hits"'+(state.traceMode==="hits"?' selected':'')+'>Somente aparições</option></select></label><div class="trajectory-jump"><label for="trace-jump">Ir ao concurso</label><input id="trace-jump" type="number" min="1" step="1" placeholder="Ex.: 3000"><button type="button" id="trace-jump-button">Ir</button></div></div>'+
    '<p class="note" id="trace-status" aria-live="polite"></p>'+
    '<div class="table-scroll"><table class="trajectory-table"><thead><tr><th>Concurso</th><th>Data</th><th>Dezenas sorteadas</th><th>Estado</th><th>Distância / ausência</th><th>Dias até retorno</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    (!rows?note("Nenhum resultado para esta seleção."):"")+
    '<div class="pagination"><span>'+fmt(list.length)+' registros · página '+(state.tracePage+1)+' / '+pages+'</span><div class="controls"><button type="button" data-trace-page="first"'+(state.tracePage===0?' disabled':'')+'>Início</button><button type="button" data-trace-page="-1"'+(state.tracePage===0?' disabled':'')+'>Anterior</button><button type="button" data-trace-page="1"'+(state.tracePage===pages-1?' disabled':'')+'>Próxima</button><button type="button" data-trace-page="last"'+(state.tracePage===pages-1?' disabled':'')+'>Fim</button></div></div></div>';
  const graph=el("trajectory-graph");if(graph)graph.ontoggle=()=>{state.traceChartOpen=graph.open;};
}
function chooseNumber(n){
  el("persist-number").value=n?String(n):"";
  state.number=0;state.length=null;state.page=0;state.runPage=0;
  state.trace=null;state.tracePage=0;state.traceMode="all";state.traceFocus=null;
  table();trajectory();evidence();
}
function refreshPersistence(){
  state.period=el("persist-period").value==="paulista"?"paulista":"global";
  state.filteredRows=persistenceRows(state.sourceRows,state.period);
  state.model=buildPersistence(state.filteredRows,state.scope);
  state.page=0;state.runPage=0;state.trace=null;state.tracePage=0;state.traceFocus=null;
  totals();table();trajectory();evidence();
}
function evidence(){
  if(state.length==null){el("persistence-evidence").innerHTML="";return;}
  const all=selectedRuns(state.model,state.number,state.length),pages=Math.max(1,Math.ceil(all.length/runLimit));
  state.runPage=Math.max(0,Math.min(state.runPage,pages-1));
  const label=state.length==="all"?"2 ou mais":state.length==="5+"?"5 ou mais":state.length;
  const cards=all.slice(state.runPage*runLimit,state.runPage*runLimit+runLimit).map(({number,rows})=>'<article class="persistence-run"><h5>Dezena '+pad(number)+' · '+fmt(rows.length)+' seguidos · '+date(rows[0][1])+' – '+date(rows.at(-1)[1])+'</h5><div class="persistence-draws">'+rows.map(r=>'<div class="persistence-draw"><strong>#'+fmt(r[0])+' · '+date(r[1])+'</strong><span class="pattern-balls">'+r.slice(2,8).map(n=>'<span class="pattern-ball'+(n===number?' is-hit':'')+'">'+pad(n)+'</span>').join("")+'</span></div>').join("")+'</div></article>').join("");
  el("persistence-evidence").innerHTML='<div class="persistence-evidence"><div class="sky-reference-head"><strong>'+(state.number?'Dezena '+pad(state.number):"Todas as dezenas")+' · '+label+' concursos seguidos</strong><span>'+fmt(all.length)+' sequências</span><button type="button" id="persist-close">Fechar</button></div>'+(cards||note("Nenhuma sequência corresponde a esta seleção."))+'<div class="pagination"><span>Página '+(state.runPage+1)+' / '+pages+'</span><div class="controls"><button type="button" data-persist-run-page="-1"'+(state.runPage===0?" disabled":"")+'>Anterior</button><button type="button" data-persist-run-page="1"'+(state.runPage===pages-1?" disabled":"")+'>Próxima</button></div></div></div>';
}
function select(number,length){if(number&&length==="all"){chooseNumber(number);el("persistence-trajectory").scrollIntoView?.({block:"nearest",behavior:"smooth"});return;}if(!number){el("persist-number").value="";state.page=0;state.trace=null;trajectory();}state.number=number;state.length=length;state.runPage=0;table();evidence();el("persistence-evidence").scrollIntoView?.({block:"nearest",behavior:"smooth"});}
export function renderPersistence(root,rows,scope){
  let hash=2166136261;for(const r of rows)for(let i=0;i<8;i++)hash=Math.imul(hash^(i===1?Number(r[i].replaceAll("-","")):r[i]),16777619);
  const key=scope+":"+rows.length+":"+hash;
  if(state?.root===root&&state.key===key)return;
  if(state?.root!==root){
    state={root,key:null,model:null,page:0,runPage:0,number:0,length:null,sourceRows:rows,scope,period:"global",trace:null,tracePage:0,traceMode:"all",traceFocus:null,traceChartOpen:false};root.innerHTML=markup();
    root.onchange=e=>{
      if(e.target.id==="persist-period"){refreshPersistence();return;}
      if(e.target.id==="persist-number"){chooseNumber(Number(el("persist-number").value)||0);return;}
      if(e.target.id==="persist-order"){state.page=0;table();return;}
      if(e.target.id==="trace-mode"){state.traceMode=e.target.value==="hits"?"hits":"all";state.tracePage=0;state.traceFocus=null;trajectory();}
    };
    root.onkeydown=e=>{if(e.key==="Enter"&&e.target.id==="trace-jump"){e.preventDefault();jumpTrace(Number(e.target.value));}};
    root.onclick=e=>{
      const go=e.target.closest("[data-trace-go]");if(go){jumpTrace(Number(go.dataset.traceGo));return;}
      if(e.target.closest("#trace-jump-button")){jumpTrace(Number(el("trace-jump").value));return;}
      const tp=e.target.closest("[data-trace-page]");if(tp){const v=tp.dataset.tracePage;state.tracePage=v==="first"?0:v==="last"?Math.max(0,Math.ceil(traceList(state.trace).length/traceLimit)-1):state.tracePage+Number(v);state.traceFocus=null;trajectory();return;}
      const b=e.target.closest("[data-persist-length]");if(b){select(Number(b.dataset.persistNumber)||0,b.dataset.persistLength);return;}
      const p=e.target.closest("[data-persist-page]");if(p){state.page+=Number(p.dataset.persistPage);table();return;}
      const r=e.target.closest("[data-persist-run-page]");if(r){state.runPage+=Number(r.dataset.persistRunPage);evidence();return;}
      if(e.target.closest("#persist-close")){state.number=0;state.length=null;table();evidence();}
    };
  }
  state.key=key;state.sourceRows=rows;state.scope=scope;refreshPersistence();
}
