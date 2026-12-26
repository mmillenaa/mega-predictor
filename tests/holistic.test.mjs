import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {calculateSky,skyDistance,eclipticChart,compareSkies,targetWeatherRequest,skySimilarity,lunarStage,lunarSector,circularDifference,pairAngles,lunarMatch,geometricAspect} from "../src/celestial-model.mjs";
import {selectedHistory,splitLargeGroups} from "../src/selected-numbers-model.mjs";
import {numericMagnetism,affinityRows} from "../src/magnetism.mjs";
const A=createRequire(import.meta.url)("../src/vendor/astronomy.browser.min.js");
const row=(id,d,a)=>[id,d,...a,0,0,0];
test("distância conjunta usa os nove astros, mapa zodiacal de nove posições",()=>{
  const t=calculateSky(A,"2027-01-01",11),a=calculateSky(A,"2026-12-03",11);
  const d=skyDistance(t,a);
  assert.equal(d.deltas.length,9);
  assert.ok(Math.abs(d.distance-21.65124)<.001);
  assert.ok(skyDistance(t,t).distance<.00001);
  assert.ok(Math.abs(skyDistance(a,t).distance-d.distance)<1e-8);
  const z=eclipticChart(A,"2027-01-01",11);
  assert.equal(z.length,9);assert.equal(z[0].sign,"Capricórnio");
  assert.ok(z.every(b=>b.lon>=0&&b.lon<360));
});
test("vizinhos celestes ordenados pela distância global, incidências e seleção",()=>{
  const target=calculateSky(A,"2027-01-01",11);
  const entries=[row(3093,"2026-12-01",[9,11,20,32,40,49]),row(3094,"2026-12-03",[1,9,17,22,28,53]),row(3095,"2026-12-06",[33,36,44,46,47,60])].map(row=>({row,sky:calculateSky(A,row[1],11)}));
  const r=compareSkies(entries,target,50,[9,28],{lunarMode:"all"});
  assert.deepEqual(r.nearest.map(x=>x.row[0]),[3094,3093,3095]);assert.equal(r.K,3);
  assert.equal(r.ranks[0].number,9);assert.equal(r.ranks[0].count,2);
  assert.deepEqual(r.overlap,[1,1,1]);
  assert.equal(r.ranks.reduce((s,x)=>s+x.count,0),18);
  assert.equal(r.ranks[0].other,null);
  const strict=compareSkies(entries,target,50,[9,28]);assert.equal(strict.baseN,3);assert.equal(strict.n,1);assert.equal(strict.K,1);assert.equal(strict.nearest[0].row[0],3094);
});
test("previsão para 2027-01-01 às 11h, ERA5 para história, limite futuro",()=>{
  const now=Date.parse("2026-12-26T12:00:00Z");
  const forecast=targetWeatherRequest("2027-01-01",11,now);
  assert.equal(forecast.kind,"forecast");assert.equal(forecast.key,"2027-01-01T14:00");
  assert.match(forecast.url,/api.open-meteo.com\/v1\/forecast/);
  assert.equal(targetWeatherRequest("2010-10-23",11,now).kind,"archive");
  assert.equal(targetWeatherRequest("2026-12-24",11,now).kind,"recent");
  assert.equal(targetWeatherRequest("2027-03-01",11,now).url,null);
});
test("quinteto em 447 oculta exatamente cinco quartetos redundantes, preserva outros concursos",()=>{
  const a=[row(447,"2003-03-22",[15,24,25,33,42,55]),row(2552,"2023-01-07",[5,24,25,33,40,50]),row(2867,"2025-05-24",[5,15,24,25,47,60])];
  const m=selectedHistory(a,[5,15,24,25,33,55]),g=splitLargeGroups(m);
  assert.equal(g.primary.length,3);assert.equal(g.redundant.length,5);
  const extra=row(3000,"2026-05-01",[15,24,25,33,45,60]);
  const h=splitLargeGroups(selectedHistory([...a,extra],[5,15,24,25,33,55]));
  assert.ok(h.primary.some(x=>x.values.join(",")==="15,24,25,33"&&x.count===2));
});
test("magnetismo condiciona a TODO o conjunto, limita seis dezenas e não força dados ausentes",()=>{
  const a=[row(1,"1996-03-11",[1,2,3,4,5,6]),row(2,"1996-03-18",[1,2,10,11,12,13]),row(3,"1996-03-25",[1,3,10,20,21,22]),row(4,"1996-04-01",[2,3,10,30,31,32])];
  const first=numericMagnetism(a,[1]);assert.equal(first.supporting.length,3);assert.equal(first.reference,5/59);
  assert.equal(first.candidates.find(c=>c.number===10).count,2);
  const second=numericMagnetism(a,[1,2]);assert.equal(second.supporting.length,2);assert.equal(second.reference,4/58);
  assert.equal(second.candidates.find(c=>c.number===10).count,1);
  const third=numericMagnetism(a,[1,2,3]);assert.equal(third.supporting.length,1);assert.equal(third.candidates.find(c=>c.number===10).count,0);
  assert.equal(numericMagnetism(a,[1,60]).candidates[0].rate,null);
  assert.equal(numericMagnetism(a,[1,2,3,4,5,6]).candidates.length,0);
  assert.throws(()=>numericMagnetism(a,[1,1]));
  assert.equal(affinityRows([row(1140,"2009-12-31",[1,2,3,4,5,6])],"regular").length,0);
});
test("Lua tem concursos recolhidos e magnetismo precede a dupla Lua/céu",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.match(html,/<details class="lab-method" id="moon-matches-detail"><summary>Concursos que pertencem a esta seleção<\/summary>/);
  assert.ok(html.indexOf('id="p-magnet"')<html.indexOf('id="p-lunar"')&&html.indexOf('id="p-lunar"')<html.indexOf('id="p-sky"'));
});

test("configuração completa pondera posições, 36 pares e ângulo lunar orientado",()=>{
  const t=calculateSky(A,"2027-01-01",11),h=calculateSky(A,"2026-12-03",11),d=skySimilarity(t,h);
  assert.equal(d.pairs.length,36);assert.equal(new Set(d.pairs.map(p=>p.a+p.b)).size,36);
  assert.equal(d.deltas.length,9);assert.ok(Math.abs(d.position-21.65124)<.001);
  assert.ok(Math.abs(d.alignment-22.83)<.02);assert.ok(Math.abs(d.moon-7.21)<.02);
  assert.ok(Math.abs(d.distance-20.29)<.02);
  assert.ok(skySimilarity(t,t).distance<.00001);
  assert.ok(Math.abs(d.distance-skySimilarity(h,t).distance)<1e-8);
  assert.equal(lunarStage(t.moonPhase).label,"Minguante final");
  assert.equal(lunarSector(t.moonPhase).label,"Quarto minguante");
  assert.ok(Math.abs(t.moonPhase-291.02755)<.001);
  assert.ok(Math.abs(t.illumination-.322411)<.001);
  assert.equal(circularDifference(359,1),2);
  assert.equal(circularDifference(290,70),140);
  assert.equal(lunarMatch({moonPhase:305},t,"near"),true);
  assert.equal(lunarMatch({moonPhase:309},t,"near"),false);
  assert.equal(lunarMatch({moonPhase:309},t,"stage"),true);
  assert.equal(lunarMatch({moonPhase:69},t,"all"),true);
  assert.equal(lunarMatch({moonPhase:69},t,"stage"),false);
  assert.equal(pairAngles(t).find(p=>p.a==="Sun"&&p.b==="Mercury").angle<2,true);
  assert.equal(geometricAspect(1.75).label,"Conjunção");assert.equal(geometricAspect(22),null);
});
