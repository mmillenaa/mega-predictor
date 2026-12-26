// Arquivo complementar de ordem de extração. Não altera o vetor histórico
// de 11 campos usado pelos modelos de conjuntos e pelas contagens de prêmios.
export const ORDER_ARCHIVE="./dados/draw-orders.jsonl";
export const ORDER_SOURCES=Object.freeze({caixa:"CAIXA",asloterias:"As Loterias (ordem ainda não conferida com a CAIXA)",resultadoloteriahoje:"Resultado Loteria Hoje (fonte secundária)"});
const iso=/^\d{4}-\d{2}-\d{2}$/;
export function validDate(d){
  return typeof d==="string"&&iso.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
}
export function validNumbers(a){
  return Array.isArray(a)&&a.length===6&&a.every(n=>Number.isInteger(n)&&n>=1&&n<=60)&&new Set(a).size===6;
}
export function sameNumbers(a,b){
  return validNumbers(a)&&validNumbers(b)&&a.slice().sort((x,y)=>x-y).join(",")===b.slice().sort((x,y)=>x-y).join(",");
}
export function validOrder(record){
  return !!record&&Number.isInteger(record.contestNumber)&&record.contestNumber>0&&validDate(record.drawDate)&&validNumbers(record.drawOrder)&&Object.hasOwn(ORDER_SOURCES,record.source)&&
    [record.local,record.municipality,record.reportedSource].every(s=>s===undefined||typeof s==="string");
}
export function parseOrderArchive(text){
  const map=new Map();
  const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/).filter(s=>s.trim());
  if(!lines.length)throw Error("Arquivo de ordem vazio.");
  lines.forEach((s,i)=>{
    let record;try{record=JSON.parse(s);}catch{throw Error("JSON inválido na linha "+(i+1));}
    if(!validOrder(record)||map.has(record.contestNumber))throw Error("Registro de ordem inválido ou duplicado na linha "+(i+1));
    map.set(record.contestNumber,record);
  });
  return map;
}
export function orderForRow(row,orders){
  const rec=orders.get(row[0]);
  return rec&&rec.drawDate===row[1]&&sameNumbers(rec.drawOrder,row.slice(2,8))?rec:null;
}
export async function fetchOrderArchive({fetchImpl=fetch,signal}={}){
  const res=await fetchImpl(ORDER_ARCHIVE,{credentials:"omit",cache:"no-cache",signal});
  if(!res.ok)throw Error("HTTP "+res.status);
  return parseOrderArchive(await res.text());
}
