import {renderRelationsLab} from "./relations-lab.mjs?v=matematica-v2";
import {renderConspiracy,renderLunar} from "./conspiracao.mjs?v=observatorio-v2";
import {renderHistoryViews} from "./rankings.mjs?v=ranking-anual-v1";
import {setupBolao} from "./bolao.mjs?v=bolao-flex-v1";
import {setupPoolChecker} from "./bolao-checker.mjs?v=conferencia-ao-vivo-v1";
import {setupGameRegistry} from "./registry.mjs?v=duplicidade-lista-v1";
import {edition,count,byYear} from "./data.mjs";
import {matchesCalendarDate,initTemporalFilter} from "./calendar-filter.mjs";
import {fetchOrderArchive} from "./order-data.mjs";
import {renderDrawOrder} from "./extraction-order.mjs?v=ranking-v4-icon";
import {fetchResilient} from "./source-mobile.mjs?v=mobile-v1";
import {renderPatternLab} from "./pattern-lab.mjs?v=coincidencias-maior-v6";
import {renderPatternCalculator} from "./pattern-calculator.mjs?v=forecaster-v2";
import {renderMagnetism} from "./magnetism.mjs?v=holistic-v1";
import {renderCelestial} from "./celestial-lab.mjs?v=persistencia-alinhamento-v1";
import {renderPersistence} from "./persistence.mjs?v=trajetoria-v1";
import {renderPersonalHistory} from "./personal-lab.mjs?v=apostas-multiplas-v1";
import {yearsInArchive,filterHistoricalPeriod,compareEras,HISTORICAL_ERAS,PERIOD_LABELS,eraRangeLabel,periodLabel,timelineMarkup} from "./periods.mjs?v=fases-20261225";
const $=id=>document.getElementById(id);
let rows=[],activeRows=[],filtered=[],page=0,loading=false,lastSuccess=null,orders=new Map(),orderStatus="Consultando a base de ordem…";
let resultCalendar,gameRegistry,poolChecker;
const fmt=n=>n===null?"—":Number(n).toLocaleString("pt-BR");
const date=s=>s.split("-").reverse().join("/");
const pad=n=>String(n).padStart(2,"0");
const setStatus=(message,type="")=>{$("status").className="status "+type;$("status").textContent=message};
const metric=(label,v,sub)=>'<div class="metric"><div class="metric-label">'+label+'</div><div class="metric-value">'+v+'</div><small>'+sub+'</small></div>';
function summary(r,id){
  const stats=[8,9,10].map(i=>count(r,i));
  $(id).innerHTML=metric("Concursos",fmt(r.length),"Na seleção")+["Sena · 6 acertos","Quina · 5 acertos","Quadra · 4 acertos"].map((label,i)=>{
    const x=stats[i];return metric(label,x.known?fmt(x.value):"—",x.missing?fmt(x.missing)+" registros sem informação":"Apostas premiadas");
  }).join("");
}
function resultTable(data,id,virada=false){
  if(!data.length){$(id).innerHTML='<p class="empty">Nenhum registro para exibir.</p>';return}
  $(id).innerHTML='<table><thead><tr>'+(virada?'<th>Edição</th>':'')+'<th>Concurso</th><th>Data</th><th>Dezenas sorteadas</th><th class="num">Sena</th><th class="num">Quina</th><th class="num">Quadra</th></tr></thead><tbody>'+data.map(r=>'<tr>'+(virada?'<td>'+edition(r)+'</td>':'')+'<td><strong>'+r[0]+'</strong>'+(!virada&&edition(r)?'<span class="tag">Virada</span>':'')+'</td><td>'+date(r[1])+'</td><td><div class="balls">'+r.slice(2,8).map(n=>'<span class="ball">'+pad(n)+'</span>').join("")+'</div></td>'+[8,9,10].map(i=>'<td class="num">'+fmt(r[i])+'</td>').join("")+'</tr>').join("")+'</tbody></table>';
}
function filterRows(){
  const q=$("query").value.trim(),k=$("kind").value;
  return activeRows.filter(r=>matchesCalendarDate(r,resultCalendar?.selection())&&(k==="all"||(k==="virada"?edition(r)!==null:edition(r)===null))&&(!q||String(r[0]).includes(q)||r[1].includes(q)||date(r[1]).includes(q))).slice().reverse();
}
function pageTable(){
  const per=Number($("page-size").value)||20,max=Math.max(0,Math.ceil(filtered.length/per)-1);
  page=Math.max(0,Math.min(max,page));
  const from=page*per,to=Math.min(from+per,filtered.length);
  resultTable(filtered.slice(from,to),"result-table");
  $("page-status").textContent=filtered.length?"Exibindo "+fmt(from+1)+"–"+fmt(to)+" de "+fmt(filtered.length)+" concursos":"Nenhum registro";
  $("prev").disabled=page<=0;$("next").disabled=page>=max;$("export-results").disabled=!filtered.length;
}
function renderResults(){filtered=filterRows();summary(filtered,"result-metrics");pageTable()}
function viradaRows(){return activeRows.filter(r=>edition(r)!==null).slice().reverse()}
function renderVirada(){const v=viradaRows();summary(v,"virada-metrics");resultTable(v,"virada-table",true);$("export-virada").disabled=!v.length}
function barChart(data,field,label){
  if(!data.length)return '<p class="empty">Aguardando dados.</p>';
  const val=r=>field==="contests"?r.contests:r[field].known?r[field].value:null;
  const w=Math.max(650,data.length*21+68),h=280,l=58,r=12,t=18,b=44,ph=h-t-b,pw=w-l-r,step=pw/data.length;
  const max=Math.max(1,...data.map(d=>val(d)??0)),magnitude=Math.pow(10,Math.floor(Math.log10(max))),unit=Math.max(1,magnitude/2),top=Math.ceil(max/unit)*unit;
  const yy=x=>t+ph*(1-x/top),fmtAxis=x=>Number(x).toLocaleString("pt-BR",{maximumFractionDigits:1,notation:x>=10000?"compact":"standard"});
  let s='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+label+'">';
  for(let i=0;i<=4;i++){let v=top*i/4,y=yy(v);s+='<line class="axis" x1="'+l+'" x2="'+(w-r)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(l-7)+'" y="'+(y+4)+'" text-anchor="end">'+fmtAxis(v)+'</text>'}
  data.forEach((a,i)=>{const v=val(a),x=l+i*step+step*.17,wide=step*.66,cls=i===data.length-1?"bar latest":"bar";
    if(v!==null)s+='<rect class="'+cls+'" x="'+x+'" y="'+yy(v)+'" width="'+wide+'" height="'+Math.max(v===0?1:0,yy(0)-yy(v))+'" rx="1"><title>'+a.year+': '+fmt(v)+(field!=="contests"&&a[field].missing?" (parcial)":"")+'</title></rect>';
    if(i%3===0||i===data.length-1)s+='<text x="'+(l+i*step+step/2)+'" y="'+(h-14)+'" text-anchor="middle">'+a.year+'</text>';
  });
  return s+'</svg>';
}
const sumLabel=x=>x.known?fmt(x.value)+(x.missing?"*":""):"—";
function renderHistory(){renderHistoryViews(activeRows);}

const periodSettings=()=>({start:$("period-start").value,end:$("period-end").value,era:$("period-era").value,mode:$("period-mode").value});
const spanText=r=>r.length?date(r[0][1])+" – "+date(r.at(-1)[1]):"Nenhum concurso";
function syncPeriodYears(){
  const years=yearsInArchive(rows),{start,end}=periodSettings();
  for(const [id,selected,label] of [["period-start",start,"Primeiro ano"],["period-end",end,"Último ano"]]){
    const control=$(id);control.innerHTML='<option value="">'+label+(years.length?" ("+(id==="period-start"?years[0]:years.at(-1))+")":"")+'</option>'+years.map(y=>'<option value="'+y+'">'+y+'</option>').join("");
    control.value=years.includes(selected)?selected:"";
    control.disabled=!years.length;
  }
}
function initHistoricalTimeline(){
  $("period-era").innerHTML='<option value="all">Toda a série (desde 1996)</option>'+HISTORICAL_ERAS.map(e=>'<option value="'+e.id+'">'+e.title+' · '+eraRangeLabel(e.id)+'</option>').join("");
  $("historical-timeline").innerHTML=timelineMarkup();
  $("historical-timeline").addEventListener("click",event=>{
    const button=event.target.closest("[data-era-apply]");
    if(button){selectEra(button.dataset.eraApply);$("period-panel").scrollIntoView({block:"start",behavior:"smooth"});}
  });
  $("era-comparison").addEventListener("click",event=>{
    const button=event.target.closest("[data-era-apply]");
    if(button){selectEra(button.dataset.eraApply);$("period-panel").scrollIntoView({block:"start",behavior:"smooth"});}
  });
}
function renderEraSelection(settings){
  $("period-mode").disabled=settings.era==="all";
  document.querySelectorAll("#historical-timeline [data-era-apply]").forEach(b=>{
    const selected=b.dataset.eraApply===settings.era;
    b.setAttribute("aria-pressed",String(selected));
    b.textContent=selected?"Fase selecionada":"Analisar esta faixa";
  });
}
function renderEraComparison(){
  const root=$("era-comparison");
  if(!activeRows.length){root.innerHTML='<p class="empty">'+(rows.length?"Nenhum concurso no recorte selecionado.":"Aguardando dados.")+'</p>';return;}
  const pct=(n,d)=>d?(n/d*100).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+"%":"—";
  const cell=(n,d)=>pct(n,d)+'<small class="era-count">'+fmt(n)+' de '+fmt(d)+'</small>';
  root.innerHTML='<table class="era-comparison-table"><thead><tr><th scope="col">Fase histórica</th><th scope="col" class="num">Concursos</th><th scope="col" class="num">Distância 1</th><th scope="col" class="num">Distância 2</th><th scope="col" class="num">Distância 3</th><th scope="col" class="num">Com repetição</th></tr></thead><tbody>'+compareEras(activeRows).filter(e=>e.count).map(e=>'<tr><th scope="row"><button type="button" class="era-table-link" data-era-apply="'+e.era+'">'+PERIOD_LABELS[e.era]+'</button><small class="era-count">'+date(e.first[1])+" – "+date(e.last[1])+'</small></th><td class="num">'+fmt(e.count)+'</td><td class="num">'+cell(e.gapDraws[1],e.count)+'</td><td class="num">'+cell(e.gapDraws[2],e.count)+'</td><td class="num">'+cell(e.gapDraws[3],e.count)+'</td><td class="num">'+cell(e.repeated,e.comparisons)+'</td></tr>').join("")+'</tbody></table><p class="note">Distâncias 1, 2 e 3: concursos com pelo menos um par cuja diferença numérica é exatamente a indicada. Um concurso pode aparecer em mais de uma coluna. Com repetição: ao menos uma dezena comum a dois concursos imediatamente consecutivos dentro da mesma fase; não atravessa lacunas nem marcos históricos.</p>';
}
function refreshPatternLab(){
  const orderRoot=$("p-order");
  if(orderRoot?.dataset?.drawOrder&&!$("conspiracao").hidden)renderDrawOrder(orderRoot,activeRows,orders,$("coincidence-scope").value,orderStatus);
  const root=$("pattern-lab");
  if(root?.dataset?.patternLab&&!$("conspiracao").hidden)renderPatternLab(root,activeRows,$("coincidence-scope").value);
  const calculator=$("p-calculator");
  if(calculator?.dataset?.patternCalculator&&!$("conspiracao").hidden)renderPatternCalculator(calculator,activeRows,$("coincidence-scope").value);
  const personal=$("p-personal");
  if(personal?.dataset?.numbersHistory&&!$("conspiracao").hidden)renderPersonalHistory(personal,activeRows,$("coincidence-scope").value);
  const magnet=$("p-magnet");
  if(magnet?.dataset?.magnetism&&!$("conspiracao").hidden)renderMagnetism(magnet,activeRows,$("coincidence-scope").value);
  const persistence=$("p-persistence");
  if(persistence?.dataset?.persistence&&!$("conspiracao").hidden)renderPersistence(persistence,activeRows,$("coincidence-scope").value);
  const sky=$("p-sky");
  if(sky?.dataset?.celestial&&!$("conspiracao").hidden)renderCelestial(sky,activeRows,$("coincidence-scope").value);
}
function refreshMathLab(){
  const relations=$("relations-lab"),scope=$("math-scope"),pane=$("matematica");
  if(relations?.dataset?.relationsLab&&scope&&pane&&!pane.hidden)renderRelationsLab(relations,activeRows,scope.value,rows);
}
function render(){
  syncPeriodYears();
  const settings=periodSettings();
  activeRows=filterHistoricalPeriod(rows,settings);
  renderEraSelection(settings);
  $("archive-span").textContent=rows.length?"Acervo da Mega-Sena desde 11/03/1996 · Cobertura recebida: "+spanText(rows):"Acervo histórico da Mega-Sena desde 11/03/1996.";
  $("period-summary").textContent=rows.length?periodLabel(settings)+" · "+fmt(activeRows.length)+" de "+fmt(rows.length)+" concursos"+(activeRows.length?" · "+spanText(activeRows):" · Nenhum concurso nesta seleção."):"Aguardando dados.";
  resultCalendar?.syncYears(yearsInArchive(activeRows).reverse());
  gameRegistry?.updateArchive(rows);
  poolChecker?.updateArchive(rows);
  renderResults();renderVirada();renderHistory();renderConspiracy(activeRows);renderEraComparison();refreshPatternLab();refreshMathLab();
}
function changePeriod(changed){
  const start=$("period-start"),end=$("period-end");
  if(start.value&&end.value&&start.value>end.value){
    if(changed==="period-start")end.value=start.value;
    else start.value=end.value;
  }
  page=0;render();
}
function selectEra(era){
  $("period-start").value="";$("period-end").value="";$("period-era").value=era;$("period-mode").value="only";
  page=0;render();
}
async function refresh(){
  if(loading)return;
  loading=true;$("refresh").disabled=true;setStatus(rows.length?"Verificando se há novos resultados…":"Consultando a fonte pública…");
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),25000);
  try{
    let storage,source;
    try{storage=globalThis.localStorage;}catch{}
    const orderTask=fetchOrderArchive({signal:ac.signal}).then(nextOrders=>{
      if(nextOrders.size<orders.size)throw Error("Arquivo de ordem menor que o anterior.");
      orders=nextOrders;orderStatus="";
    }).catch(err=>{orderStatus=orders.size?"Mantida a última base de ordem da sessão":"Base de ordem temporariamente indisponível";console.warn("Falha na consulta da ordem:",err.message);});
    const next=await fetchResilient({signal:ac.signal,storage,minContest:rows.at(-1)?.[0]||0,onSource:s=>source=s});const prevCount=rows.length;
    await orderTask;
    // Rejeita regressão da série e alterações conflitantes silenciosas.
    if(rows.length&&next.length<rows.length)throw new Error("A fonte retornou menos concursos que a última consulta bem-sucedida.");
    rows=next;if(!source.cached)lastSuccess=new Date();
    const last=rows.at(-1);
    $("last-contest").textContent="Concurso "+last[0]+" · "+date(last[1]);
    $("last-check").textContent=source.cached?"Cópia salva: "+new Date(source.savedAt).toLocaleString("pt-BR"):"Consulta: "+lastSuccess.toLocaleString("pt-BR");
    setStatus(fmt(rows.length)+" concursos disponíveis · dados até "+date(last[1])+(prevCount&&next.length>prevCount?" · "+fmt(next.length-prevCount)+" novos registros":"")+" · "+source.label+(source.cached?" · Sem atualização online":""),source.cached?"error":"ok");
    render();
  }catch(err){
    console.warn("Falha na consulta dos concursos:",err);
    const prefix=err.name==="AbortError"?"Tempo limite da consulta excedido.":"Não foi possível atualizar a fonte.";
    setStatus(prefix+(rows.length?" Mantendo os resultados da última consulta bem-sucedida nesta sessão.":" Nenhum dado foi carregado. Tente novamente."),"error");
    if(!rows.length){$("last-contest").textContent="Fonte indisponível";render()}
  }finally{clearTimeout(timer);loading=false;$("refresh").disabled=false}
}
function show(id){
  if(id!=="bolao")gameRegistry?.exit(false);
  document.body.classList.toggle("bolao-active", id==="bolao");
  document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.tab===id)));
  document.querySelectorAll(".pane").forEach(p=>p.hidden=p.id!==id);
  $("period-panel").hidden=id==="bolao";
  if(id==="conspiracao")refreshPatternLab();
  if(id==="matematica")refreshMathLab();
  window.scrollTo({top:0,behavior:"smooth"});
}
function saveCsv(text,name){
  const a=document.createElement("a"),url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function csv(data,name){
  if(!data.length)return;
  saveCsv("concurso,data,dezena1,dezena2,dezena3,dezena4,dezena5,dezena6,sena,quina,quadra\n"+data.map(r=>r.join(",")).join("\n"),name);
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.tab)));
document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.open)));
document.querySelectorAll(".footer-links a").forEach(a=>a.addEventListener("click",()=>{const el=document.querySelector(a.getAttribute("href"));if(el?.tagName==="DETAILS")el.open=true}));
$("refresh").addEventListener("click",refresh);
for(const id of ["period-start","period-end","period-era","period-mode"])$(id).addEventListener("change",()=>changePeriod(id));
$("period-reset").addEventListener("click",()=>selectEra("all"));
initHistoricalTimeline();

resultCalendar=initTemporalFilter("result",$,()=>{page=0;renderResults();});
$("query").addEventListener("input",()=>{page=0;renderResults()});
$("kind").addEventListener("change",()=>{page=0;renderResults()});
$("reset").addEventListener("click",()=>{$("query").value="";$("kind").value="all";resultCalendar?.reset();page=0;renderResults()});
$("page-size").addEventListener("change",()=>{page=0;pageTable()});
$("prev").addEventListener("click",()=>{page--;pageTable()});
$("next").addEventListener("click",()=>{page++;pageTable()});
$("export-results").addEventListener("click",()=>csv(filtered,"resultados_historicos.csv"));
$("export-virada").addEventListener("click",()=>csv(viradaRows(),"mega_da_virada.csv"));


setupBolao();
gameRegistry=setupGameRegistry($("game-registry"),$("registry-focus"),$("bolao"));
poolChecker=setupPoolChecker($("pool-checker"),$("bolao"));
render();
if($("pattern-lab")?.dataset?.patternLab||$("p-order")?.dataset?.drawOrder)$("coincidence-scope").addEventListener("change",()=>{refreshPatternLab();renderLunar(activeRows);});
$("math-scope")?.addEventListener("change",refreshMathLab);
refresh();
const period=15*60*1000;
setInterval(()=>{if(document.visibilityState==="visible")refresh()},period);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&(!lastSuccess||Date.now()-lastSuccess.getTime()>=period))refresh()});




window.addEventListener("beforeprint", () => {
    const pane = document.getElementById("bolao");
    document.body.classList.toggle(
        "bolao-active", Boolean(pane && !pane.hidden)
    );
});
