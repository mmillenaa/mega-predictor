import {fetchArchive,edition,count,byYear} from "./data.mjs";
const $=id=>document.getElementById(id);
let rows=[],filtered=[],page=0,loading=false,lastSuccess=null;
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
  const q=$("query").value.trim(),y=$("year").value,k=$("kind").value;
  return rows.filter(r=>(y==="all"||r[1].startsWith(y))&&(k==="all"||(k==="virada"?edition(r)!==null:edition(r)===null))&&(!q||String(r[0]).includes(q)||r[1].includes(q)||date(r[1]).includes(q))).slice().reverse();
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
function viradaRows(){return rows.filter(r=>edition(r)!==null).slice().reverse()}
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
function renderHistory(){
  const d=byYear(rows),tier=$("tier").value;
  $("contest-chart").innerHTML=barChart(d,"contests","Quantidade de concursos por ano");
  $("winner-chart").innerHTML=barChart(d,tier,"Quantidade de apostas premiadas na faixa "+tier+" por ano");
  $("annual-table").innerHTML=d.length?'<table><thead><tr><th>Ano</th><th class="num">Concursos</th><th class="num">Sena</th><th class="num">Quina</th><th class="num">Quadra</th></tr></thead><tbody>'+d.slice().reverse().map(x=>'<tr><td>'+x.year+'</td><td class="num">'+fmt(x.contests)+'</td><td class="num">'+sumLabel(x.sena)+'</td><td class="num">'+sumLabel(x.quina)+'</td><td class="num">'+sumLabel(x.quadra)+'</td></tr>').join("")+'</tbody></table>':'<p class="empty">Aguardando dados.</p>';
  $("export-annual").disabled=!d.length;
}
function render(){
  const old=$("year").value,years=[...new Set(rows.map(r=>r[1].slice(0,4)))].reverse();
  $("year").innerHTML='<option value="all">Todos os anos</option>'+years.map(y=>'<option value="'+y+'">'+y+'</option>').join("");
  $("year").value=years.includes(old)?old:"all";
  renderResults();renderVirada();renderHistory();
}
async function refresh(){
  if(loading)return;
  loading=true;$("refresh").disabled=true;setStatus(rows.length?"Verificando se há novos resultados…":"Consultando a fonte pública…");
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),25000);
  try{
    const next=await fetchArchive({signal:ac.signal});const prevCount=rows.length;
    // Rejeita regressão da série e alterações conflitantes silenciosas.
    if(rows.length&&next.length<rows.length)throw new Error("A fonte retornou menos concursos que a última consulta bem-sucedida.");
    rows=next;lastSuccess=new Date();
    const last=rows.at(-1);
    $("last-contest").textContent="Concurso "+last[0]+" · "+date(last[1]);
    $("last-check").textContent="Consulta: "+lastSuccess.toLocaleString("pt-BR");
    setStatus(fmt(rows.length)+" concursos disponíveis · dados até "+date(last[1])+(prevCount&&next.length>prevCount?" · "+fmt(next.length-prevCount)+" novos registros":""),"ok");
    render();
  }catch(err){
    const prefix=err.name==="AbortError"?"Tempo limite da consulta excedido.":"Não foi possível atualizar a fonte.";
    setStatus(prefix+(rows.length?" Mantendo os resultados da última consulta bem-sucedida nesta sessão.":" Nenhum dado foi carregado. Tente novamente."),"error");
    if(!rows.length){$("last-contest").textContent="Fonte indisponível";render()}
  }finally{clearTimeout(timer);loading=false;$("refresh").disabled=false}
}
function show(id){
  document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-selected",String(b.dataset.tab===id)));
  document.querySelectorAll(".pane").forEach(p=>p.hidden=p.id!==id);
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
$("query").addEventListener("input",()=>{page=0;renderResults()});
for(const id of ["year","kind"])$(id).addEventListener("change",()=>{page=0;renderResults()});
$("reset").addEventListener("click",()=>{$("query").value="";$("year").value="all";$("kind").value="all";page=0;renderResults()});
$("page-size").addEventListener("change",()=>{page=0;pageTable()});
$("prev").addEventListener("click",()=>{page--;pageTable()});
$("next").addEventListener("click",()=>{page++;pageTable()});
$("export-results").addEventListener("click",()=>csv(filtered,"resultados_historicos.csv"));
$("export-virada").addEventListener("click",()=>csv(viradaRows(),"mega_da_virada.csv"));
$("tier").addEventListener("change",renderHistory);
$("export-annual").addEventListener("click",()=>{const d=byYear(rows);if(d.length)saveCsv("ano,concursos,sena,quina,quadra\n"+d.map(a=>[a.year,a.contests,a.sena.known?a.sena.value:"",a.quina.known?a.quina.value:"",a.quadra.known?a.quadra.value:""].join(",")).join("\n"),"totais_anuais.csv")});
render();refresh();
const period=15*60*1000;
setInterval(()=>{if(document.visibilityState==="visible")refresh()},period);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&(!lastSuccess||Date.now()-lastSuccess.getTime()>=period))refresh()});
