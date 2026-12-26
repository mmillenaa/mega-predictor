// Exploração descritiva de coincidências. A base é recebida em tempo de execução.
import {edition} from "./data.mjs";
import {pairsWithGap,possibleNearPairs} from "./proximidade.mjs?v=fases-20261225";
const pad=n=>String(n).padStart(2,"0");
const fmt=n=>Number(n).toLocaleString("pt-BR");
const decimal=n=>{
  if(!Number.isFinite(n))return "—";
  const digits=n!==0&&Math.abs(n)<.01?Math.min(10,Math.max(2,Math.ceil(-Math.log10(Math.abs(n)))+1)):2;
  return n.toLocaleString("pt-BR",{maximumFractionDigits:digits});
};
const pct=p=>Number.isFinite(p)?decimal(p*100)+"%":"—";
const key=nums=>nums.join(",");
const fromKey=k=>k.split(",").map(Number);
const label=nums=>nums.map(pad).join(" – ");
const $=id=>document.getElementById(id);
function countSort(a,b){return b.count-a.count||a.key.localeCompare(b.key);}
function push(map,k,match){const m=map.get(k);if(m)m.push(match);else map.set(k,[match]);}
function entry(nums,matches=[]){
  return {key:nums.map(pad).join("-"),nums,count:matches.length,matches};
}
function matchingEntries(map){return Array.from(map,([k,matches])=>entry(fromKey(k),matches));}
export function maximalRuns(nums){
  const sorted=[...nums].sort((a,b)=>a-b),runs=[];
  let run=[];
  for(const n of sorted){
    if(run.length&&n!==run.at(-1)+1){runs.push(run);run=[];}
    run.push(n);
  }
  if(run.length)runs.push(run);
  return runs.filter(r=>r.length>=2);
}
export function scopeRows(rows,scope="regular"){
  return rows.filter(r=>scope==="all"||(scope==="virada"?edition(r)!==null:edition(r)===null)).slice().sort((a,b)=>a[0]-b[0]);
}
export function comparisonRule(scope){
  if(scope==="virada")return "Compara edições anuais consecutivas da Mega da Virada (inclusive se a data do sorteio foi adiada); concursos regulares são excluídos.";
  if(scope==="regular")return "Compara concursos regulares imediatamente consecutivos na numeração oficial. Um par que atravesse uma Mega da Virada ou uma lacuna é excluído.";
  return "Compara o concurso imediatamente posterior na numeração oficial, incluindo a Mega da Virada.";
}
export function buildCoincidences(rows,scope="regular"){
  const selected=scopeRows(rows,scope),pairs=new Map(),nearPairs=new Map(),sequences=new Map(),repeatNumbers=new Map(),repeatGroups=new Map();
  const adjacent=Array.from({length:6},()=>[]),repeat=Array.from({length:7},()=>[]),ranges=Array(6).fill(0);
  const matches=[],gapDraws=[0,0,0,0],gapTotals=[0,0,0,0];
  let anyNear=0;
  for(let i=0;i<selected.length;i++){
    const row=selected[i],nums=row.slice(2,8).sort((a,b)=>a-b),runs=maximalRuns(nums);
    let pairCount=0;
    for(const run of runs){
      for(let j=1;j<run.length;j++){
        pairCount++;
        const ns=[run[j-1],run[j]];push(pairs,key(ns),{row,highlight:ns});
      }
      if(run.length>=3)push(sequences,key(run),{row,highlight:run});
    }
    adjacent[pairCount].push({row,highlight:[...new Set(runs.flat())]});
    const near=pairsWithGap(nums),present=new Set();
    for(const {nums:ns,gap} of near){push(nearPairs,key(ns),{row,highlight:ns});gapTotals[gap]++;present.add(gap);}
    for(const gap of present)gapDraws[gap]++;
    if(near.length)anyNear++;
    for(const n of nums)ranges[Math.floor((n-1)/10)]++;
    if(i===0)continue;
    const previous=selected[i-1];
    const consecutive=scope==="virada"?edition(row)===edition(previous)+1:row[0]===previous[0]+1;
    if(!consecutive)continue;
    const previousNumbers=new Set(previous.slice(2,8)),shared=nums.filter(n=>previousNumbers.has(n)),match={previous,row,highlight:shared};
    matches.push(match);repeat[shared.length].push(match);
    for(const n of shared)push(repeatNumbers,String(n),{previous,row,highlight:[n]});
    if(shared.length>=2)push(repeatGroups,key(shared),match);
  }
  return {
    selected,comparisons:matches.length,adjacent,repeat,ranges,gapDraws,gapTotals,anyNear,
    nearPairs:possibleNearPairs().map(({nums,gap})=>({...entry(nums,nearPairs.get(key(nums))),gap})).sort(countSort),
    pairs:Array.from({length:59},(_,i)=>entry([i+1,i+2],pairs.get(key([i+1,i+2])))).sort(countSort),
    sequences:matchingEntries(sequences).sort(countSort),
    repeatNumbers:Array.from({length:60},(_,i)=>entry([i+1],repeatNumbers.get(String(i+1)))).sort(countSort),
    repeatGroups:matchingEntries(repeatGroups).sort((a,b)=>b.nums.length-a.nums.length||countSort(a,b))
  };
}
const scopeLabels={regular:"Mega-Sena comum",virada:"Mega da Virada",all:"Todos os concursos"};
const panels=[
  {id:"coincidence-pairs",field:"nearPairs",unit:"concursos",title:"Par de dezenas",search:true},
  {id:"coincidence-runs",field:"sequences",unit:"concursos",title:"Sequência completa",search:true},
  {id:"coincidence-repeat-numbers",field:"repeatNumbers",unit:"comparações",title:"Dezena"},
  {id:"coincidence-repeat-groups",field:"repeatGroups",unit:"comparações",title:"Grupo exato",search:true}
];
const perPage=10,matchPageSize=12;
let data=[],model=null,states=new Map(),bound=false,reference={},rangeRenderer=()=>{};
function state(id){if(!states.has(id))states.set(id,{page:0,query:"",key:null,matchPage:0});return states.get(id);}
function pills(nums){return '<span class="coincidence-pills">'+nums.map(n=>'<span>'+pad(n)+'</span>').join("")+'</span>';}
function date(s){return s.split("-").reverse().join("/");}
function balls(row,highlight){return '<div class="balls coincidence-balls">'+row.slice(2,8).map(n=>'<span class="ball '+(highlight.includes(n)?"coincidence-hit":"coincidence-other")+'">'+pad(n)+'</span>').join("")+'</div>';}
function draw(row,highlight){return '<div class="coincidence-draw"><strong>Concurso '+fmt(row[0])+' · '+date(row[1])+'</strong>'+balls(row,highlight)+'</div>';}
function recordMarkup(groups,kind){
  let size=groups.length-1;while(size>0&&!groups[size].length)size--;
  if(!size)return '<p class="empty">Nenhuma '+(kind==="adjacent"?"sequência consecutiva":"repetição")+' registrada neste recorte.</p>';
  const match=groups[size][0],unit=kind==="adjacent"?(size===1?"par consecutivo":"pares consecutivos"):(size===1?"dezena repetida":"dezenas repetidas");
  return '<div class="coincidence-record"><div><span class="coincidence-kicker">Maior ocorrência no recorte</span><h4>'+size+' '+unit+'</h4><p class="note">'+fmt(groups[size].length)+' '+(kind==="adjacent"?"concursos":"comparações")+' com este máximo.</p><button type="button" data-maximum="'+kind+'" data-category="'+size+'">Ver todas</button></div><div>'+ (match.previous?draw(match.previous,match.highlight):"")+draw(match.row,match.highlight)+'</div></div>';
}
export function filterEntries(entries,query){
  const wanted=String(query??"").match(/\d+/g)?.map(Number)||[];
  return wanted.length?entries.filter(e=>wanted.every(n=>e.nums.includes(n))):entries;
}
function selectedEntries(panel){
  let entries=model[panel.field];const s=state(panel.id);
  if(panel.field==="nearPairs"&&$("coincidence-gap").value!=="all")entries=entries.filter(e=>e.gap===Number($("coincidence-gap").value));
  if(panel.field==="repeatGroups"&&$("coincidence-repeat-size").value!=="all")entries=entries.filter(e=>e.nums.length===Number($("coincidence-repeat-size").value));
  return filterEntries(entries,s.query);
}
function panelMarkup(panel){
  const entries=selectedEntries(panel),s=state(panel.id),near=panel.field==="nearPairs",total=panel.unit==="concursos"?model.selected.length:model.comparisons;
  const max=Math.max(0,Math.ceil(entries.length/perPage)-1);s.page=Math.max(0,Math.min(max,s.page));const start=s.page*perPage,end=Math.min(entries.length,start+perPage);
  if(!total)return '<p class="empty">Sem '+panel.unit+' suficientes neste recorte.</p>';
  return '<div class="table-scroll"><table class="coincidence-table"><thead><tr><th scope="col">'+panel.title+'</th>'+(near?'<th scope="col" class="num">Distância</th>':'')+'<th class="num" scope="col">Ocorrências</th><th class="num" scope="col">Frequência</th><th scope="col">Resultados</th></tr></thead><tbody>'+
    (entries.length?entries.slice(start,end).map(e=>'<tr class="'+(s.key===e.key?"coincidence-selected":"")+'"><th scope="row"><button class="coincidence-number-button" type="button" data-entry="'+e.key+'" '+(e.count?"":"disabled")+' aria-expanded="'+(s.key===e.key)+'">'+pills(e.nums)+'</button></th>'+(near?'<td class="num">'+e.gap+'</td>':'')+'<td class="num"><strong>'+fmt(e.count)+'</strong></td><td class="num">'+pct(e.count/total)+'</td><td><button type="button" data-entry="'+e.key+'" '+(e.count?"":"disabled")+' class="coincidence-link" aria-expanded="'+(s.key===e.key)+'">Ver '+(panel.unit==="concursos"?"concursos":"comparações")+'</button></td></tr>').join(""):'<tr><td colspan="'+(near?5:4)+'" class="empty">'+(panel.field==="sequences"&&!model.sequences.length?"Nenhuma sequência de três ou mais dezenas foi encontrada neste recorte.":panel.field==="repeatGroups"&&!model.repeatGroups.length?"Nenhuma comparação neste recorte repetiu duas ou mais dezenas.":"Nenhuma ocorrência corresponde ao filtro.")+'</td></tr>')+
    '</tbody></table></div><div class="pagination coincidence-pagination"><span>'+fmt(entries.length?start+1:0)+'–'+fmt(end)+' de '+fmt(entries.length)+'</span><div class="controls"><button type="button" data-rank-page="-1" '+(s.page===0?"disabled":"")+'>Anterior</button><button type="button" data-rank-page="1" '+(s.page===max?"disabled":"")+'>Próxima</button></div></div>';
}
function detailMarkup(entry,s,title){
  if(!entry||!entry.matches.length)return "";
  const all=entry.matches.slice().reverse(),max=Math.max(0,Math.ceil(all.length/matchPageSize)-1);
  s.matchPage=Math.max(0,Math.min(max,s.matchPage));const start=s.matchPage*matchPageSize,end=Math.min(all.length,start+matchPageSize),paired=Boolean(all[0].previous);
  return '<div class="coincidence-detail-head"><div><h4>'+title+'</h4><p class="note">'+fmt(all.length)+' '+(paired?"comparações de concursos":"concursos")+' · Dezenas relevantes em verde</p></div><button type="button" data-close-detail>Fechar</button></div><div class="table-scroll"><table class="coincidence-match-table"><thead><tr>'+(paired?'<th scope="col">Concurso anterior</th><th scope="col">Concurso posterior</th>':'<th scope="col">Concurso</th><th scope="col">Data</th><th scope="col">Dezenas sorteadas</th>')+'</tr></thead><tbody>'+
    all.slice(start,end).map(m=>paired?'<tr><td>'+draw(m.previous,m.highlight)+'</td><td>'+draw(m.row,m.highlight)+'</td></tr>':'<tr><td>'+fmt(m.row[0])+'</td><td>'+date(m.row[1])+'</td><td>'+balls(m.row,m.highlight)+'</td></tr>').join("")+
    '</tbody></table></div><div class="pagination coincidence-pagination"><span>'+fmt(start+1)+'–'+fmt(end)+' de '+fmt(all.length)+'</span><div class="controls"><button type="button" data-match-page="-1" '+(s.matchPage===0?"disabled":"")+'>Anterior</button><button type="button" data-match-page="1" '+(s.matchPage===max?"disabled":"")+'>Próxima</button></div></div>';
}
function renderPanel(panel,initial=false){
  const root=$(panel.id),s=state(panel.id);
  if(initial)root.innerHTML=(panel.search?'<div class="field coincidence-search"><label for="'+panel.id+'-search">Buscar por dezenas</label><input id="'+panel.id+'-search" type="search" placeholder="Ex.: 51 52" autocomplete="off" value="'+s.query.replace(/[^\d\s,;–-]/g,"")+'"></div>':"")+'<div class="coincidence-ranking" id="'+panel.id+'-table"></div><div class="coincidence-detail" id="'+panel.id+'-detail" hidden></div>';
  $(panel.id+"-table").innerHTML=panelMarkup(panel);
  const ent=selectedEntries(panel).find(e=>e.key===s.key),detail=$(panel.id+"-detail");
  detail.hidden=!ent||!ent.count;
  detail.innerHTML=ent?detailMarkup(ent,s,label(ent.nums)):"";
}
function distributionMarkup(kind){
  const groups=model[kind],total=groups.reduce((s,g)=>s+g.length,0),s=state(kind);
  if(!total)return '<p class="empty">Não há comparações suficientes.</p>';
  const unit=kind==="adjacent"?"pares consecutivos":"dezenas repetidas",ref=kind==="adjacent"?reference.adjacent:reference.repeat;
  const category=k=>kind==="adjacent"?(k===0?"Nenhum par consecutivo":k===1?"1 par consecutivo":k+" pares consecutivos"):(k===0?"Nenhuma dezena repetida":k===1?"1 dezena repetida":k+" dezenas repetidas");
  return '<div class="table-scroll"><table class="coincidence-table"><thead><tr><th>Quantidade no concurso</th><th class="num">Observado</th><th class="num">Frequência</th><th class="num">Esperado</th><th>Resultados</th></tr></thead><tbody>'+
    groups.map((g,k)=>'<tr><th scope="row">'+category(k)+'</th><td class="num">'+fmt(g.length)+'</td><td class="num">'+pct(g.length/total)+'</td><td class="num">'+decimal(total*ref(k))+' <small>('+pct(ref(k))+')</small></td><td><button type="button" class="coincidence-link" data-category="'+k+'" '+(g.length?"":"disabled")+'>Ver '+(kind==="adjacent"?"concursos":"comparações")+'</button></td></tr>').join("")+'</tbody></table></div><div class="coincidence-detail" '+(s.key===null?"hidden":"")+'>'+ (s.key===null?"":detailMarkup({matches:groups[s.key]},s,s.key+" "+unit))+'</div>';
}
function renderDist(kind,show=false){
  const root=$(kind==="adjacent"?"coincidence-adj-dist":"coincidence-repeat-dist");
  root.innerHTML=distributionMarkup(kind);
  if(show){root.closest("details").open=true;root.querySelector(".coincidence-detail")?.scrollIntoView({block:"nearest"});}
}
function render(){
  const scope=$("coincidence-scope").value;model=buildCoincidences(data,scope);
  const N=model.selected.length,M=model.comparisons;
  const metric=(label,value,detail)=>'<div class="metric"><div class="metric-label">'+label+'</div><div class="metric-value">'+value+'</div><small>'+detail+'</small></div>';
  $("coincidence-scope-note").textContent=scopeLabels[scope]+" · "+fmt(N)+" concursos · "+fmt(M)+" comparações consecutivas";
  $("coincidence-repeat-rule").textContent=comparisonRule(scope);
  $("conspiracy-summary").innerHTML=metric("Concursos",fmt(N),scopeLabels[scope])+metric("Com pares próximos",N?pct(model.anyNear/N):"—","Diferença de 1, 2 ou 3 unidades")+metric("Comparações",fmt(M),"Pares de sorteios válidos")+metric("Com repetição",M?pct((M-model.repeat[0].length)/M):"—","Ao menos uma dezena em comum");
  $("near-gap-summary").innerHTML=[1,2,3].map(gap=>'<button type="button" class="gap-summary" data-gap-filter="'+gap+'" aria-pressed="'+($("coincidence-gap").value===String(gap))+'"><strong>Distância '+gap+'</strong><span>'+fmt(model.gapDraws[gap])+' concursos · '+(N?pct(model.gapDraws[gap]/N):"—")+'</span><small>'+fmt(model.gapTotals[gap])+' pares encontrados</small></button>').join("");
  $("adj-record").innerHTML=recordMarkup(model.adjacent,"adjacent");$("repeat-record").innerHTML=recordMarkup(model.repeat,"repeat");
  for(const panel of panels)renderPanel(panel,true);
  renderDist("adjacent");renderDist("repeat");rangeRenderer(model.ranges,N);
}
export function renderCoincidences(rows,refs,onRanges=()=>{}){
  if(!$("coincidence-scope"))return;
  if(data!==rows){states.clear();$("coincidence-repeat-size").value="all";$("coincidence-gap").value="all";}
  data=rows;reference=refs;rangeRenderer=onRanges;
  if(!bound){
    bound=true;
    $("coincidence-scope").addEventListener("change",()=>{states.clear();$("coincidence-repeat-size").value="all";$("coincidence-gap").value="all";render();});
    function changeGap(){
      states.delete("coincidence-pairs");renderPanel(panels[0],true);
      $("near-gap-summary").querySelectorAll("[data-gap-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.gapFilter===$("coincidence-gap").value)));
    }
    $("coincidence-gap").addEventListener("change",changeGap);
    $("near-gap-summary").addEventListener("click",e=>{
      const b=e.target.closest("[data-gap-filter]");if(!b)return;
      $("coincidence-gap").value=$("coincidence-gap").value===b.dataset.gapFilter?"all":b.dataset.gapFilter;
      changeGap();
    });
    $("coincidence-repeat-size").addEventListener("change",()=>{states.delete("coincidence-repeat-groups");renderPanel(panels[3],true);});
    for(const panel of panels){
      const root=$(panel.id);
      root.addEventListener("input",e=>{
        if(e.target.id!==panel.id+"-search")return;const s=state(panel.id);s.query=e.target.value;s.page=0;s.key=null;renderPanel(panel);
      });
      root.addEventListener("click",e=>{
        const b=e.target.closest("button");if(!b)return;const s=state(panel.id),d=b.dataset;
        if(d.entry!==undefined){s.key=s.key===d.entry?null:d.entry;s.matchPage=0;renderPanel(panel);if(s.key!==null)$(panel.id+"-detail").scrollIntoView({block:"nearest"});}
        else if(d.rankPage!==undefined){s.page+=Number(d.rankPage);renderPanel(panel);}
        else if(d.matchPage!==undefined){s.matchPage+=Number(d.matchPage);renderPanel(panel);}
        else if(d.closeDetail!==undefined){s.key=null;renderPanel(panel);}
      });
    }
    for(const [kind,id,record] of [["adjacent","coincidence-adj-dist","adj-record"],["repeat","coincidence-repeat-dist","repeat-record"]]){
      $(id).addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset,s=state(kind);
        if(d.category!==undefined){s.key=Number(d.category);s.matchPage=0;renderDist(kind,true);}
        else if(d.matchPage!==undefined){s.matchPage+=Number(d.matchPage);renderDist(kind);}
        else if(d.closeDetail!==undefined){s.key=null;renderDist(kind);}
      });
      $(record).addEventListener("click",e=>{const b=e.target.closest("[data-maximum]");if(!b)return;const s=state(kind);s.key=Number(b.dataset.category);s.matchPage=0;renderDist(kind,true);});
    }
  }
  render();
}
