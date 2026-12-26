// Consulta documental: a seleção não modifica as probabilidades de sorteio.
export function parseSelection(input,{min=0,max=6}={}){
  const text=String(input??"").trim();
  if(text.length>100)return {numbers:[],error:"Selecione no máximo seis dezenas."};
  if(!text)return min?{numbers:[],error:"Informe pelo menos "+min+" dezena."}:{numbers:[],error:null};
  if(!/^\d{1,2}(?:[\s,;/-]+\d{1,2})*$/.test(text))return {numbers:[],error:"Use dezenas inteiras de 01 a 60, separadas por espaços ou vírgulas."};
  const values=text.split(/[\s,;/-]+/).map(Number);
  if(values.some(n=>n<1||n>60))return {numbers:[],error:"Todas as dezenas devem estar entre 01 e 60."};
  if(new Set(values).size!==values.length)return {numbers:[],error:"Não repita dezenas."};
  if(values.length<min||values.length>max)return {numbers:[],error:"Selecione "+(min===max?String(max):"de "+min+" a "+max)+" dezenas."};
  return {numbers:values.sort((a,b)=>a-b),error:null};
}
function combinations(a,k){
  const out=[],part=[];
  const walk=start=>{
    if(part.length===k){out.push(part.slice());return;}
    for(let i=start;i<=a.length-k+part.length;i++){part.push(a[i]);walk(i+1);part.pop();}
  };
  walk(0);return out;
}
export function containsGroup(row,group){return group.every(n=>row.slice(2,8).includes(n));}
export function selectedHistory(rows,selection){
  const numbers=selection.slice().sort((a,b)=>a-b), ordered=rows.slice().sort((a,b)=>a[0]-b[0]),n=ordered.length;
  const singles=numbers.map(number=>({number,count:0,last:null,lastIndex:null}));
  const groups=[...combinations(numbers,2),...combinations(numbers,3)].map(values=>({values,count:0,last:null}));
  const dist=Array(numbers.length+1).fill(0),matches=[];
  for(let i=0;i<n;i++){
    const row=ordered[i],s=new Set(row.slice(2,8)),common=numbers.filter(x=>s.has(x)),count=common.length;
    dist[count]++;matches.push({row,common,count});
    for(const x of singles)if(s.has(x.number)){x.count++;x.last=row;x.lastIndex=i;}
    for(const g of groups)if(g.values.every(x=>s.has(x))){g.count++;g.last=row;}
  }
  matches.sort((a,b)=>b.count-a.count||b.row[0]-a.row[0]);
  const best=n?matches[0].count:null;
  return {n,numbers,dist,matches,best,complete:dist[numbers.length],
    singles:singles.map(x=>({...x,absence:x.lastIndex==null?null:n-1-x.lastIndex})),
    groups:groups.sort((a,b)=>a.values.length-b.values.length||b.count-a.count||a.values.join(",").localeCompare(b.values.join(",")))};
}
export function filterMatches(model,{overlap="best",group=null}={}){
  if(!model?.n)return [];
  if(group)return model.matches.filter(m=>group.every(n=>m.common.includes(n)));
  if(overlap==="all")return model.matches.filter(m=>m.count>0);
  if(overlap==="best")return model.best>0?model.matches.filter(m=>m.count===model.best):[];
  return model.matches.filter(m=>m.count===Number(overlap));
}
