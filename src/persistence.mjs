// Sequências temporais máximas dentro do recorte, não previsões.
// A unidade é uma dezena em concursos sucessivos, nunca uma combinação.
import {edition} from "./data.mjs";
import {scopeRows,comparisonRule} from "./coincidencias.mjs?v=fases-20261225";

const adjacent=(a,b,scope)=>scope==="virada"?edition(b)===edition(a)+1:b[0]===a[0]+1;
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
const limit=15,runLimit=5;
let state=null;
const el=id=>state.root.querySelector("#"+id);
const markup=()=>`
  <h3>Persistência das dezenas</h3>
  <p>Quando uma dezena continua aparecendo em dois, três ou mais concursos seguidos, contamos uma única sequência de duração máxima. Clique nas contagens para ver as datas e resultados originais lado a lado.</p>
  <p class="note" id="persistence-context"></p>
  <div id="persistence-summary"></div>
  <div class="sky-fields nao-imprime persistence-controls">
    <div class="field"><label for="persist-number">Consultar uma dezena</label><select id="persist-number"><option value="">Todas as dezenas</option>${Array.from({length:60},(_,i)=>'<option value="'+(i+1)+'">'+pad(i+1)+'</option>').join("")}</select></div>
    <div class="field"><label for="persist-order">Ordenar por</label><select id="persist-order"><option value="longest">Maior sequência</option><option value="repeated">Mais sequências de 2 ou mais</option><option value="rate">Maior taxa de continuidade</option><option value="number">Ordem numérica</option></select></div>
  </div>
  <div id="persistence-table"></div>
  <div id="persistence-evidence" aria-live="polite"></div>
  <details class="lab-method"><summary>Como contamos e interpretamos essas sequências?</summary>
  <p>Uma sequência de três concursos é um único bloco de comprimento três, não dois blocos de comprimento dois. Se uma dezena aparece uma vez e depois fica ausente, inicia-se outro bloco. Lacunas de concurso ou de edição interrompem o bloco. A duração é observada no recorte escolhido; uma sequência pode continuar além dos seus limites.</p>
  <p>Taxa de continuidade = repetições no concurso imediatamente seguinte / aparições com próximo concurso elegível. A última aparição sem sucessor no recorte não entra nesse denominador. A referência teórica para a mesma dezena reaparecer é 10% em sorteios uniformes e independentes. Sequências longas e taxas altas não significam que a dezena continuará a sair.</p>
  </details>`;
function totals(){
  const m=state.model,entries=Object.entries(m.distribution).map(([k,v])=>[Number(k),v]).sort((a,b)=>a[0]-b[0]);
  const max=Math.max(1,...entries.map(x=>x[1]));
  const bars=entries.map(([k,v])=>'<button type="button" class="persistence-bar" data-persist-number="0" data-persist-length="'+k+'" aria-label="'+fmt(v)+' sequências de '+k+' concursos; consultar"><span>'+k+' seguidos</span><i style="--fill:'+100*v/max+'%"></i><strong>'+fmt(v)+'</strong></button>').join("");
  el("persistence-context").textContent=scopeName[m.scope]+" · "+fmt(m.n)+" concursos · "+fmt(m.comparisons)+" transições elegíveis. "+comparisonRule(m.scope);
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
function evidence(){
  if(state.length==null){el("persistence-evidence").innerHTML="";return;}
  const all=selectedRuns(state.model,state.number,state.length),pages=Math.max(1,Math.ceil(all.length/runLimit));
  state.runPage=Math.max(0,Math.min(state.runPage,pages-1));
  const label=state.length==="all"?"2 ou mais":state.length==="5+"?"5 ou mais":state.length;
  const cards=all.slice(state.runPage*runLimit,state.runPage*runLimit+runLimit).map(({number,rows})=>'<article class="persistence-run"><h5>Dezena '+pad(number)+' · '+fmt(rows.length)+' seguidos · '+date(rows[0][1])+' – '+date(rows.at(-1)[1])+'</h5><div class="persistence-draws">'+rows.map(r=>'<div class="persistence-draw"><strong>#'+fmt(r[0])+' · '+date(r[1])+'</strong><span class="pattern-balls">'+r.slice(2,8).map(n=>'<span class="pattern-ball'+(n===number?' is-hit':'')+'">'+pad(n)+'</span>').join("")+'</span></div>').join("")+'</div></article>').join("");
  el("persistence-evidence").innerHTML='<div class="persistence-evidence"><div class="sky-reference-head"><strong>'+(state.number?'Dezena '+pad(state.number):"Todas as dezenas")+' · '+label+' concursos seguidos</strong><span>'+fmt(all.length)+' sequências</span><button type="button" id="persist-close">Fechar</button></div>'+(cards||note("Nenhuma sequência corresponde a esta seleção."))+'<div class="pagination"><span>Página '+(state.runPage+1)+' / '+pages+'</span><div class="controls"><button type="button" data-persist-run-page="-1"'+(state.runPage===0?" disabled":"")+'>Anterior</button><button type="button" data-persist-run-page="1"'+(state.runPage===pages-1?" disabled":"")+'>Próxima</button></div></div></div>';
}
function select(number,length){if(!number){el("persist-number").value="";state.page=0;}state.number=number;state.length=length;state.runPage=0;table();evidence();el("persistence-evidence").scrollIntoView?.({block:"nearest",behavior:"smooth"});}
export function renderPersistence(root,rows,scope){
  let hash=2166136261;for(const r of rows)for(let i=0;i<8;i++)hash=Math.imul(hash^(i===1?Number(r[i].replaceAll("-","")):r[i]),16777619);
  const key=scope+":"+rows.length+":"+hash;
  if(state?.root===root&&state.key===key)return;
  if(state?.root!==root){
    state={root,key:null,model:null,page:0,runPage:0,number:0,length:null};root.innerHTML=markup();
    root.onchange=e=>{if(["persist-number","persist-order"].includes(e.target.id)){state.page=0;table();if(e.target.id==="persist-number"){state.number=Number(el("persist-number").value)||0;state.length=state.number?"all":null;state.runPage=0;table();evidence();}}};
    root.onclick=e=>{
      const b=e.target.closest("[data-persist-length]");if(b){select(Number(b.dataset.persistNumber)||0,b.dataset.persistLength);return;}
      const p=e.target.closest("[data-persist-page]");if(p){state.page+=Number(p.dataset.persistPage);table();return;}
      const r=e.target.closest("[data-persist-run-page]");if(r){state.runPage+=Number(r.dataset.persistRunPage);evidence();return;}
      if(e.target.closest("#persist-close")){state.number=0;state.length=null;table();evidence();}
    };
  }
  state.key=key;state.model=buildPersistence(rows,scope);state.page=0;state.runPage=0;totals();table();evidence();
}
