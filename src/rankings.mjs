import {edition} from "./data.mjs";
import {filterRankingCalendar,rankingCalendarLabel,initRankingCalendar} from "./ranking-calendar.mjs";
import {renderNumberHistory} from "./history.mjs?v=fases-20261225";
const fmt=n=>Number(n).toLocaleString("pt-BR");
const pad=n=>String(n).padStart(2,"0");
const pct=x=>(100*x).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+"%";
export function selectScope(rows,scope="all"){
  return scope==="virada"?rows.filter(r=>edition(r)!==null):rows;
}
export function frequencyRanking(rows){
  const counts=Array(61).fill(0),total=rows.length;
  for(const row of rows)for(const n of row.slice(2,8)) counts[n]++;
  const list=Array.from({length:60},(_,i)=>({number:i+1,count:counts[i+1],rate:total?counts[i+1]/total:0}))
    .sort((a,b)=>b.count-a.count||a.number-b.number);
  let previous=-1,rank=0;
  return list.map((d,i)=>{
    if(d.count!==previous){rank=i+1;previous=d.count;}
    return {...d,rank};
  });
}
export function rankingMarkup(rows){
  const ranking=frequencyRanking(rows),max=Math.max(1,ranking[0].count);
  return '<table class="rank-table"><thead><tr><th scope="col">Pos.</th><th scope="col">Dezena</th><th scope="col">Aparições</th><th scope="col">Frequência observada</th></tr></thead><tbody>'+
    ranking.map(d=>`<tr><td class="rank-position">${d.rank}º</td><th scope="row"><span class="rank-number">${pad(d.number)}</span></th><td class="rank-count">${fmt(d.count)}</td><td><div class="rank-frequency"><div class="rank-bar" aria-hidden="true"><span style="width:${100*d.count/max}%"></span></div><span>${rows.length?pct(d.rate):"—"}</span></div></td></tr>`).join("")+"</tbody></table>";
}
let latestRows=[],view="lines",ready=false,rankingCalendar=null;
export function renderHistoryViews(rows){
  const scope=document.getElementById("history-scope");
  if(!scope)return;
  latestRows=rows;
  const controls=[...document.querySelectorAll("[data-history-view]")];
  function render(){
    const filtered=selectScope(latestRows,scope.value);
    const label=scope.value==="virada"?"Mega da Virada":"Todos os concursos";
    document.getElementById("history-scope-note").textContent=`${label} · ${fmt(filtered.length)} concursos disponíveis`;
    document.getElementById("history-line-pane").hidden=view!=="lines";
    document.getElementById("history-rank-pane").hidden=view!=="ranking";
    controls.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.historyView===view)));
    if(view==="lines")renderNumberHistory(filtered);
    else{
      const selection=rankingCalendar?.selection()??{mode:"all"};
      const rankingRows=filterRankingCalendar(filtered,selection);
      const period=rankingCalendarLabel(selection);
      document.getElementById("ranking-description").textContent=`${label} · ${period} · ${fmt(rankingRows.length)} concursos · 60 dezenas, inclusive as que ainda não apareceram neste recorte`;
      document.getElementById("ranking-table").innerHTML=rankingRows.length?rankingMarkup(rankingRows):'<p class="empty">Nenhum concurso disponível neste recorte.</p>';
    }
  }
  if(!ready){
    ready=true;
    rankingCalendar=initRankingCalendar(id=>document.getElementById(id),render);
    scope.addEventListener("change",render);
    controls.forEach(b=>b.addEventListener("click",()=>{view=b.dataset.historyView;render();}));
  }
  render();
}
