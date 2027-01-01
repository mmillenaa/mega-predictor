import {parseRegistryText, MAX_REGISTRY_TEXT, MAX_REGISTRY_GAMES} from "./registry-model.mjs?v=apostas-multiplas-v1";
import {valid} from "./data.mjs";

export const CAIXA_URL="https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena";
export const CAIXA_PORTAL="https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx";
export const SPECIAL_SCHEDULE=Object.freeze({
  contest:3100,date:"2027-01-01",time:"11:00",
  source:"https://www.caixa.gov.br/Downloads/caixa-loterias/Cronograma_12_dezembro_2026.pdf"
});
export const PRIZE_NAMES={6:"Sena",5:"Quina",4:"Quadra"};
const pad=n=>String(n).padStart(2,"0");
const safeInt=x=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0;
const validDate=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export const formatDate=s=>validDate(s)?s.split("-").reverse().join("/"):"—";
function apiDate(s){
  if(typeof s!=="string"||!/^\d{2}\/\d{2}\/\d{4}$/.test(s))return null;
  const iso=s.split("/").reverse().join("-");
  return validDate(iso)?iso:null;
}
export function parseTarget(mode,value){
  const s=String(value??"").trim();
  if(mode==="contest"&&/^\d{1,7}$/.test(s)&&Number(s)>0)return {contest:Number(s)};
  if(mode==="date"&&validDate(s))return {date:s};
  return null;
}
// Reaproveita o analisador de apostas de seis a vinte dezenas. Cabeçalhos alfabéticos identificam participantes.
export function parsePool(raw){
  raw=String(raw??"");
  if(raw.length>MAX_REGISTRY_TEXT)return {games:[],fatal:"Texto muito extenso. Divida em lotes menores."};
  const games=[],headings=[];let group="",pendingHeader=null;
  for(const [i,source] of raw.split(/\r?\n/).entries()){
    const line=source.trim();
    if(!line)continue;
    if(/^[\p{L}][\p{L} .’'\-]{0,59}:?$/u.test(line)){
      if(pendingHeader!==null)return {games:[],fatal:"Cabeçalho sem jogos na linha "+pendingHeader+"."};
      group=line.replace(/:$/,"").trim();headings.push(group);pendingHeader=i+1;continue;
    }
    const parsed=parseRegistryText(line);
    if(parsed.fatal)return {games:[],fatal:parsed.fatal};
    for(const g of parsed.games){
      games.push({...g,index:games.length,line:i+1,group});
      if(games.length>MAX_REGISTRY_GAMES)return {games:[],fatal:"Limite de "+MAX_REGISTRY_GAMES+" jogos por lote."};
    }
    if(parsed.games.length)pendingHeader=null;
  }
  if(pendingHeader!==null)return {games:[],fatal:"Cabeçalho sem jogos na linha "+pendingHeader+"."};
  const seen=new Set();let duplicates=0;
  for(const g of games){if(g.key){if(seen.has(g.key))duplicates++;seen.add(g.key);}}
  return {games,headings,duplicates,fatal:""};
}
export function archiveResult(row,source="Acervo histórico do Mega Predictor"){
  if(!valid(row))return null;
  return {contest:row[0],date:row[1],nums:row.slice(2,8).sort((a,b)=>a-b),source,
    rates:[6,5,4].map((hits,i)=>({hits,winners:row[8+i],prize:null}))};
}
export function parseCaixa(payload){
  if(!payload||!safeInt(payload.numero)||payload.numero<1||!apiDate(payload.dataApuracao))throw new Error("Identificação do concurso inválida.");
  const contest=payload.numero,date=apiDate(payload.dataApuracao);
  let result=null;
  const a=payload.listaDezenas;
  if(Array.isArray(a)&&a.length===6&&a.every(n=>typeof n==="string"&&/^\d{1,2}$/.test(n)||typeof n==="number"&&Number.isInteger(n))){
    const nums=a.map(Number).sort((x,y)=>x-y);
    if(nums.every(n=>n>=1&&n<=60)&&new Set(nums).size===6){
      const rates=[6,5,4].map((hits,i)=>{
        // O campo faixa da API da Mega-Sena identifica 1=Sena, 2=Quina, 3=Quadra.
        const tier=Array.isArray(payload.listaRateioPremio)?payload.listaRateioPremio.find(x=>x?.faixa===i+1):null;
        const winners=safeInt(tier?.numeroDeGanhadores)?tier.numeroDeGanhadores:null;
        const prize=typeof tier?.valorPremio==="number"&&Number.isFinite(tier.valorPremio)&&tier.valorPremio>=0?tier.valorPremio:null;
        return {hits,winners,prize};
      });
      result={contest,date,nums,rates,source:"CAIXA · consulta direta"};
    }
  }
  const nextDate=apiDate(payload.dataProximoConcurso),nextContest=payload.numeroConcursoProximo;
  const next=safeInt(nextContest)&&nextContest===contest+1&&nextDate&&nextDate>=date?{contest:nextContest,date:nextDate,source:CAIXA_PORTAL}:null;
  return {contest,date,result,next};
}
export async function fetchCaixaContest(contest=null,{fetchImpl=fetch,timeoutMs=6500}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const response=await fetchImpl(CAIXA_URL+(contest===null?"":"/"+contest),{credentials:"omit",cache:"no-store",signal:controller.signal,headers:{Accept:"application/json"}});
    if(!response.ok)throw new Error("CAIXA indisponível (HTTP "+response.status+").");
    const parsed=parseCaixa(await response.json());
    if(contest!==null&&parsed.contest!==contest)throw new Error("CAIXA retornou outro concurso.");
    return parsed;
  }finally{clearTimeout(timer);}
}
const matches=(x,target)=>x&&(target.contest!==undefined?x.contest===target.contest:x.date===target.date);
export function findArchive(rows,target){
  const hits=rows.filter(r=>target.contest!==undefined?r[0]===target.contest:r[1]===target.date);
  return hits;
}
export function equalResult(a,b){return a.contest===b.contest&&a.date===b.date&&a.nums.join(",")===b.nums.join(",");}
export function getSchedule(target,latest){
  if(matches(latest?.next,target)){
    const item=latest.next;
    // O cronograma documentado serve apenas para o concurso e a data correspondentes.
    return item.contest===SPECIAL_SCHEDULE.contest&&item.date===SPECIAL_SCHEDULE.date?SPECIAL_SCHEDULE:item;
  }
  if(latest&&latest.contest>=SPECIAL_SCHEDULE.contest)return null;
  // Não usar uma data histórica fixa se a CAIXA informar outra data para o mesmo concurso.
  if(latest?.next?.contest===SPECIAL_SCHEDULE.contest&&latest.next.date!==SPECIAL_SCHEDULE.date)return null;
  return matches(SPECIAL_SCHEDULE,target)?SPECIAL_SCHEDULE:null;
}
export const todayBrasilia=(now=new Date())=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
// Somente o concurso de hoje, ainda sem resultado localizado. Sem cronograma,
// exige o número do próximo concurso conhecido (não adivinha uma data passada).
export function manualCandidate(target,schedule,rows=[],now=new Date(),latest=null){
  const today=todayBrasilia(now),last=rows.at(-1);
  if(findArchive(rows,target).length||latest?.result&&matches(latest.result,target))return null;
  if(target.date&&target.date!==today)return null;
  if(schedule)return schedule.date===today&&matches(schedule,target)?{contest:schedule.contest,date:today}:null;
  if(latest){
    if(!latest.result&&latest.date===today&&matches(latest,target))return {contest:latest.contest,date:today};
    if(latest.next)return null;
  }
  if(!target.contest||!last||last[1]>=today||target.contest!==Math.max(last[0],latest?.contest||0)+1)return null;
  return {contest:target.contest,date:today};
}
export function manualResult(identity,text){
  if(!identity||!Number.isSafeInteger(identity.contest)||identity.contest<1||!validDate(identity.date))return null;
  const raw=String(text??"").trim();
  if(!/^\d{1,2}(?:[\s,;\-]+\d{1,2}){5}$/.test(raw))return null;
  const nums=raw.split(/[\s,;\-]+/).map(Number);
  if(new Set(nums).size!==6||nums.some(n=>n<1||n>60))return null;
  return {...identity,nums:nums.sort((a,b)=>a-b),rates:[],source:"Dezenas informadas manualmente · não confirmadas pela CAIXA",provisional:true};
}
export function summarizePool(games,result){
  if(!result||!Array.isArray(result.nums)||result.nums.length!==6||new Set(result.nums).size!==6||result.nums.some(n=>!Number.isInteger(n)||n<1||n>60))throw Error("Resultado incompleto.");
  if(!games.length||games.some(g=>!g.key))throw Error("Corrija os jogos inválidos antes de conferir.");
  const drawn=new Set(result.nums),distribution=Array(7).fill(0);
  const ranked=games.map(g=>{
    const nums=[...g.nums].sort((a,b)=>a-b),matched=nums.filter(n=>drawn.has(n)),hits=matched.length;
    distribution[hits]++;
    return {...g,nums,matched,hits};
  }).sort((a,b)=>b.hits-a.hits||a.index-b.index);
  const max=ranked[0].hits,total=distribution.reduce((sum,n,hits)=>sum+n*hits,0);
  return {ranked,distribution,max,total,average:total/games.length,won:distribution[4]+distribution[5]+distribution[6],best:ranked.filter(g=>g.hits===max)};
}
export function waitingMessage(schedule,now=new Date()){
  if(!schedule)return "Resultado ainda não localizado. Aguarde a publicação ou verifique o número/data do concurso.";
  const date=formatDate(schedule.date);
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  const before=schedule.time?now.getTime()<Date.parse(schedule.date+"T"+schedule.time+":00-03:00"):today<schedule.date;
  return before?"O sorteio está previsto para "+date+(schedule.time?" às "+schedule.time+" (horário de Brasília)":"; horário ainda não informado")+". Aguarde o resultado.":"Aguardando a publicação do resultado do sorteio previsto para "+date+(schedule.time?" às "+schedule.time:"")+".";
}

// Tenta a CAIXA, confere o acervo e não transforma a indisponibilidade em derrota.
export async function lookupContest(target,rows,{fetchOfficial=fetchCaixaContest,refreshArchive=async()=>null}={}){
  let archive=rows||[],archiveSource="Acervo histórico do Mega Predictor",direct=null,latest=null,offline=false;
  let found=findArchive(archive,target);
  if(found.length>1)return {state:"ambiguous",contests:found.map(r=>r[0])};
  const wanted=target.contest??found[0]?.[0];
  if(found.length||wanted!==undefined&&wanted<=(archive.at(-1)?.[0]||0)){
    try{direct=await fetchOfficial(wanted);}catch{offline=true;}
  }else{
    try{
      latest=await fetchOfficial(null);
      if(matches(latest.result,target))direct=latest;
      else if(wanted!==undefined&&wanted<=latest.contest)direct=await fetchOfficial(wanted);
    }catch{offline=true;}
    if(!matches(direct?.result,target)){
      try{const fresh=await refreshArchive();if(fresh?.rows?.length&&fresh.rows.at(-1)[0]>=(archive.at(-1)?.[0]||0)){archive=fresh.rows;archiveSource=fresh.source||archiveSource;}}catch{}
      found=findArchive(archive,target);
      if(found.length>1)return {state:"ambiguous",contests:found.map(r=>r[0])};
      if(found.length&&!direct){try{direct=await fetchOfficial(found[0][0]);}catch{offline=true;}}
    }
  }
  const official=matches(direct?.result,target)?direct.result:null;
  const archived=found.length?archiveResult(found[0],archiveSource):null;
  if(direct?.result&&archived&&!equalResult(direct.result,archived))return {state:"conflict"};
  if(official)return {state:"result",result:official,offline:false};
  if(archived)return {state:"result",result:archived,offline:true};
  const schedule=getSchedule(target,latest);
  const last=archive.at(-1);
  if(schedule)return {state:"waiting",schedule,offline,latest};
  // Uma data interior ao acervo sem correspondência não representa um concurso.
  if(target.date&&last&&target.date<=last[1])return {state:"missing",offline};
  if(target.date&&latest?.next&&target.date<latest.next.date&&target.date>latest.date)return {state:"missing",offline};
  if(target.contest!==undefined&&last&&target.contest<=last[0])return {state:"missing",offline};
  return {state:"waiting",schedule:null,offline,latest};
}
