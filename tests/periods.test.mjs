import {test} from "node:test";
import assert from "node:assert/strict";
import {filterHistoricalPeriod,yearsInArchive,compareEras,TRANSITION_CONTEST,HISTORICAL_ERAS,eraRange,periodLabel,timelineMarkup} from "../src/periods.mjs";
const row=(i,date,nums=[1,2,19,29,39,49])=>[i,date,...nums,0,1,2];
const rows=[
 row(1,"1996-03-11"),row(189,"1999-10-16"),row(190,"1999-10-24"),
 row(282,"2001-07-28"),row(283,"2001-08-01"),
 row(1137,"2009-12-23",[1,9,19,29,39,49]),row(1139,"2009-12-26",[1,2,20,30,40,50]),
 row(1140,"2009-12-31",[1,2,3,30,40,50]),row(1141,"2010-01-02",[3,4,15,25,35,45]),
 row(1142,"2010-01-06",[8,18,28,38,48,58]),row(1144,"2010-01-10",[8,9,10,11,12,13]),
 row(2150,"2019-05-11"),row(2151,"2019-05-15"),
 row(2435,"2021-12-07"),row(2436,"2021-12-09"),
 row(2622,"2023-08-19"),row(2623,"2023-08-22"),row(3099,"2026-12-15")
];
const ids=r=>r.map(a=>a[0]);
test("sete fases formam partição cronológica completa sem duplicação",()=>{
 assert.equal(HISTORICAL_ERAS.length,7);
 const partition=HISTORICAL_ERAS.flatMap(e=>filterHistoricalPeriod(rows,{era:e.id}));
 assert.deepEqual(partition,rows);
 assert.equal(new Set(ids(partition)).size,rows.length);
 for(let i=1;i<HISTORICAL_ERAS.length;i++){
   const previous=eraRange(HISTORICAL_ERAS[i-1].id);
   assert.equal(Date.parse(HISTORICAL_ERAS[i].start)-Date.parse(previous.end),86400000);
 }
});
test("os marcos de 2001 e 2009 são precisos, inclusive no mesmo ano civil",()=>{
 assert.equal(TRANSITION_CONTEST,1140);
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"dois-globos",start:"2001",end:"2001"})),[282]);
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"dois-semanais",start:"2009",end:"2009"})),[1137,1139]);
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"globo-unico",start:"2009",end:"2009"})),[1140]);
});
test("limites exatos de publicação e de local",()=>{
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"metrologia"})),[2151,2435]);
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"espaco-da-sorte"})),[2436,2622]);
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"tres-semanais"})),[2623,3099]);
});
test("desde o marco até o último concurso, com interseção por anos",()=>{
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"espaco-da-sorte",mode:"from"})),[2436,2622,2623,3099]);
 assert.deepEqual(ids(filterHistoricalPeriod(rows,{era:"espaco-da-sorte",mode:"from",start:"2023",end:"2023"})),[2622,2623]);
 assert.deepEqual(filterHistoricalPeriod(rows,{era:"espaco-da-sorte",start:"2009"}),filterHistoricalPeriod(rows,{era:"espaco-da-sorte"}));
 assert.deepEqual(filterHistoricalPeriod(rows,{era:"espaco-da-sorte",end:"2009"}),[]);
 assert.deepEqual(filterHistoricalPeriod(rows),rows);
 assert.deepEqual(filterHistoricalPeriod(rows,{start:"2010",end:"2009"}),[]);
 assert.match(periodLabel({era:"espaco-da-sorte",mode:"from"}),/Desde 09\/12\/2021/);
});
test("comparações não atravessam fases nem lacunas e respeitam recorte",()=>{
 const data=filterHistoricalPeriod(rows,{era:"globo-unico"});
 const model=compareEras(data);
 const phase=model.find(e=>e.era==="globo-unico");
 assert.deepEqual([phase.count,phase.adjacent,phase.comparisons,phase.repeated],[5,4,2,1]);
 assert.equal(model.filter(r=>r.count).length,1);
 assert.equal(compareEras(rows).find(e=>e.era==="dois-semanais").comparisons,0);
});
test("todos os controles da linha do tempo apontam para fases reais e possuem fontes",()=>{
 const html=timelineMarkup();
 assert.deepEqual([...html.matchAll(/data-era-apply="([^"]+)"/g)].map(x=>x[1]),HISTORICAL_ERAS.map(e=>e.id));
 assert.ok(HISTORICAL_ERAS.every(e=>e.sources.length&&e.kind));
 assert.equal(periodLabel({era:"all"}),"Toda a série");
});
test("base vazia é segura",()=>{
 assert.deepEqual(yearsInArchive([]),[]);
 assert.deepEqual(filterHistoricalPeriod([]),[]);
 assert.ok(compareEras([]).every(r=>r.count===0&&r.first===null&&r.last===null&&r.comparisons===0));
});
test("a série de um único ano exibe os 60 pontos e permite consulta",async()=>{
 const {yearMatrix,buildHistorySvg,historyGeometry,nearestSeries}=await import("../src/history.mjs");
 const selected=yearMatrix(filterHistoricalPeriod(rows,{start:"2009",end:"2009",era:"globo-unico"}));
 assert.equal(selected.length,1);
 const svg=buildHistorySvg(selected);
 assert.equal((svg.match(/history-single-point/g)||[]).length,60);
 const g=historyGeometry(selected);
 assert.deepEqual(nearestSeries(selected,g,g.x(0),g.y(g.value(1,0)),1),{number:1,index:0});
});
