export function yearMatrix(rows) {
  const map = new Map();
  for (const row of rows) {
    const year = Number(row[1].slice(0,4));
    if (!map.has(year)) {
      map.set(year,{year,total:0,counts:Array(61).fill(0)});
    }
    const d = map.get(year);
    d.total++;
    for (const number of row.slice(2,8)) {
      d.counts[number]++;
    }
  }
  return [...map.values()].sort((a,b)=>a.year-b.year);
}

export function renderNumberHistory(rows,root,detail,legend) {
  if (!root) return;
  const data = yearMatrix(rows);

  if (!data.length) {
    root.innerHTML='<p class="empty">Aguardando dados.</p>';
    return;
  }

  const max = Math.max(
    20,
    Math.ceil(Math.max(...data.flatMap(
      d=>d.counts.slice(1).map(n=>100*n/d.total)
    ))/5)*5
  );

  legend.textContent=max+"%";

  const percent=n=>n.toLocaleString("pt-BR",{
    minimumFractionDigits:1,
    maximumFractionDigits:1
  })+"%";

  const color=t=>`rgb(${[246,248,239].map(
    (v,i)=>Math.round(v+([36,104,71][i]-v)*t)
  ).join(",")})`;

  let out=`<table class="heat-table" style="--years:${data.length}">
  <thead><tr><th scope="col">Dez.</th>`;

  for(const d of data){
    out+=`<th scope="col" title="${d.total} concursos">${d.year}</th>`;
  }

  out+="</tr></thead><tbody>";

  for(let n=1;n<=60;n++){
    const number=String(n).padStart(2,"0");
    out+=`<tr><th scope="row">${number}</th>`;

    for(const d of data){
      const count=d.counts[n];
      const rate=100*count/d.total;
      const t=rate/max;

      const label=`Dezena ${number} · ${d.year}: ${count} de ${d.total} concursos (${percent(rate)})`;

      out+=`<td title="${label}" data-detail="${label}" style="background:${color(t)};color:${t>.58?"#fff":"#243b2d"}">${count}</td>`;
    }

    out+="</tr>";
  }

  root.innerHTML=out+"</tbody></table>";

  root.onclick=e=>{
    const cell=e.target.closest("[data-detail]");
    if(cell) detail.textContent=cell.dataset.detail;
  };
}