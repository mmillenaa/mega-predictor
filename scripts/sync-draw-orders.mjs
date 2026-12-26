// Atualização incremental via endpoint público do Portal Loterias CAIXA.
// A consulta é feita no runner, não no navegador. Sem credenciais, sem
// paralelização agressiva e sem descartar a última base validada se falhar.
import {readFile,writeFile,rename} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {parseOrderArchive,validDate,validOrder,sameNumbers} from "../src/order-data.mjs";
export const ENDPOINT="https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena";
export const SECONDARY_URL="https://www.resultadoloteriahoje.com/dados/mega-sena.csv";
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const numbers=a=>Array.isArray(a)&&a.every(n=>typeof n==="string"&&/^\d{1,2}$/.test(n)||Number.isInteger(n))?a.map(Number):null;
const clean=s=>typeof s==="string"?s.replace(/\0/g,"").trim().replace(/\s+/g," "):"";
export function parseCaixaOrder(payload,expected){
  const n=payload?.numero,d=payload?.dataApuracao;
  if(!Number.isInteger(n)||n<1||(expected!==undefined&&n!==expected)||typeof d!=="string"||!/^\d{2}\/\d{2}\/\d{4}$/.test(d))throw Error("Concurso ou data inesperados.");
  const drawDate=d.split("/").reverse().join("-"),drawOrder=numbers(payload.dezenasSorteadasOrdemSorteio),sorted=numbers(payload.listaDezenas);
  if(!validDate(drawDate)||!sameNumbers(drawOrder,sorted))throw Error("CAIXA não forneceu uma ordem válida e compatível com as dezenas.");
  const r={contestNumber:n,drawDate,drawOrder,source:"caixa"};
  const local=clean(payload.localSorteio),municipality=clean(payload.nomeMunicipioUFSorteio);
  if(local)r.local=local;if(municipality)r.municipality=municipality;
  if(!validOrder(r))throw Error("Estrutura inválida.");
  return r;
}
export async function requestCaixa(contest,{fetchImpl=fetch,attempts=2,wait=delay}={}){
  let error;
  for(let i=0;i<attempts;i++){
    try{
      const response=await fetchImpl(ENDPOINT+(contest===undefined?"/":"/"+contest),{headers:{Accept:"application/json","User-Agent":"Mega-Predictor/1.0 (historical-data-sync)"},signal:AbortSignal.timeout(16000)});
      if(!response.ok){const error=Error("HTTP "+response.status);error.status=response.status;throw error;}
      return parseCaixaOrder(await response.json(),contest);
    }catch(e){error=e;if([401,403,429].includes(e.status))throw e;if(i+1<attempts)await wait(2000*(i+1));}
  }
  throw error;
}
function verifyPriority(r){return r.contestNumber>=2436?0:r.contestNumber>=1140?1:2;}
export async function syncOrders(orders,{request=requestCaixa,verifyBatch=3,maxNew=20,wait=delay,log=console.log,warn=console.warn}={}){
  const next=new Map(orders),latest=await request(undefined);
  const initialMax=Math.max(0,...next.keys());
  if(latest.contestNumber<initialMax)throw Error("CAIXA retornou um concurso anterior à base local; não substituímos o acervo.");
  const apply=r=>{
    const before=next.get(r.contestNumber);
    if(before&&(before.drawDate!==r.drawDate||!sameNumbers(before.drawOrder,r.drawOrder))){
      warn("Conflito de data ou conjunto no concurso "+r.contestNumber+"; mantida a versão existente para revisão.");
      return false;
    }
    if(before&&before.drawOrder.join(",")!==r.drawOrder.join(","))log("Ordem corrigida pela CAIXA no concurso "+r.contestNumber+".");
    if(JSON.stringify(before)!==JSON.stringify(r)){next.set(r.contestNumber,r);return true;}
    return false;
  };
  let changed=0;
  // Não saltar lacunas: se houver falha num concurso novo, a próxima execução tenta de novo.
  for(let n=initialMax+1;n<=Math.min(latest.contestNumber,initialMax+maxNew);n++){
    try{if(n!==latest.contestNumber)await wait(800);if(apply(n===latest.contestNumber?latest:await request(n)))changed++;}
    catch(e){warn("Atualização interrompida no concurso "+n+": "+e.message);break;}
  }
  if(latest.contestNumber<=initialMax&&next.get(latest.contestNumber)?.source!=="caixa"){
    if(apply(latest))changed++;
  }
  const pending=[...next.values()].filter(r=>r.source!=="caixa").sort((a,b)=>verifyPriority(a)-verifyPriority(b)||a.contestNumber-b.contestNumber).slice(0,verifyBatch);
  for(const r of pending){
    try{await wait(800);if(apply(await request(r.contestNumber)))changed++;}
    catch(e){warn("Conferência pendente no concurso "+r.contestNumber+": "+e.message);break;}
  }
  return {orders:next,changed,latest:latest.contestNumber};
}
// CSV público com uma linha por concurso. Preserva vírgulas, aspas
// duplicadas, CRLF e quebras de linha dentro de campos entre aspas.
export function splitCsv(text){
  const rows=[];let row=[],field="",quoted=false,afterQuote=false;
  text=text.replace(/^\uFEFF/,"");
  const pushField=()=>{row.push(field);field="";afterQuote=false;};
  const pushRow=()=>{pushField();if(row.some(v=>v!==""))rows.push(row);row=[];};
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){
      if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;afterQuote=true;}}
      else field+=c;
    }else if(c===',')pushField();
    else if(c==="\n"||c==="\r"){if(c==="\r"&&text[i+1]==="\n")i++;pushRow();}
    else if(c==='"'&&!field&&!afterQuote)quoted=true;
    else if(afterQuote||c==='"')throw Error("CSV com aspas inválidas.");
    else field+=c;
  }
  if(quoted)throw Error("CSV truncado.");
  if(field||row.length||afterQuote)pushRow();
  return rows;
}
const csvNums=value=>typeof value==="string"&&/^\d{1,2}(?: +\d{1,2}){5}$/.test(value.trim())?value.trim().split(/ +/).map(Number):null;
export function parseSecondaryCsv(text){
  const [header,...lines]=splitCsv(text);
  if(!header)throw Error("CSV vazio.");
  const required=["concurso","data_sorteio","dezenas","ordem_sorteio"];
  if(required.some(k=>!header.includes(k))||new Set(header).size!==header.length)throw Error("Cabeçalho CSV inesperado.");
  const records=new Map(),seen=new Set();let missingOrder=0,invalid=0,provisional=0,latest=0;
  for(const line of lines){
    if(line.length!==header.length)throw Error("Linha CSV com número de colunas inválido.");
    const o=Object.fromEntries(header.map((k,i)=>[k,line[i]])),n=Number(o.concurso);
    if(!/^\d+$/.test(o.concurso)||!Number.isSafeInteger(n)||n<1||seen.has(n))throw Error("Concurso duplicado ou inválido no CSV.");
    seen.add(n);latest=Math.max(latest,n);
    if(o.provisorio==="1"){provisional++;continue;}
    if(!o.ordem_sorteio?.trim()){missingOrder++;continue;}
    const order=csvNums(o.ordem_sorteio),set=csvNums(o.dezenas);
    if(!validDate(o.data_sorteio)||!sameNumbers(order,set)){invalid++;continue;}
    const record={contestNumber:n,drawDate:o.data_sorteio,drawOrder:order,source:"resultadoloteriahoje"};
    const reportedSource=clean(o.fonte),local=clean(o.local_sorteio),municipality=clean(o.municipio_uf_sorteio);
    if(reportedSource)record.reportedSource=reportedSource;
    if(local)record.local=local;
    if(municipality)record.municipality=municipality;
    if(validOrder(record))records.set(n,record);else invalid++;
  }
  if(!records.size)throw Error("A fonte secundária não contém ordens válidas.");
  return {records,latest,missingOrder,invalid,provisional};
}
export async function requestSecondary({fetchImpl=fetch}={}){
  const response=await fetchImpl(SECONDARY_URL,{headers:{Accept:"text/csv,*/*"},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error("HTTP "+response.status+" na fonte secundária.");
  return parseSecondaryCsv(await response.text());
}
// Auditoria: a fonte secundária nunca corrige nem promove ordens existentes.
// Só anexa concursos inéditos e consecutivos se a cobertura do último
// concurso local concordar em data, conjunto e sequência com a base atual.
export function auditSecondary(orders,records){
  let exact=0,differentOrder=0,differentDateOrSet=0,absent=0;
  const conflicts=[];
  for(const [n,before] of orders){
    const r=records.get(n);
    if(!r){absent++;continue;}
    if(before.drawDate!==r.drawDate||!sameNumbers(before.drawOrder,r.drawOrder)){differentDateOrSet++;conflicts.push(n);continue;}
    if(before.drawOrder.join(",")!==r.drawOrder.join(",")){differentOrder++;conflicts.push(n);continue;}
    exact++;
  }
  return {exact,differentOrder,differentDateOrSet,absent,conflicts};
}
export function syncSecondary(orders,feed,{maxNew=20,log=console.log,warn=console.warn}={}){
  const next=new Map(orders),audit=auditSecondary(orders,feed.records);
  log("Fonte secundária · ordens idênticas: "+audit.exact+" · ordem divergente: "+audit.differentOrder+" · data/conjunto divergente: "+audit.differentDateOrSet+" · sem ordem comparável: "+audit.absent);
  if(audit.conflicts.length)warn("Concursos divergentes (não substituídos): "+audit.conflicts.slice(0,20).join(", ")+(audit.conflicts.length>20?" …":""));
  const max=Math.max(0,...orders.keys()),anchor=feed.records.get(max),before=orders.get(max);
  if(feed.latest<=max)return {orders:next,changed:0,latest:feed.latest,audit};
  if(max&&(!anchor||before.drawDate!==anchor.drawDate||!sameNumbers(before.drawOrder,anchor.drawOrder)||before.drawOrder.join(",")!==anchor.drawOrder.join(","))){
    warn("A fonte secundária não confirma a data e ordem do último concurso local; atualização suspensa.");
    return {orders:next,changed:0,latest:feed.latest,audit};
  }
  let changed=0;
  for(let n=max+1;n<=Math.min(feed.latest,max+maxNew);n++){
    const r=feed.records.get(n);
    if(!r){warn("Concurso "+n+" sem ordem secundária válida; próximos concursos ficam pendentes.");break;}
    next.set(n,r);changed++;
  }
  return {orders:next,changed,latest:feed.latest,audit};
}
export async function syncWithFallback(orders,{official=syncOrders,secondary=requestSecondary,caixaEnabled=true,verifyBatch=3,log=console.log,warn=console.warn}={}){
  let direct={orders:new Map(orders),changed:0,latest:Math.max(0,...orders.keys())},directError=null;
  if(caixaEnabled){
    try{direct=await official(orders,{verifyBatch,log,warn});}
    catch(e){directError=e;warn("CAIXA indisponível: "+e.message+". Tentando a fonte pública secundária.");}
  }else{directError=Error("consulta direta desativada");log("Consulta direta à CAIXA desativada nesta execução.");}
  const uncovered=Math.max(0,...direct.orders.keys())<direct.latest;
  if(!directError&&!uncovered)return direct;
  try{
    const result=syncSecondary(direct.orders,await secondary(),{log,warn});
    return {...result,changed:direct.changed+result.changed};
  }catch(e){
    if(direct.changed){warn("Fonte secundária indisponível: "+e.message+"; preservadas apenas as novas ordens da CAIXA.");return direct;}
    throw Error("Fontes de ordem indisponíveis: "+(directError?.message??"atualização direta incompleta")+"; "+e.message);
  }
}
async function main(){
  const file=new URL("../dados/draw-orders.jsonl",import.meta.url),existing=parseOrderArchive(await readFile(file,"utf8"));
  const verifyBatch=Math.min(30,Math.max(0,Number(process.env.ORDER_VERIFY_BATCH??3)||0));
  const result=await syncWithFallback(existing,{verifyBatch,caixaEnabled:process.env.ORDER_CAIXA_ENABLED!=="0",secondary:process.env.ORDER_SECONDARY_FILE?async()=>parseSecondaryCsv(await readFile(process.env.ORDER_SECONDARY_FILE,"utf8")):requestSecondary});
  if(result.changed){
    const out=[...result.orders.values()].sort((a,b)=>a.contestNumber-b.contestNumber).map(r=>JSON.stringify(r)).join("\n")+"\n";
    parseOrderArchive(out);
    const tmp=new URL(file.href+".tmp");await writeFile(tmp,out,"utf8");await rename(tmp,file);
  }
  console.log("Ordens:",result.orders.size,"| CAIXA direta:",[...result.orders.values()].filter(r=>r.source==="caixa").length,"| fonte secundária:",[...result.orders.values()].filter(r=>r.source==="resultadoloteriahoje").length,"| alteradas:",result.changed,"| último concurso retornado:",result.latest);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(e=>{console.error("Não foi possível sincronizar as ordens de extração: "+e.message);process.exitCode=1;});
}
