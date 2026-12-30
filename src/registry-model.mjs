// Importação estrita: uma aposta tem de seis a vinte dezenas distintas.
// Rótulos explícitos (inclusive "O1=") nunca entram no jogo.
export const MAX_REGISTRY_TEXT=240000,MAX_REGISTRY_GAMES=5000,MAX_GAME_NUMBERS=20;
const pad=n=>String(n).padStart(2,"0");
export function combinationKey(nums){return [...nums].sort((a,b)=>a-b).map(pad).join("-");}
function readSegment(text,label,line,index){
  const errors=[],body=text.trim().replace(/\.+$/,"").trim();
  let id=null;
  if(label!==null){
    const n=Number(label.replace(/[oO]/g,"0"));
    if(Number.isSafeInteger(n)&&n>=1&&n<=999999)id=n;
    else errors.push("Numeração de jogo inválida.");
  }
  const tokens=body?body.split(/[\s,;\-–—]+/).filter(Boolean):[];
  const plain=tokens.every(t=>/^\d{1,2}$/.test(t));
  const nums=plain?tokens.map(Number):[];
  if(!plain)errors.push("Use apenas dezenas e separadores: espaço, vírgula ou hífen.");
  if(/^[,;\-–—]|[,;\-–—]$|,\s*,|[\-–—]\s*[\-–—]/.test(body))errors.push("Separador incompleto ou dezena ausente.");
  if(tokens.length<6||tokens.length>MAX_GAME_NUMBERS)errors.push("Esperadas de 6 a "+MAX_GAME_NUMBERS+" dezenas; encontradas "+tokens.length+".");
  if(plain&&nums.some(n=>n<1||n>60))errors.push("Dezena fora de 01–60.");
  const repeated=plain?[...new Set(nums.filter((n,i)=>nums.indexOf(n)!==i))]:[];
  if(repeated.length)errors.push("Dezena(s) repetida(s): "+repeated.map(pad).join(", ")+".");
  return {index,line,id,label,raw:text.trim(),nums,errors,repeated,key:errors.length?null:combinationKey(nums)};
}
export function parseRegistryText(raw){
  raw=String(raw??"");
  if(raw.length>MAX_REGISTRY_TEXT)return {games:[],fatal:"Texto muito extenso. Divida em lotes menores."};
  const games=[];
  const add=(segment,label,line)=>games.push(readSegment(segment,label,line,games.length));
  for(const [i,source] of raw.split(/\r?\n/).entries()){
    const line=source.trim();
    if(!line)continue;
    const matches=[...line.matchAll(/(^|[\s.;])([\dOo]{1,16})\s*[)=:]\s*/g)];
    if(!matches.length)add(line,null,i+1);
    else{
      if(matches[0].index>0){
        const leading=line.slice(0,matches[0].index).trim();
        if(leading)add(leading,null,i+1);
      }
      matches.forEach((m,j)=>add(line.slice(m.index+m[0].length,matches[j+1]?.index??line.length),m[2],i+1));
    }
    if(games.length>MAX_REGISTRY_GAMES)return {games:[],fatal:"Limite de "+MAX_REGISTRY_GAMES+" jogos por lote. Divida a lista."};
  }
  return {games,fatal:""};
}
export function buildHistoryIndex(rows){
  const index=new Map();
  for(const r of rows||[]){
    const nums=r.slice(2,8);
    if(nums.length!==6||nums.some(n=>!Number.isInteger(n)||n<1||n>60)||new Set(nums).size!==6)continue;
    const key=combinationKey(nums);
    if(!index.has(key))index.set(key,[]);
    index.get(key).push({contest:r[0],date:r[1],nums});
  }
  for(const matches of index.values())matches.sort((a,b)=>b.contest-a.contest);
  return index;
}
// Dois blocos de 30 bits: cada resultado continua sendo um conjunto de seis.
// Para apostas múltiplas, percorremos os sorteios, sem gerar C(k,6) combinações.
function masks(nums){
  let low=0,high=0;
  for(const n of nums){if(n<=30)low|=1<<(n-1);else high|=1<<(n-31);}
  return [low,high];
}
export function auditRegistry(parsed,historyIndex=null){
  const keys=new Map(),ids=new Map(),explicit=new Set(),cache=new Map();
  let maskedHistory=null;
  function findMatches(game){
    if(!game.key||historyIndex===null)return null;
    if(game.nums.length===6)return historyIndex.get(game.key)||[];
    if(cache.has(game.key))return cache.get(game.key);
    maskedHistory??=Array.from(historyIndex.values(),matches=>({mask:masks(matches[0].nums),matches}));
    const [low,high]=masks(game.nums),found=[];
    for(const {mask:[a,b],matches} of maskedHistory){
      if((low&a)===a&&(high&b)===b)found.push(...matches);
    }
    found.sort((a,b)=>b.contest-a.contest);
    cache.set(game.key,found);
    return found;
  }
  const games=parsed.games.map(game=>{
    const {key,id}=game;
    const duplicateOf=key&&keys.has(key)?keys.get(key):null;
    const duplicateIdOf=id!==null&&ids.has(id)?ids.get(id):null;
    if(key&&!keys.has(key))keys.set(key,game.index);
    if(id!==null){explicit.add(id);if(!ids.has(id))ids.set(id,game.index);}
    const matches=findMatches(game);
    const sorted=key?[...game.nums].sort((a,b)=>a-b):[];
    const differences=sorted.slice(1).map((n,i)=>n-sorted[i]);
    return {...game,duplicateOf,duplicateIdOf,matches,differences};
  });
  const numbered=[...explicit].sort((a,b)=>a-b),gaps=[];
  let expected=1;
  for(const id of numbered){if(id>expected)gaps.push({from:expected,to:id-1});expected=id+1;}
  const gapCount=gaps.reduce((sum,g)=>sum+g.to-g.from+1,0);
  const mixed=games.some(g=>g.label===null)&&games.some(g=>g.label!==null);
  const invalid=games.filter(g=>!g.key).length,duplicates=games.filter(g=>g.duplicateOf!==null).length,
    duplicateIds=games.filter(g=>g.duplicateIdOf!==null).length;
  const historical=games.filter(g=>g.matches?.length>0).length,novel=games.filter(g=>g.matches!==null&&g.matches.length===0).length;
  return {games,fatal:parsed.fatal,invalid,duplicates,duplicateIds,gaps,gapCount,mixed,historical,novel,
    warning:Boolean(gapCount||duplicates||duplicateIds||mixed),historyReady:historyIndex!==null};
}
