import {SOURCE,parseArchive} from "./data.mjs";
const KEY="mega-predictor-archive-v1";
export const SOURCES=[
  [SOURCE,"GitHub · fonte principal"],
  ["./dados/draws.jsonl","Cópia automática do Mega Predictor"],
  ["https://cdn.jsdelivr.net/gh/mneves75/megasena-analyser-webapp@main/data/draws.jsonl","Espelho CDN (pode estar atrasado)"]
];
function cached(storage){
  try {
    const item=JSON.parse(storage?.getItem(KEY)||"null");
    return item?{...item,rows:parseArchive(item.text)}:null;
  } catch {return null;}
}
export async function fetchResilient({fetchImpl=fetch,signal,storage,minContest=0,onSource=()=>{},timeoutMs=7000,preferRows=null}={}){
  const backup=cached(storage),floor=Math.max(minContest,backup?.rows.at(-1)?.[0]||0),errors=[];
  let best=null;
  for(const [url,label] of SOURCES){
    if(signal?.aborted)break;
    const controller=new AbortController();
    const abort=()=>controller.abort();
    signal?.addEventListener("abort",abort,{once:true});
    const timeout=setTimeout(abort,timeoutMs);
    try{
      const response=await fetchImpl(url,{credentials:"omit",signal:controller.signal});
      if(!response.ok)throw new Error("HTTP "+response.status);
      const text=await response.text(),rows=parseArchive(text);
      if(rows.at(-1)[0]<floor)throw new Error("Série mais antiga que a última disponível");
      if(preferRows&&!preferRows(rows)){
        if(!best||rows.at(-1)[0]>best.rows.at(-1)[0])best={rows,text,label};
        continue;
      }
      try{storage?.setItem(KEY,JSON.stringify({text,savedAt:new Date().toISOString()}));}catch{}
      onSource({label,cached:false});
      return rows;
    }catch(err){errors.push(label+": "+(err.message||err.name));}
    finally{clearTimeout(timeout);signal?.removeEventListener("abort",abort);}
  }
  if(best){
    try{storage?.setItem(KEY,JSON.stringify({text:best.text,savedAt:new Date().toISOString()}));}catch{}
    onSource({label:best.label,cached:false});
    return best.rows;
  }
  if(backup&&backup.rows.at(-1)[0]>=minContest){
    onSource({label:"Última cópia salva no navegador",cached:true,savedAt:backup.savedAt});
    return backup.rows;
  }
  throw new Error(errors.join(" | ")||"Consulta interrompida");
}
