// Estatística descritiva: compara distribuições observadas e modelos de acaso.
export const PHASES=[
  ["Lua nova","./assets/moon/lua-nova.svg"],["Crescente inicial","./assets/moon/crescente-inicial.svg"],["Quarto crescente","./assets/moon/quarto-crescente.svg"],["Crescente gibosa","./assets/moon/crescente-gibosa.svg"],
  ["Lua cheia","./assets/moon/lua-cheia.svg"],["Minguante gibosa","./assets/moon/minguante-gibosa.svg"],["Quarto minguante","./assets/moon/quarto-minguante.svg"],["Minguante final","./assets/moon/minguante-final.svg"]
];
const primes=new Set([2,3,5,7,11,13,17,19,23,29,31,37,41,43,47,53,59]);
export function combinations(n,k){
  if(k<0||k>n)return 0;
  let v=1;const t=Math.min(k,n-k);
  for(let i=1;i<=t;i++)v=v*(n-i+1)/i;
  return Math.round(v);
}
const denominator=combinations(60,6);
export const hypergeometric=(group,k)=>combinations(group,k)*combinations(60-group,6-k)/denominator;
export const adjacentReference=k=>combinations(5,k)*combinations(55,6-k)/denominator;

// Aproximação do ângulo de fase, a partir dos argumentos lunares médios
// e dos principais termos de Meeus (Astronomical Algorithms, cap. 48).
// O instante civil do concurso é desconhecido: usamos 12h UTC−03 fixa.
const sinDeg=x=>Math.sin((x%360)*Math.PI/180);
const norm=x=>((x%360)+360)%360;
export function lunarPhase(date){
  const t=(Date.parse(date+"T12:00:00-03:00")/86400000+2440587.5-2451545)/36525;
  if(!Number.isFinite(t))return null;
  const D=297.8501921+445267.1114034*t-.0018819*t*t+t**3/545868-t**4/113065000;
  const M=357.5291092+35999.0502909*t-.0001536*t*t+t**3/24490000;
  const Mp=134.9633964+477198.8675055*t+.0087414*t*t+t**3/69699-t**4/14712000;
  const e=D+6.289*sinDeg(Mp)-2.1*sinDeg(M)+1.274*sinDeg(2*D-Mp)+.658*sinDeg(2*D)+.214*sinDeg(2*Mp)+.11*sinDeg(D);
  return Math.round(norm(e)/45)%8;
}
export function analyzePatterns(rows){
  const adjacent=Array(6).fill(0),parity=Array(7).fill(0),prime=Array(7).fill(0),repeat=Array(7).fill(0),ranges=Array(6).fill(0),finals=Array(10).fill(0);
  const sorted=rows.slice().sort((a,b)=>a[0]-b[0]);
  let previous=null,repeatedPairs=0;
  for(const row of sorted){
    const nums=row.slice(2,8).sort((a,b)=>a-b);
    let neighbors=0;
    for(let i=1;i<nums.length;i++)if(nums[i]-nums[i-1]===1)neighbors++;
    adjacent[neighbors]++;
    parity[nums.filter(n=>n%2===0).length]++;
    prime[nums.filter(n=>primes.has(n)).length]++;
    for(const n of nums){ranges[Math.floor((n-1)/10)]++;finals[n%10]++;}
    if(previous && row[0]===previous.id+1){repeat[nums.filter(n=>previous.nums.has(n)).length]++;repeatedPairs++;}
    previous={id:row[0],nums:new Set(nums)};
  }
  return {total:sorted.length,adjacent,parity,prime,repeat,ranges,finals,repeatedPairs};
}
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString("pt-BR");
const pct=x=>(100*x).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+"%";
const pad=n=>String(n).padStart(2,"0");
function distribution(id,counts,total,labels,reference){
  const target=$(id);
  if(!total){target.innerHTML='<p class="empty">Aguardando dados.</p>';return;}
  // Mesma escala fixa de 0 a 100% para os valores observados e teóricos.
  let html='<div class="lab-legend"><span><i class="lab-observed"></i> Observado</span><span><i class="lab-reference"></i> Referência uniforme</span></div><div class="lab-distribution">';
  counts.forEach((count,i)=>{
    const ratio=count/total,ref=reference(i);
    html+=`<div class="lab-dist-row"><span class="lab-dist-label">${labels[i]}</span><div class="lab-dist-track" aria-hidden="true"><span style="width:${100*ratio}%"></span><i style="left:${100*ref}%"></i></div><div class="lab-dist-value"><strong>${fmt(count)} · ${pct(ratio)}</strong><small>ref. ${pct(ref)}</small></div></div>`;
  });
  target.innerHTML=html+"</div>";
}
let moonRows=[],moonPage=0;
const rowsPerPage=10;
function renderMoon(){
  const phase=Number($("moon-phase").value),year=$("moon-year").value;
  const all=moonRows.filter(d=>!year||d.row[1].startsWith(year));
  const phaseCounts=Array(8).fill(0);
  for(const d of all)phaseCounts[d.phase]++;
  $("moon-cycle").innerHTML=PHASES.map(([label,symbol],i)=>`<button type="button" class="moon-button" data-phase="${i}" aria-pressed="${i===phase}"><span class="moon-symbol" aria-hidden="true"><img src="${symbol}" alt="" width="48" height="48"></span><strong>${label}</strong><small>${fmt(phaseCounts[i])} concursos</small></button>`).join("");
  const selected=all.filter(d=>d.phase===phase).sort((a,b)=>b.row[0]-a.row[0]);
  $("moon-count").textContent=`${PHASES[phase][0]} · ${fmt(selected.length)} concursos na seleção. Todas as dezenas estão em ordem numérica, sem ranking ou recomendação.`;
  const counts=Array(61).fill(0);
  for(const d of selected)for(const n of d.row.slice(2,8))counts[n]++;
  $("moon-numbers").innerHTML='<div class="moon-frequency-grid">'+counts.slice(1).map((n,i)=>`<div class="moon-frequency" title="Dezena ${pad(i+1)}: ${fmt(n)} aparições"><strong>${pad(i+1)}</strong><span>${fmt(n)} vezes</span><small>${selected.length?pct(n/selected.length):"—"}</small></div>`).join("")+"</div>";
  const maxPage=Math.max(0,Math.ceil(selected.length/rowsPerPage)-1);
  moonPage=Math.max(0,Math.min(moonPage,maxPage));
  const start=moonPage*rowsPerPage,end=Math.min(selected.length,start+rowsPerPage);
  if(selected.length){
    $("moon-results").innerHTML='<table><thead><tr><th>Concurso</th><th>Data</th><th>Dezenas sorteadas</th></tr></thead><tbody>'+selected.slice(start,end).map(({row})=>`<tr><td>${row[0]}</td><td>${row[1].split("-").reverse().join("/")}</td><td><div class="balls">${row.slice(2,8).map(n=>`<span class="ball">${pad(n)}</span>`).join("")}</div></td></tr>`).join("")+"</tbody></table>";
  }else $("moon-results").innerHTML='<p class="empty">Nenhum concurso nessa seleção.</p>';
  $("moon-page").textContent=selected.length?`${fmt(start+1)}–${fmt(end)} de ${fmt(selected.length)} concursos`:"Nenhum resultado";
  $("moon-prev").disabled=moonPage===0;$("moon-next").disabled=moonPage>=maxPage;
}
export function renderConspiracy(rows){
  if(!$("conspiracao"))return;
  const p=analyzePatterns(rows);
  const metric=(label,value,detail)=>`<div class="metric"><div class="metric-label">${label}</div><div class="metric-value">${value}</div><small>${detail}</small></div>`;
  const consecutive=p.total-p.adjacent[0];
  $("conspiracy-summary").innerHTML=metric("Concursos analisados",fmt(p.total),"Série disponível inteira")+
    metric("Com pares consecutivos",p.total?pct(consecutive/p.total):"—",fmt(consecutive)+" concursos")+
    metric("Com repetição do anterior",p.repeatedPairs?pct((p.repeatedPairs-p.repeat[0])/p.repeatedPairs):"—",fmt(p.repeatedPairs)+" comparações")+
    metric("Referência: par consecutivo",pct(1-adjacentReference(0)),"Modelo uniforme");
  distribution("lab-adjacent",p.adjacent,p.total,[0,1,2,3,4,5],adjacentReference);
  distribution("lab-parity",p.parity,p.total,[0,1,2,3,4,5,6],k=>hypergeometric(30,k));
  distribution("lab-ranges",p.ranges,p.total*6,["01–10","11–20","21–30","31–40","41–50","51–60"],()=>1/6);
  distribution("lab-repeat",p.repeat,p.repeatedPairs,[0,1,2,3,4,5,6],k=>hypergeometric(6,k));
  distribution("lab-prime",p.prime,p.total,[0,1,2,3,4,5,6],k=>hypergeometric(primes.size,k));
  distribution("lab-finals",p.finals,p.total*6,[0,1,2,3,4,5,6,7,8,9],()=>1/10);
  moonRows=rows.map(row=>({row,phase:lunarPhase(row[1])})).filter(d=>d.phase!==null);
  const year=$("moon-year").value;
  const years=[...new Set(moonRows.map(d=>d.row[1].slice(0,4)))].sort().reverse();
  $("moon-year").innerHTML='<option value="">Todos os anos</option>'+years.map(y=>`<option value="${y}">${y}</option>`).join("");
  $("moon-year").value=years.includes(year)?year:"";
  const phase=$("moon-phase").value;
  $("moon-phase").innerHTML=PHASES.map(([label],i)=>`<option value="${i}">${label}</option>`).join("");
  if(phase!=="")$("moon-phase").value=phase;
  $("moon-phase").onchange=$("moon-year").onchange=()=>{moonPage=0;renderMoon();};
  $("moon-cycle").onclick=e=>{const button=e.target.closest("[data-phase]");if(button){$("moon-phase").value=button.dataset.phase;moonPage=0;renderMoon();}};
  $("moon-prev").onclick=()=>{moonPage--;renderMoon();};
  $("moon-next").onclick=()=>{moonPage++;renderMoon();};
  renderMoon();
}
