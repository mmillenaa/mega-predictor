import {edition} from "./data.mjs";
import {scopeRows} from "./coincidencias.mjs";
import {orderForRow,ORDER_SOURCES} from "./order-data.mjs";

export const COLORS=Object.freeze([
 {name:"Branca",hex:"#fff",ink:"#242424"},
 {name:"Vermelha",hex:"#ca4646",ink:"#fff"},
 {name:"Amarela",hex:"#efcd48",ink:"#242424"},
 {name:"Verde",hex:"#408253",ink:"#fff"},
 {name:"Marrom",hex:"#805338",ink:"#fff"},
 {name:"Azul",hex:"#3678ac",ink:"#fff"},
 {name:"Rosa",hex:"#e68fad",ink:"#442238"},
 {name:"Preta",hex:"#242424",ink:"#fff"},
 {name:"Cinza",hex:"#9b9da0",ink:"#242424"},
 {name:"Laranja",hex:"#e78b3b",ink:"#242424"}
]);
export const colorIndex=n=>n%10;
export const sameColorReference=5/59;
export const nearReference=distance=>2*(60-distance)/(60*59);
const matrix=(r,c)=>Array.from({length:r},()=>Array(c).fill(0));
const zeros=n=>Array(n).fill(0);
function consecutive(a,b,scope){
  return scope==="virada"?edition(b)===edition(a)+1:b[0]===a[0]+1;
}
export function buildOrderAnalysis(rows,orders,{scope="all",from=2436,verifiedOnly=false}={}){
  const selected=scopeRows(rows,scope).filter(r=>r[0]>=Number(from||1)),covered=[];
  let missing=0,conflicts=0,verified=0;
  for(const row of selected){
    const record=orderForRow(row,orders);
    if(!record){if(orders.has(row[0]))conflicts++;else missing++;continue;}
    if(record.source==="caixa")verified++;
    covered.push({row,record});
  }
  const entries=covered.filter(e=>!verifiedOnly||e.record.source==="caixa");
  const positions=matrix(61,6),colorPositions=matrix(10,6),transitions=matrix(10,10),distances=zeros(60),composition=zeros(7);
  let sameColor=0,repeatedPosition=0,repeatedColorPosition=0,comparisons=0,mean=zeros(6);
  for(let i=0;i<entries.length;i++){
    const {row,record}=entries[i],nums=record.drawOrder,colors=nums.map(colorIndex);
    composition[new Set(colors).size]++;
    nums.forEach((n,p)=>{
      positions[n][p]++;colorPositions[colors[p]][p]++;mean[p]+=n;
      if(p){
        transitions[colors[p-1]][colors[p]]++;
        if(colors[p-1]===colors[p])sameColor++;
        distances[Math.abs(n-nums[p-1])]++;
      }
    });
    const prev=entries[i-1];
    if(prev&&consecutive(prev.row,row,scope)){
      comparisons++;
      for(let p=0;p<6;p++){
        const previous=prev.record.drawOrder[p];
        if(previous===nums[p])repeatedPosition++;
        if(colorIndex(previous)===colors[p])repeatedColorPosition++;
      }
    }
  }
  const N=entries.length,total=N*5;
  return {selected,entries,N,covered:covered.length,verified,missing,conflicts,positions,colorPositions,transitions,distances,composition,sameColor,comparisons,repeatedPosition,repeatedColorPosition,total,mean:mean.map(n=>N?n/N:null)};
}
const fmt=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:1});
const pct=(n,d)=>d?(100*n/d).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"—";
const pad=n=>String(n).padStart(2,"0");
const date=s=>s.split("-").reverse().join("/");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function ball(n){
  const c=COLORS[colorIndex(n)];
  return '<span class="extraction-ball" style="--ball-color:'+c.hex+';--ball-ink:'+c.ink+'" title="'+pad(n)+' · '+c.name+'">'+pad(n)+'</span>';
}
function colorLabel(i,short=false){
  const c=COLORS[i];return '<span class="extraction-color-label"><i style="background:'+c.hex+'" aria-hidden="true"></i>'+ (short?c.name.slice(0,3):c.name)+'</span>';
}
function metric(label,value,sub){
  return '<div class="metric"><div class="metric-label">'+label+'</div><div class="metric-value">'+value+'</div><small>'+sub+'</small></div>';
}
function table(head,body,cls=""){
  return '<div class="table-scroll"><table class="extraction-table '+cls+'"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
// Ranking de frequência: empates recebem a mesma colocação, sem eliminar grupos.
export function rankPosition(counts,position,{start=0}={}){
  const ordered=counts.slice(start).map((values,i)=>({
    id:i+start,count:position==="all"?values.reduce((a,b)=>a+b,0):values[Number(position)]
  })).sort((a,b)=>b.count-a.count||a.id-b.id);
  let rank=0;
  return ordered.map((item,i)=>{
    if(!i||item.count!==ordered[i-1].count)rank=i+1;
    return {...item,rank};
  });
}
export function sortOccurrences(entries,order="recent"){
  const direction=order==="oldest"?1:-1;
  return entries.slice().sort((a,b)=>direction*(a.row[1].localeCompare(b.row[1])||a.row[0]-b.row[0]));
}
function rankTable(counts,position,denominator,label,renderLabel,start=0){
  return table('<th scope="col">Ranking</th><th scope="col">'+label+'</th><th class="num" scope="col">Ocorrências</th><th class="num" scope="col">Frequência</th>',
    rankPosition(counts,position,{start}).map(({id,count,rank})=>'<tr><td>'+rank+'º</td><th scope="row">'+renderLabel(id)+'</th><td class="num">'+fmt(count)+'</td><td class="num">'+pct(count,denominator)+'</td></tr>').join(""));
}
const posHead='<th scope="col">Grupo</th>'+Array.from({length:6},(_,i)=>'<th class="num" scope="col">'+(i+1)+'ª</th>').join("");
// Identifica todos os máximos positivos de cada linha e de cada coluna.
// Um zero nunca é destacado, inclusive em linhas inteiramente vazias.
export function positionPeaks(counts,ids){
  const columnMax=Array.from({length:6},(_,p)=>ids.reduce((max,i)=>Math.max(max,counts[i][p]),0));
  return ids.map(id=>{
    const values=counts[id],rowMax=Math.max(...values);
    return values.map((count,p)=>({
      rowPeak:count>0&&count===rowMax,
      columnPeak:count>0&&count===columnMax[p]
    }));
  });
}
function matrixRows(counts,ids,renderLabel){
  const marks=positionPeaks(counts,ids);
  return ids.map((id,i)=>'<tr><th scope="row">'+renderLabel(id)+'</th>'+counts[id].map((count,p)=>{
    const {rowPeak,columnPeak}=marks[i][p];
    const cls="num"+(rowPeak?" extraction-row-peak":"")+(columnPeak?" extraction-column-peak":"");
    const descriptions=[rowPeak?"Maior frequência desta linha":"",columnPeak?"Maior frequência desta posição":""].filter(Boolean).join(" · ");
    return '<td class="'+cls+'"'+(descriptions?' title="'+descriptions+'"':'')+'>'+fmt(count)+(descriptions?'<span class="visually-hidden"> · '+descriptions+'</span>':'')+'</td>';
  }).join("")+'</tr>').join("");
}
const matrixLegend='<div class="extraction-peak-legend"><span><i class="extraction-row-peak" aria-hidden="true"></i>Maior frequência da dezena ou cor (linha)</span><span><i class="extraction-column-peak" aria-hidden="true"></i>Maior frequência da posição (coluna)</span><small>Todos os empates positivos são destacados.</small></div>';
function countsMarkup(m,position,openPanels){
  const panel=(id,title,content)=>'<details class="lab-method extraction-panel" data-extraction-panel="'+id+'"'+(openPanels.has(id)?' open':'')+'><summary>'+title+'</summary>'+content+'</details>';
  if(!m.N)return '<p class="empty">Nenhuma ordem validada para este recorte e esta procedência.</p>';
  const colorOrder=[1,2,3,4,5,6,7,8,9,0];
  const colorRows=matrixRows(m.colorPositions,colorOrder,colorLabel);
  const nRows=matrixRows(m.positions,Array.from({length:60},(_,i)=>i+1),ball);
  const transitionHead='<th scope="col">De ↓ / para →</th>'+colorOrder.map(i=>'<th scope="col" title="'+COLORS[i].name+'">'+colorLabel(i,true)+'</th>').join("");
  const transitionRows=colorOrder.map(i=>{
    const sum=m.transitions[i].reduce((a,b)=>a+b,0);
    return '<tr><th scope="row">'+colorLabel(i)+'</th>'+colorOrder.map(j=>'<td class="num'+(i===j?' extraction-diagonal':'')+'" title="Referência uniforme: '+fmt(sum*(i===j?5/59:6/59))+'">'+fmt(m.transitions[i][j])+'</td>').join("")+'</tr>';
  }).join("");
  const nearRows=[1,2,3].map(d=>'<tr><th scope="row">'+d+'</th><td class="num">'+fmt(m.distances[d])+'</td><td class="num">'+pct(m.distances[d],m.total)+'</td><td class="num">'+fmt(m.total*nearReference(d))+'</td></tr>').join("");
  const compRows=m.composition.slice(1).map((n,i)=>'<tr><th scope="row">'+(i+1)+'</th><td class="num">'+fmt(n)+'</td><td class="num">'+pct(n,m.N)+'</td></tr>').join("");
  const denominator=position==="all"?m.N*6:m.N;
  const positionNote=(position==="all"?"Todas as seis posições":"Na "+(Number(position)+1)+"ª extração")+
    " · "+fmt(denominator)+" observações. Do maior para o menor; empates compartilham a posição.";
  return '<div class="metrics extraction-metrics">'+
    metric("Concursos com ordem",fmt(m.N),"Ordens compatíveis com o resultado")+
    metric("Transições",fmt(m.total),"Cinco por concurso")+
    metric("Mesma cor",fmt(m.sameColor)+" · "+pct(m.sameColor,m.total),"Ref. uniforme: "+fmt(m.total*sameColorReference))+
    metric("Distância 1–3",fmt(m.distances.slice(1,4).reduce((a,b)=>a+b,0)),"Entre bolas extraídas sucessivamente")+
    '</div>'+
    panel("colors","Cores por posição de extração — ranking",
      '<p class="note">'+positionNote+' Referência uniforme: '+fmt(denominator/10)+' aparições por cor. Cor inferida pela terminação, não diretamente observada no equipamento histórico.</p>'+rankTable(m.colorPositions,position,denominator,"Cor",colorLabel))+
    panel("numbers","Dezenas por posição de extração — ranking",
      '<p class="note">'+positionNote+' Referência marginal: '+fmt(denominator/60)+' aparições por dezena.</p>'+rankTable(m.positions,position,denominator,"Dezena",ball,1))+
    panel("matrices","Matrizes completas de cores e dezenas (1ª à 6ª)",
      '<h4>Cores por posição de extração</h4><p class="note">Cada posição tem '+fmt(m.N)+' observações; no modelo uniforme, '+fmt(m.N/10)+' por cor.</p>'+matrixLegend+table(posHead,colorRows,"extraction-position-matrix")+
      '<h4>Frequência das 60 dezenas por posição</h4><p class="note">Referência marginal: '+fmt(m.N/60)+' aparições por dezena e posição.</p>'+matrixLegend+table(posHead.replace("Grupo","Dezena"),nRows,"extraction-position-matrix"))+
    panel("transitions","Transições entre cores consecutivamente extraídas",
      '<p class="note">As linhas identificam a cor anterior e as colunas a imediatamente seguinte. A referência sem reposição é 5/59 para repetir a cor e 6/59 para cada outra cor; passe sobre a célula para consultar a contagem esperada condicionada ao total da linha.</p>'+table(transitionHead,transitionRows,"extraction-transition"))+
    panel("distances","Distância numérica entre extrações consecutivas",
      table('<th scope="col">Distância absoluta</th><th class="num">Observado</th><th class="num">Frequência</th><th class="num">Esperado</th>',nearRows)+'<p class="note">Não é o ranking de todos os pares do concurso: aqui somente são consideradas bolas extraídas uma após a outra.</p>')+
    panel("composition","Composição cromática dos concursos",
      table('<th scope="col">Cores distintas</th><th class="num">Concursos</th><th class="num">Frequência</th>',compRows))+
    panel("repeats","Repetição de posição entre concursos consecutivos",
      '<p>'+fmt(m.comparisons)+' comparações válidas · '+fmt(m.comparisons*6)+' pares de posições.</p><p>Mesma dezena na mesma posição: <strong>'+fmt(m.repeatedPosition)+'</strong> ('+pct(m.repeatedPosition,m.comparisons*6)+', ref. '+pct(1,60)+'). Mesma cor: <strong>'+fmt(m.repeatedColorPosition)+'</strong> ('+pct(m.repeatedColorPosition,m.comparisons*6)+', ref. 10%).</p><p class="note">Não atravessamos lacunas na numeração; para a Mega da Virada, comparamos edições consecutivas. Os valores de referência são descritivos, não testes de independência das transições dentro do mesmo concurso.</p>');
}
const state=new WeakMap(),per=12;
function drawList(root,s){
  const holder=root.querySelector(".extraction-results");
  if(!holder||!s.model)return;
  const q=s.query.trim(),entries=sortOccurrences(s.model.entries,s.historyOrder).filter(({row})=>!q||String(row[0]).includes(q)||date(row[1]).includes(q)||row[1].includes(q));
  const max=Math.max(0,Math.ceil(entries.length/per)-1);
  s.page=Math.max(0,Math.min(max,s.page));
  const start=s.page*per,end=Math.min(start+per,entries.length);
  holder.innerHTML=entries.length?table('<th scope="col">Concurso</th><th scope="col">Data</th><th scope="col">1ª → 6ª extração</th><th scope="col">Procedência da ordem</th><th scope="col">Local registrado</th>',entries.slice(start,end).map(({row,record})=>'<tr><td><a href="https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena/'+row[0]+'" target="_blank" rel="noopener noreferrer">'+row[0]+'</a></td><td>'+date(row[1])+'</td><td><div class="extraction-balls">'+record.drawOrder.map(ball).join("")+'</div></td><td>'+esc(ORDER_SOURCES[record.source])+'</td><td>'+esc([record.local,record.municipality].filter(Boolean).join(" · ")||"Não conferido")+'</td></tr>').join(""))+
    '<div class="pagination"><span>'+fmt(start+1)+'–'+fmt(end)+' de '+fmt(entries.length)+'</span><div class="controls"><button type="button" data-order-page="-1" '+(s.page===0?"disabled":"")+'>Anterior</button><button type="button" data-order-page="1" '+(s.page===max?"disabled":"")+'>Próxima</button></div></div>':'<p class="empty">Nenhum concurso nesta seleção.</p>';
}
function render(root,s){
  s.model=buildOrderAnalysis(s.rows,s.orders,{scope:s.scope,from:s.from,verifiedOnly:s.source==="caixa"});
  const m=s.model;
  root.querySelector(".extraction-coverage").textContent=fmt(m.covered)+" de "+fmt(m.selected.length)+" concursos com ordem compatível · "+fmt(m.verified)+" conferidos com a CAIXA · "+fmt(m.missing)+" sem ordem"+(m.conflicts?" · "+fmt(m.conflicts)+" divergentes e excluídos":"")+(s.status?" · "+s.status:"");
  const analysis=root.querySelector(".extraction-analysis");
  if(typeof analysis.querySelectorAll==="function"&&analysis.querySelector("[data-extraction-panel]")){
    s.openPanels=new Set(Array.from(analysis.querySelectorAll("[data-extraction-panel][open]"),el=>el.dataset.extractionPanel));
  }
  analysis.innerHTML=countsMarkup(m,s.position,s.openPanels);
  drawList(root,s);
}
export function renderDrawOrder(root,rows,orders,scope="all",status=""){
  if(!root)return;
  let s=state.get(root);
  if(!s){
    s={from:"1",source:"all",position:"0",historyOrder:"recent",openPanels:new Set(),query:"",page:0};state.set(root,s);
    root.innerHTML='<div class="extraction-heading"><h3>Ordem e dinâmica de extração</h3><img class="extraction-heading-icon" src="./assets/arco-iris-bau.webp" width="384" height="184" alt="" decoding="async"></div><p>Investigue a sequência efetiva das seis bolas e as transições de cor, sem confundir ordem de extração com ordenação crescente. O recorte global e o tipo de concurso também se aplicam aqui.</p>'+
      '<p class="note extraction-coverage" aria-live="polite"></p><details class="lab-method extraction-fold"><summary>Expandir análises de ordem e cores</summary><div class="extraction-controls"><div class="field"><label for="extraction-from">Recorte da ordem</label><select id="extraction-from"><option value="1">Todo o recorte global</option><option value="2436">Desde 09/12/2021</option><option value="1140">Desde 31/12/2009</option></select></div><div class="field"><label for="extraction-source">Procedência</label><select id="extraction-source"><option value="all">Todas as procedências</option><option value="caixa">Somente conferidos com a CAIXA</option></select></div><div class="field"><label for="extraction-position">Posição para os rankings</label><select id="extraction-position"><option value="0">1ª extração</option><option value="1">2ª extração</option><option value="2">3ª extração</option><option value="3">4ª extração</option><option value="4">5ª extração</option><option value="5">6ª extração</option><option value="all">Todas as posições</option></select></div></div>'+
      '<div class="extraction-analysis"></div>'+
      '<details class="lab-method extraction-history"><summary>Consultar concursos na ordem de extração</summary><div class="extraction-controls"><div class="field extraction-search"><label for="extraction-query">Buscar concurso ou data</label><input id="extraction-query" type="search" placeholder="Ex.: 2436 ou 09/12" autocomplete="off"></div><div class="field extraction-search"><label for="extraction-history-order">Ordenar ocorrências</label><select id="extraction-history-order"><option value="recent">Mais recentes primeiro</option><option value="oldest">Mais antigos primeiro</option></select></div></div><div class="extraction-results"></div></details>'+
      '<p class="note">A base inicial é o arquivo As Loterias até 3.099, cruzado com os conjuntos da série principal. Novas ordens podem vir do arquivo público Resultado Loteria Hoje, quando a CAIXA estiver indisponível. A ordem de cada concurso passa a ser identificada como CAIXA somente quando conferida diretamente no endpoint institucional. As referências assumem extração uniforme sem reposição; não demonstram viés físico nem vantagem futura. <a href="https://www.caixa.gov.br/downloads/loterias-comunicados-importantes/Regras_dos_sorteios.pdf" target="_blank" rel="noopener noreferrer">Regulamento das cores</a>.</p></details>';
    root.addEventListener("change",e=>{
      if(e.target.id==="extraction-from"){s.from=e.target.value;s.page=0;render(root,s);}
      if(e.target.id==="extraction-source"){s.source=e.target.value;s.page=0;render(root,s);}
      if(e.target.id==="extraction-position"){s.position=e.target.value;render(root,s);}
      if(e.target.id==="extraction-history-order"){s.historyOrder=e.target.value;s.page=0;drawList(root,s);}
    });
    root.addEventListener("input",e=>{if(e.target.id==="extraction-query"){s.query=e.target.value;s.page=0;drawList(root,s);}});
    root.addEventListener("click",e=>{const b=e.target.closest("[data-order-page]");if(b){s.page+=Number(b.dataset.orderPage);drawList(root,s);}});
  }
  Object.assign(s,{rows,orders,scope,status});render(root,s);
}
