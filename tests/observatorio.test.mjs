import test from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {yearMatrix,historyGeometry,buildHistorySvg,nearestSeries} from "../src/history.mjs";
import {adjacentReference,hypergeometric,lunarPhase,combinations,renderConspiracy} from "../src/conspiracao.mjs";
import {buildCoincidences} from "../src/coincidencias.mjs";
import {randomNumbers} from "../src/mascote.mjs";
const rows=[
  [1,"1996-03-11",1,2,3,10,40,60,0,1,2],
  [2,"1996-03-18",2,12,20,30,41,59,1,4,5],
  [3,"1997-01-03",1,3,5,7,11,13,0,2,3]
];
const sum=a=>a.reduce((x,y)=>x+y,0);
test("60 linhas e anos em ordem, com exatamente seis aparições por concurso",()=>{
 const d=yearMatrix(rows);
 assert.deepEqual(d.map(x=>x.year),[1996,1997]);
 assert.equal(d[0].counts[2],2);
 assert.equal(sum(d[0].counts),12);
 assert.equal(sum(d[1].counts),6);
 for(const mode of ["count","rate"]){
  const svg=buildHistorySvg(d,mode);
  assert.equal((svg.match(/data-series="/g)||[]).length,60);
  assert.ok(svg.includes("1996")&&svg.includes("1997")&&!svg.includes("NaN"));
  const g=historyGeometry(d,mode);
  const hit=nearestSeries(d,g,g.x(0),g.y(g.value(2,0)),2);
  assert.deepEqual(hit,{number:2,index:0});
  assert.deepEqual(nearestSeries(d,g,g.x(0),g.y(g.value(2,0))),{number:2,index:0});
 }
 assert.equal(buildHistorySvg([]),"");
});
test("distribuições observadas totalizam a amostra correta",()=>{
 const p=buildCoincidences(rows,"all");
 assert.equal(p.adjacent.reduce((n,g)=>n+g.length,0),rows.length);
 assert.equal(p.adjacent[2].length,1);
 assert.equal(p.repeat[1].length,1);
 assert.equal(p.repeat.reduce((n,g)=>n+g.length,0),2);
 assert.equal(sum(p.ranges),18);
 assert.equal(p.nearPairs.length,174);
 assert.equal(p.nearPairs.find(e=>e.key==="01-03").count,2);
});
test("referências combinatórias são distribuições completas",()=>{
 assert.equal(combinations(60,6),50063860);
 assert.ok(Math.abs(sum(Array.from({length:6},(_,i)=>adjacentReference(i)))-1)<1e-12);
 for(const group of [6,17,30]) assert.ok(Math.abs(sum(Array.from({length:7},(_,i)=>hypergeometric(group,i)))-1)<1e-12);
});
test("aproximação lunar coincide com as quatro fases principais de jan/2000 da efeméride NASA",()=>{
 assert.equal(lunarPhase("2000-01-06"),0);
 assert.equal(lunarPhase("2000-01-14"),2);
 assert.equal(lunarPhase("2000-01-21"),4);
 assert.equal(lunarPhase("2000-01-28"),6);
 assert.equal(lunarPhase("nope"),null);
});
test("números recreativos: seis distintos, ordenados e dentro de 01–60",()=>{
 for(let j=0;j<1000;j++){
   const numbers=randomNumbers(webcrypto);
   assert.equal(numbers.length,6);assert.equal(new Set(numbers).size,6);
   assert.ok(numbers.every(n=>n>=1&&n<=60));
   assert.deepEqual(numbers,numbers.slice().sort((a,b)=>a-b));
 }
});

test("laboratório: resultados lunares, filtro anual e paginação renderizam sem erros",()=>{
 const elements=new Map();
 const node=id=>{
  if(!elements.has(id))elements.set(id,{innerHTML:"",textContent:"",value:id==="moon-phase"?"0":"",disabled:false,addEventListener(){},querySelectorAll(){return []}});
  return elements.get(id);
 };
 globalThis.document={getElementById:node};
 try{
   renderConspiracy(rows);
   assert.equal((node("moon-cycle").innerHTML.match(/data-phase=/g)||[]).length,8);
   assert.equal((node("moon-numbers").innerHTML.match(/class="moon-frequency"/g)||[]).length,60);
   assert.ok(node("coincidence-adj-dist").innerHTML.includes("Observado"));
   node("moon-year").value="1997";
   node("moon-year").onchange();
   assert.ok(node("moon-count").textContent.includes("concursos"));
 }finally{delete globalThis.document;}
});
