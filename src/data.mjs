export const SOURCE = "https://raw.githubusercontent.com/mneves75/megasena-analyser-webapp/main/data/draws.jsonl";
export const SOURCE_REPO = "https://github.com/mneves75/megasena-analyser-webapp";
const idate=/^\d{4}-\d{2}-\d{2}$/;
const validCount=x=>x===null||(Number.isInteger(x)&&x>=0);
export function valid(r) {
  if(!Array.isArray(r)||r.length!==11)return false;
  const [i,d,...a]=r;
  if(!Number.isInteger(i)||i<1||typeof d!=="string"||!idate.test(d)||Number.isNaN(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)return false;
  const nums=a.slice(0,6);
  return nums.every(v=>Number.isInteger(v)&&v>=1&&v<=60)&&new Set(nums).size===6&&a.slice(6).every(validCount);
}
export function parseArchive(text){
  const lines=text.replace(/^\uFEFF/,"").trim().split(/\r?\n/).filter(x=>x.trim());
  if(!lines.length)throw new Error("Fonte vazia.");
  const rows=lines.map((line,i)=>{
    let o;
    try{o=JSON.parse(line)}catch{throw new Error("Registro inválido na linha "+(i+1))}
    if(!o||!Array.isArray(o.numbers))throw new Error("Estrutura inválida na linha "+(i+1));
    const r=[o.contestNumber,o.drawDate,...o.numbers,o.sena?.winners??null,o.quina?.winners??null,o.quadra?.winners??null];
    if(!valid(r))throw new Error("Registro inválido na linha "+(i+1));
    return [r[0],r[1],...r.slice(2,8).sort((a,b)=>a-b),...r.slice(8)];
  }).sort((a,b)=>a[0]-b[0]);
  if(rows[0][0]!==1||rows.some((r,i)=>i>0&&(r[0]!==rows[i-1][0]+1||r[1]<rows[i-1][1])))throw new Error("A fonte possui lacunas, duplicatas ou datas fora de ordem.");
  return rows;
}
export function edition(r){
  const y=Number(r[1].slice(0,4)),d=r[1].slice(5);
  return r[0]%5===0&&((d==="12-31"&&y>=2009)||(d==="01-01"&&y>=2010))?(d==="01-01"?y-1:y):null;
}
export function count(data,index){
  const known=data.filter(r=>r[index]!==null);
  return {value:known.reduce((s,r)=>s+r[index],0),missing:data.length-known.length,known:known.length};
}
export function byYear(rows){
  const m=new Map();
  for(const row of rows){const y=row[1].slice(0,4);if(!m.has(y))m.set(y,[]);m.get(y).push(row)}
  return [...m.entries()].map(([year,r])=>({year,contests:r.length,sena:count(r,8),quina:count(r,9),quadra:count(r,10)}));
}
export async function fetchArchive({fetchImpl=fetch,signal}={}){
  const response=await fetchImpl(SOURCE,{cache:"no-cache",credentials:"omit",signal});
  if(!response.ok)throw new Error("Fonte indisponível (HTTP "+response.status+").");
  return parseArchive(await response.text());
}
