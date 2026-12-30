// Consulta documental: a seleção não modifica as probabilidades de sorteio.
import {signature,profileLabel} from "./pattern-calculator-model.mjs?v=lab-v1";
export function parseSelection(input,{min=0,max=6,preserveOrder=false}={}){
  const text=String(input??"").trim();
  if(text.length>100)return {numbers:[],error:"Selecione no máximo "+max+" dezenas."};
  if(!text)return min?{numbers:[],error:"Informe pelo menos "+min+" dezena."}:{numbers:[],error:null};
  if(!/^\d{1,2}(?:[\s,;/-]+\d{1,2})*$/.test(text))return {numbers:[],error:"Use dezenas inteiras de 01 a 60, separadas por espaços ou vírgulas."};
  const values=text.split(/[\s,;/-]+/).map(Number);
  if(values.some(n=>n<1||n>60))return {numbers:[],error:"Todas as dezenas devem estar entre 01 e 60."};
  if(new Set(values).size!==values.length)return {numbers:[],error:"Não repita dezenas."};
  if(values.length<min||values.length>max)return {numbers:[],error:"Selecione "+(min===max?String(max):"de "+min+" a "+max)+" dezenas."};
  return {numbers:preserveOrder?values:values.sort((a,b)=>a-b),error:null};
}
function combinations(a,k){
  const out=[],part=[];
  const walk=start=>{
    if(part.length===k){out.push(part.slice());return;}
    for(let i=start;i<=a.length-k+part.length;i++){part.push(a[i]);walk(i+1);part.pop();}
  };
  walk(0);return out;
}
export const adjacentGaps=values=>{
  const a=values.slice().sort((x,y)=>x-y);
  return a.slice(1).map((n,i)=>n-a[i]);
};
const sum=values=>values.reduce((a,b)=>a+b,0);
const structuralOrder=(a,b)=>a.gapDistance-b.gapDistance||a.sumDistance-b.sumDistance||b.row[0]-a.row[0];
// Exact gaps describe the same five distances in the same order. An equal
// six-number set is an exact result, not a separate translated twin.
function structureOf(matches,numbers){
  if(numbers.length!==6)return null;
  const gaps=adjacentGaps(numbers),total=sum(numbers),profile=signature(numbers);
  const comparisons=matches.map(m=>{
    const values=m.row.slice(2,8),actualGaps=adjacentGaps(values),actualSum=sum(values);
    const gapDistance=actualGaps.reduce((s,n,i)=>s+Math.abs(n-gaps[i]),0);
    return {...m,gaps:actualGaps,sum:actualSum,gapDistance,sumDistance:Math.abs(actualSum-total),sameProfile:signature(values)===profile};
  }).sort(structuralOrder);
  return {gaps,total,profile,profileLabel:profileLabel(profile),comparisons,
    twins:comparisons.filter(x=>x.gapDistance===0&&x.count!==6),
    sameSum:comparisons.filter(x=>x.sumDistance===0),
    sameProfile:comparisons.filter(x=>x.sameProfile),
    nearest:comparisons.filter(x=>x.count!==6).slice(0,10)};
}
export function containsGroup(row,group){return group.every(n=>row.slice(2,8).includes(n));}
export function selectedHistory(rows,selection){
  const numbers=selection.slice().sort((a,b)=>a-b), ordered=rows.slice().sort((a,b)=>a[0]-b[0]),n=ordered.length;
  const singles=numbers.map(number=>({number,count:0,last:null,lastIndex:null}));
  const groups=[...combinations(numbers,2),...combinations(numbers,3)].map(values=>({values,count:0,last:null}));
  const largeGroups=[...combinations(numbers,4),...combinations(numbers,5)].map(values=>({values,count:0,rows:[],consecutive:[]}));
  const dist=Array(numbers.length+1).fill(0),matches=[];
  for(let i=0;i<n;i++){
    const row=ordered[i],s=new Set(row.slice(2,8)),common=numbers.filter(x=>s.has(x)),count=common.length;
    dist[count]++;matches.push({row,common,count});
    for(const x of singles)if(s.has(x.number)){x.count++;x.last=row;x.lastIndex=i;}
    for(const g of groups)if(g.values.every(x=>s.has(x))){g.count++;g.last=row;}
    if(count>=4)for(const g of largeGroups)if(g.values.every(x=>s.has(x))){
      const prev=g.rows.at(-1);
      // "Consecutive" here means consecutive OFFICIAL contest numbers,
      // not adjacent entries in a filtered subset (e.g. Virada).
      if(prev&&row[0]===prev[0]+1)g.consecutive.push([prev,row]);
      g.rows.push(row);g.count++;
    }
  }
  matches.sort((a,b)=>b.count-a.count||b.row[0]-a.row[0]);
  const best=n?matches[0].count:null;
  return {n,numbers,dist,matches,best,complete:dist[numbers.length],
    singles:singles.map(x=>({...x,absence:x.lastIndex==null?null:n-1-x.lastIndex})),
    groups:groups.sort((a,b)=>a.values.length-b.values.length||b.count-a.count||a.values.join(",").localeCompare(b.values.join(","))),
    largeGroups:largeGroups.filter(g=>g.count>0).sort((a,b)=>b.values.length-a.values.length||b.count-a.count||a.values.join(",").localeCompare(b.values.join(","))),
    structure:structureOf(matches,numbers)};
}
export function filterMatches(model,{overlap="best",group=null,structure=null}={}){
  if(!model?.n)return [];
  if(structure&&["twins","sameSum","sameProfile","nearest"].includes(structure))return model.structure?.[structure]||[];
  if(group)return model.matches.filter(m=>group.every(n=>m.common.includes(n)));
  if(overlap==="all")return model.matches.filter(m=>m.count>0);
  if(overlap==="best")return model.best>0?model.matches.filter(m=>m.count===model.best):[];
  return model.matches.filter(m=>m.count===Number(overlap));
}

// Um subconjunto somente é redundante se um grupo maior o contém e possui
// exatamente as mesmas ocorrências. Quartetos que reaparecem em outros
// concursos não desaparecem, mesmo que em um deles haja um quinteto.
export function splitLargeGroups(model){
  const exact={values:model.numbers,rows:model.matches.filter(m=>m.count===model.numbers.length).map(m=>m.row),count:model.complete};
  const groups=model.largeGroups,primary=[],redundant=[];
  for(const g of groups){
    const covered=[...groups,exact].some(h=>h.values.length>g.values.length&&h.count===g.count&&g.values.every(n=>h.values.includes(n))&&g.rows.every(r=>h.rows.some(x=>x[0]===r[0])));
    (covered?redundant:primary).push(g);
  }
  return {primary,redundant};
}
