// Visualizações quantitativas sem dependências; a mesma evidência permanece nas
// tabelas suplementares. Não altera os cálculos estatísticos do laboratório.
export const GROUP_COLORS=["#32745c","#b38336","#5377a5","#aa5967","#7865a2","#668440"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pct=n=>Math.max(0,Math.min(100,n));
export function radialLayout(numbers,width=620,height=620){
 const ordered=[...new Set(numbers)].sort((a,b)=>a-b),cx=width/2,cy=height/2,r=Math.min(width,height)/2-38;
 return ordered.map((n,i)=>{const angle=2*Math.PI*i/Math.max(1,ordered.length)-Math.PI/2;return {n,x:cx+r*Math.cos(angle),y:cy+r*Math.sin(angle),angle};});
}
export function hyperLayout(groups,width=620,height=620){
 const nodes=radialLayout(groups.flatMap(g=>g.nums),width,height),lookup=new Map(nodes.map(n=>[n.n,n]));
 return {nodes,polygons:groups.map((group,i)=>({index:i,color:GROUP_COLORS[i%GROUP_COLORS.length],points:group.nums.map(n=>lookup.get(n)).sort((a,b)=>a.angle-b.angle)}))};
}
export const supplement=(title,content)=>'<details class="rel-supplement"><summary>'+esc(title)+'</summary>'+content+'</details>';
const formatDefault=v=>Number.isFinite(v)?v.toLocaleString("pt-BR",{maximumFractionDigits:3}):"—";
const btnAttrs=(action,value)=>action?' data-'+action+'="'+esc(value)+'"':"";
// Each visual row includes visible numerical values and an optional keyboard-operable drilldown.
export function compareBars(items,{max,format=formatDefault,label="Comparação",legend="",action=null,referenceLabel="Referência"}={}){
 const upper=max??Math.max(1e-12,...items.flatMap(x=>[x.value??0,x.reference??0]));
 const w=v=>Number.isFinite(v)&&upper>0?pct(v/upper*100):0;
 if(!items.length)return '<p class="note">Dados insuficientes para o gráfico.</p>';
 return '<div class="rel-viz" role="group" aria-label="'+esc(label)+'">'+(legend?'<p class="rel-chart-key"><span><i class="rel-key observed"></i> '+esc(legend)+'</span><span><i class="rel-key reference"></i> '+esc(referenceLabel)+'</span></p>':"")+
 items.map(x=>'<div class="rel-viz-row">'+(action?'<button type="button" class="rel-viz-label"'+btnAttrs(action,x.id)+'>'+esc(x.name)+'</button>':'<span class="rel-viz-label">'+esc(x.name)+'</span>')+'<div class="rel-viz-comparison" aria-hidden="true"><div class="rel-viz-track"><span style="width:'+w(x.value)+'%"></span></div>'+(Number.isFinite(x.reference)?'<div class="rel-viz-track reference"><span style="width:'+w(x.reference)+'%"></span></div>':"")+'</div><div class="rel-viz-values"><strong>'+esc(format(x.value))+'</strong>'+(Number.isFinite(x.reference)?'<small>'+esc(format(x.reference))+'</small>':"")+'</div></div>').join("")+'</div>';
}
// Centered signed z, correlations and covariances. Left/right convey the sign.
export function signedBars(items,{max,format=formatDefault,action=null,label="Desvios"}={}){
 const limit=max??Math.max(1e-12,...items.map(x=>Math.abs(x.value??0)));
 if(!items.length)return '<p class="note">Dados insuficientes para o gráfico.</p>';
 return '<div class="rel-viz rel-diverging" role="group" aria-label="'+esc(label)+'"><p class="rel-chart-key"><span><i class="rel-key negative"></i> Negativo</span><span><i class="rel-key observed"></i> Positivo</span></p>'+items.map(x=>'<div class="rel-viz-row">'+(action?'<button type="button" class="rel-viz-label"'+btnAttrs(action,x.id)+'>'+esc(x.name)+'</button>':'<span class="rel-viz-label">'+esc(x.name)+'</span>')+'<div class="rel-signed-track" aria-hidden="true"><span class="'+(x.value<0?"negative":"positive")+'" style="width:'+pct(Math.abs(x.value??0)/limit*50)+'%"></span></div><div class="rel-viz-values"><strong>'+esc(format(x.value))+'</strong>'+(x.detail?'<small>'+esc(x.detail)+'</small>':"")+'</div></div>').join("")+'</div>';
}
// Exact SVG polylines, with missing values represented by breaks rather than zeros.
// Labels and tabular equivalents remain available outside the graphic.
export function lineChart(series,{min,max,label="Gráfico de linhas",format=formatDefault,xFormat=String}={}){
 const pts=series.flatMap(s=>s.points).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
 if(pts.length<2||new Set(pts.map(p=>p.x)).size<2)return '<p class="note">Amostra insuficiente para desenhar a curva.</p>';
 const W=680,H=248,L=54,R=14,T=12,B=31,xt=Math.min(...pts.map(p=>p.x)),xb=Math.max(...pts.map(p=>p.x));
 let yt=min??Math.min(...pts.map(p=>p.y)),yb=max??Math.max(...pts.map(p=>p.y));
 if(yb===yt){const pad=Math.max(.000001,Math.abs(yb)*.025);yt-=pad;yb+=pad;}
 const x=v=>L+(v-xt)/(xb-xt||1)*(W-L-R),y=v=>T+(yb-v)/(yb-yt||1)*(H-T-B);
 let out='<div class="rel-line-chart"><div class="rel-chart-key">'+series.map((s,i)=>'<span><i class="rel-key '+(i?"reference":"observed")+'"></i> '+esc(s.name)+'</span>').join("")+'</div><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(label)+'">';
 for(let i=0;i<=4;i++){
  const v=yt+(yb-yt)*i/4,yy=y(v);
  out+='<line x1="'+L+'" y1="'+yy+'" x2="'+(W-R)+'" y2="'+yy+'" class="rel-gridline"/><text x="'+(L-6)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(format(v))+'</text>';
 }
 for(let i=0;i<=4;i++){const v=xt+(xb-xt)*i/4;out+='<text x="'+x(v)+'" y="'+(H-10)+'" text-anchor="'+(i===0?"start":i===4?"end":"middle")+'">'+esc(xFormat(v))+'</text>';}
 for(let i=0;i<series.length;i++){
  let runs=[],current=[];
  for(const p of series[i].points){if(!Number.isFinite(p.x)||!Number.isFinite(p.y)){if(current.length)runs.push(current);current=[];}else current.push([x(p.x),y(p.y)]);}
  if(current.length)runs.push(current);
  for(const run of runs){const cls=i?"rel-line reference":"rel-line";if(run.length===1)out+='<circle class="'+cls+'" cx="'+run[0][0]+'" cy="'+run[0][1]+'" r="3"/>';else out+='<polyline class="'+cls+'" points="'+run.map(p=>p.map(v=>v.toFixed(2)).join(",")).join(" ")+'"/>';}
 }
 return out+'</svg></div>';
}
