import test from "node:test";
import assert from "node:assert/strict";
import {buildCoincidences,scopeRows,maximalRuns,filterEntries} from "../src/coincidencias.mjs";
import {adjacentReference,hypergeometric} from "../src/conspiracao.mjs";
const rows=[
 [308,"2001-10-27",4,11,25,29,39,55],
 [309,"2001-10-31",4,11,25,39,50,55],
 [1140,"2009-12-31",1,2,3,4,5,6],
 [1245,"2010-12-31",1,2,3,4,5,7],
 [1246,"2011-01-03",1,2,3,4,5,7],
 [2052,"2018-06-23",50,51,56,57,58,59],
 [2053,"2018-06-27",51,52,56,57,58,59],
 [2955,"2026-01-01",4,11,25,39,50,55]
];
test("blocos máximos e pares dentro de um concurso",()=>{
 assert.deepEqual(maximalRuns([50,51,56,57,58,59]),[[50,51],[56,57,58,59]]);
 const m=buildCoincidences(rows,"regular"), pair=m.pairs.find(e=>e.key==="57-58"),run=m.sequences.find(e=>e.key==="56-57-58-59");
 assert.equal(m.pairs.length,59);assert.equal(pair.count,2);assert.equal(run.count,2);
 assert.equal(m.sequences.some(e=>e.key==="56-57-58"),false);
 assert.equal(m.adjacent[4].length,3);
 assert.equal(m.adjacent.reduce((n,g)=>n+g.length,0),m.selected.length);
 assert.equal(m.pairs.reduce((n,e)=>n+e.count,0),m.adjacent.reduce((n,g,k)=>n+k*g.length,0));
 assert.deepEqual(pair.matches[0].highlight,[57,58]);
});
test("grupos exatos de repetição e evidência de cada comparação",()=>{
 const m=buildCoincidences(rows,"regular");
 const match=m.repeatGroups.find(e=>e.key==="04-11-25-39-55");
 assert.equal(match.count,1);assert.equal(match.matches[0].previous[0],308);assert.equal(match.matches[0].row[0],309);
 assert.deepEqual(match.matches[0].highlight,[4,11,25,39,55]);
 assert.equal(m.repeatNumbers.length,60);
 assert.equal(m.repeatGroups.some(e=>e.key==="04-11"),false);
 assert.equal(m.repeat.reduce((n,g)=>n+g.length,0),m.comparisons);
 assert.equal(m.repeatNumbers.reduce((n,e)=>n+e.count,0),m.repeat.reduce((n,g,k)=>n+k*g.length,0));
 assert.equal(filterEntries(m.pairs,"57 58")[0].key,"57-58");
});
test("separa regular, Virada e geral; Virada usa ano da edição",()=>{
 const regular=buildCoincidences(rows,"regular"),virada=buildCoincidences(rows,"virada"),all=buildCoincidences(rows,"all");
 assert.equal(regular.selected.length,5);assert.equal(regular.comparisons,2);
 assert.equal(virada.selected.length,3);assert.equal(virada.comparisons,1);
 assert.equal(virada.repeat[5].length,1);assert.equal(virada.repeat[5][0].previous[0],1140);
 assert.equal(all.comparisons,3);assert.equal(all.repeat[6].length,1);
 assert.equal(scopeRows(rows,"virada").at(-1)[0],2955);
 assert.equal(buildCoincidences([],"regular").selected.length,0);
});
test("distribuições teóricas normalizadas e referências pequenas",()=>{
 assert.ok(Math.abs(Array.from({length:6},(_,i)=>adjacentReference(i)).reduce((a,b)=>a+b)-1)<1e-10);
 assert.ok(Math.abs(Array.from({length:7},(_,i)=>hypergeometric(6,i)).reduce((a,b)=>a+b)-1)<1e-10);
 assert.ok(hypergeometric(6,5)>0&&hypergeometric(6,5)<.00001);
});
test("interface mostra números, abre concursos e alterna recorte (DOM simulado)",async()=>{
 const {renderCoincidences}=await import("../src/coincidencias.mjs");
 const elements=new Map();
 function el(id){
  if(!elements.has(id))elements.set(id,{value:id==="coincidence-scope"?"regular":id==="coincidence-repeat-size"?"all":"",textContent:"",innerHTML:"",hidden:false,handlers:{},addEventListener(event,fn){this.handlers[event]=fn;},scrollIntoView(){},closest(){return {open:false};},querySelector(){return {scrollIntoView(){}};},querySelectorAll(){return [];}});
  return elements.get(id);
 }
 globalThis.document={getElementById:el};
 try{
  renderCoincidences(rows,{adjacent:adjacentReference,repeat:k=>hypergeometric(6,k)});
  assert.match(el("coincidence-scope-note").textContent,/5 concursos/);
  el("coincidence-gap").value="2";el("coincidence-gap").handlers.change();
  assert.match(el("coincidence-pairs-table").innerHTML,/Distância/);
  assert.match(el("coincidence-pairs-table").innerHTML,/57-59/);
  el("coincidence-pairs").handlers.click({target:{closest(){return {dataset:{entry:"57-59"}};}}});
  assert.match(el("coincidence-pairs-detail").innerHTML,/2\.053/);
  assert.match(el("coincidence-pairs-detail").innerHTML,/2\.052/);
  assert.match(el("coincidence-repeat-groups-table").innerHTML,/04-11-25-39-55/);
  el("coincidence-repeat-groups").handlers.click({target:{closest(){return {dataset:{entry:"04-11-25-39-55"}};}}});
  assert.match(el("coincidence-repeat-groups-detail").innerHTML,/Concurso 308/);
  assert.match(el("coincidence-repeat-groups-detail").innerHTML,/Concurso 309/);
  el("coincidence-scope").value="virada";el("coincidence-scope").handlers.change();
  assert.match(el("coincidence-scope-note").textContent,/3 concursos · 1 comparações/);
  assert.match(el("coincidence-repeat-groups-table").innerHTML,/01-02-03-04-05/);
  assert.match(el("coincidence-repeat-rule").textContent,/edições anuais/);
 }finally{delete globalThis.document;}
});
test("pares separados por uma, duas e três unidades, inclusive com dezenas intermediárias",async()=>{
 const {pairsWithGap,possibleNearPairs}=await import("../src/proximidade.mjs");
 const pairs=pairsWithGap([7,5,6,43,44,60]);
 assert.deepEqual(pairs.map(p=>[...p.nums,p.gap]),[[5,6,1],[5,7,2],[6,7,1],[43,44,1]]);
 const universe=possibleNearPairs();
 assert.deepEqual([1,2,3].map(g=>universe.filter(p=>p.gap===g).length),[59,58,57]);
 assert.equal(new Set(universe.map(p=>p.nums.join("-"))).size,174);
 const sample=[[1,"1996-03-11",5,6,7,12,15,60],[2,"1996-03-18",5,7,19,43,44,56]];
 const m=buildCoincidences(sample,"all");
 assert.equal(m.nearPairs.length,174);
 assert.equal(m.nearPairs.find(p=>p.key==="05-07").count,2);
 assert.equal(m.nearPairs.find(p=>p.key==="12-15").count,1);
 assert.deepEqual(m.nearPairs.find(p=>p.key==="05-07").matches.map(d=>d.highlight),[[5,7],[5,7]]);
 assert.deepEqual(m.gapDraws,[0,2,2,1]);
 assert.deepEqual(m.gapTotals,[0,3,2,1]);
 assert.equal(m.anyNear,2);
});
