// Série histórica: dados descritivos, sem extrapolação.
export function yearMatrix(rows) {
  const map=new Map();
  for(const row of rows) {
    const year=Number(row[1].slice(0,4));
    if(!map.has(year)) map.set(year,{year,total:0,counts:Array(61).fill(0)});
    const d=map.get(year);
    d.total++;
    for(const n of row.slice(2,8)) d.counts[n]++;
  }
  return [...map.values()].sort((a,b)=>a.year-b.year);
}
const locale=n=>n.toLocaleString("pt-BR");
const pad=n=>String(n).padStart(2,"0");
const percent=x=>x.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1});
const niceStep=max=>{
  const target=max/5,m=10**Math.floor(Math.log10(target));
  return Math.max(1,[1,2,5,10].find(k=>k*m>=target)*m);
};
export function historyGeometry(data,mode="count") {
  const w=Math.max(990,68+32*data.length),h=435,L=60,R=26,T=25,B=56;
  const pw=w-L-R,ph=h-T-B;
  const value=(n,i)=>mode==="rate"?100*data[i].counts[n]/data[i].total:data[i].counts[n];
  const max=Math.max(1,...data.flatMap((d,i)=>d.counts.slice(1).map((_,j)=>value(j+1,i))));
  const step=niceStep(max),top=Math.ceil(max/step)*step;
  const x=i=>data.length===1?L+pw/2:L+i*pw/(data.length-1);
  const y=v=>T+ph*(1-v/top);
  const path=n=>data.map((d,i)=>(i?"L":"M")+x(i).toFixed(2)+","+y(value(n,i)).toFixed(2)).join(" ");
  return {w,h,L,R,T,B,pw,ph,value,step,top,x,y,path};
}
export function buildHistorySvg(data,mode="count") {
  if(!data.length)return "";
  const g=historyGeometry(data,mode);
  let out=`<svg viewBox="0 0 ${g.w} ${g.h}" role="img" aria-label="Gráfico de linhas das 60 dezenas por ano">`;
  for(let i=0;i<=Math.round(g.top/g.step);i++){
    const v=i*g.step, yy=g.y(v);
    out+=`<line class="history-gridline" x1="${g.L}" x2="${g.w-g.R}" y1="${yy}" y2="${yy}"/><text class="history-axis" x="${g.L-9}" y="${yy+4}" text-anchor="end">${locale(v)}${mode==="rate"?"%":""}</text>`;
  }
  for(let i=0;i<data.length;i++){
    const x=g.x(i);
    out+=`<line class="history-year-line" x1="${x}" x2="${x}" y1="${g.T}" y2="${g.h-g.B}"/><text class="history-axis history-year" x="${x}" y="${g.h-g.B+20}" text-anchor="middle">${data[i].year}</text>`;
  }
  out+=`<text class="history-axis history-axis-title" x="${g.L}" y="14">${mode==="rate"?"% dos concursos":"Aparições"}</text><text class="history-axis history-axis-title" x="${g.w-g.R}" y="${g.h-8}" text-anchor="end">Ano civil</text>`;
  for(let n=1;n<=60;n++)out+=data.length===1
    ? `<circle class="history-line history-single-point" data-series="${n}" cx="${g.x(0)}" cy="${g.y(g.value(n,0))}" r="3.5"/>`
    : `<path class="history-line" data-series="${n}" d="${g.path(n)}"/>`;
  out+=`<line class="history-crosshair" x1="0" x2="0" y1="${g.T}" y2="${g.h-g.B}" visibility="hidden"/><path class="history-highlight" d="" visibility="hidden"/><circle class="history-dot" cx="0" cy="0" r="4.5" visibility="hidden"/>`;
  return out+"</svg>";
}
export function nearestSeries(data,g,sx,sy,forced=null) {
  if(!data.length||sx<g.L||sx>g.w-g.R||sy<g.T||sy>g.h-g.B)return null;
  const pos=data.length===1?0:(sx-g.L)/g.pw*(data.length-1);
  const lo=Math.max(0,Math.floor(pos)),hi=Math.min(data.length-1,lo+1),f=pos-lo;
  let closest=forced||0,dist=Infinity;
  if(!forced){
    for(let n=1;n<=60;n++){
      const yy=g.y(g.value(n,lo)*(1-f)+g.value(n,hi)*f);
      const d=Math.abs(sy-yy);
      if(d<dist){dist=d;closest=n;}
    }
    if(dist>20)return null;
  }
  return {number:closest,index:Math.max(0,Math.min(data.length-1,Math.round(pos)))};
}
let currentData=[];
export function renderNumberHistory(rows) {
  const root=document.getElementById("number-history");
  if(!root)return;
  const detail=document.getElementById("history-detail");
  const selector=document.getElementById("history-number");
  const modePick=document.getElementById("history-mode");
  currentData=yearMatrix(rows);
  if(selector.options.length===1){
    for(let i=1;i<=60;i++){const opt=document.createElement("option");opt.value=i;opt.textContent=pad(i);selector.append(opt);}
  }
  function render(){
    const data=currentData;
    if(!data.length){root.innerHTML='<p class="empty">Aguardando dados.</p>';detail.textContent="Aguardando dados.";return;}
    const mode=modePick.value, g=historyGeometry(data,mode);
    root.innerHTML='<div class="line-canvas" style="min-width:'+g.w+'px">'+buildHistorySvg(data,mode)+'<div class="history-tooltip" hidden aria-hidden="true"></div></div>';
    const svg=root.querySelector("svg"),canvas=root.querySelector(".line-canvas"),tooltip=root.querySelector(".history-tooltip");
    const focus=svg.querySelector(".history-highlight"),cross=svg.querySelector(".history-crosshair"),dot=svg.querySelector(".history-dot");
    let pinned=Number(selector.value)||0,activeIndex=data.length-1;
    function clear(){
      focus.setAttribute("visibility","hidden");cross.setAttribute("visibility","hidden");dot.setAttribute("visibility","hidden");
      svg.classList.remove("has-highlight");tooltip.hidden=true;
      detail.textContent="Passe o cursor sobre uma linha ou escolha uma dezena.";
    }
    function highlight(n,i,point=null){
      if(!n||!data[i])return clear();
      activeIndex=i;
      const d=data[i],count=d.counts[n],rate=100*count/d.total;
      focus.setAttribute("d",g.path(n));focus.setAttribute("visibility","visible");svg.classList.add("has-highlight");
      const x=g.x(i),y=g.y(g.value(n,i));
      cross.setAttribute("x1",x);cross.setAttribute("x2",x);cross.setAttribute("visibility","visible");
      dot.setAttribute("cx",x);dot.setAttribute("cy",y);dot.setAttribute("visibility","visible");
      const message=`Dezena ${pad(n)} · ${d.year}: ${locale(count)} aparições em ${locale(d.total)} concursos (${percent(rate)}%)`;
      detail.textContent=message+(pinned?" · destaque fixado":"");
      if(point){
        tooltip.innerHTML=`<strong>Dezena ${pad(n)} · ${d.year}</strong><span>${locale(count)} aparições</span><small>${percent(rate)}% de ${locale(d.total)} concursos</small>`;
        tooltip.hidden=false;
        const rect=canvas.getBoundingClientRect();
        const left=Math.min(Math.max(8,point.clientX-rect.left+13),Math.max(8,rect.width-tooltip.offsetWidth-8));
        const top=Math.min(Math.max(8,point.clientY-rect.top-26),Math.max(8,rect.height-tooltip.offsetHeight-8));
        tooltip.style.left=left+"px";tooltip.style.top=top+"px";
      }else tooltip.hidden=true;
    }
    function nearest(e){
      const rect=svg.getBoundingClientRect();
      const sx=(e.clientX-rect.left)*g.w/rect.width,sy=(e.clientY-rect.top)*g.h/rect.height;
      return nearestSeries(data,g,sx,sy,pinned||null);
    }
    svg.addEventListener("pointermove",e=>{
      const hit=nearest(e);
      if(hit)highlight(hit.number,hit.index,e);else if(!pinned)clear();else tooltip.hidden=true;
    });
    svg.addEventListener("pointerleave",()=>{if(pinned)highlight(pinned,activeIndex);else clear();});
    svg.addEventListener("click",e=>{
      const hit=nearest(e);
      if(!hit)return;
      if(pinned){pinned=0;selector.value="";clear();}
      else {pinned=hit.number;selector.value=String(pinned);highlight(pinned,hit.index,e);}
    });
    selector.onchange=()=>{pinned=Number(selector.value)||0;if(pinned)highlight(pinned,activeIndex);else clear();};
    if(pinned)highlight(pinned,activeIndex);else clear();
  }
  modePick.onchange=render;
  render();
}
