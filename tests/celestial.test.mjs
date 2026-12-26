import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
import {PAULISTA,SITE,calculateSky,referenceInstant,selectSkyRows,separation,weatherCutoff,weatherRanges,weatherUrl,utcHourKey,parseDailyWeather,parseHourlyWeather,WEATHER_FIELDS,HOURLY_FIELDS,analyzeCondition} from "../src/celestial-model.mjs";
const A=createRequire(import.meta.url)("../src/vendor/astronomy.browser.min.js");
const row=(id,d,a=[1,2,3,4,5,6])=>[id,d,...a,0,0,0];
test("céu usa recorte desde 1140 ou Paulista, respeita Virada e filtro global",()=>{
  const a=[row(1139,"2009-12-23"),row(1140,"2009-12-31"),row(2435,"2021-12-07"),row(2436,PAULISTA),row(2440,"2021-12-31")];
  assert.deepEqual(selectSkyRows(a).map(r=>r[0]),[1140,2435,2436,2440]);
  assert.deepEqual(selectSkyRows(a,"all","paulista").map(r=>r[0]),[2436,2440]);
  assert.deepEqual(selectSkyRows(a,"virada").map(r=>r[0]),[1140,2440]);
  assert.deepEqual(selectSkyRows(a.slice(2),"regular").map(r=>r[0]),[2435,2436]);
  assert.deepEqual(selectSkyRows(a.slice(0,1)),[]);
});
test("hora fixa UTC-03 cruza meia-noite UTC, posições e separações geométricas coerentes",()=>{
  assert.equal(referenceInstant("2010-10-23",20).toISOString(),"2010-10-23T23:00:00.000Z");
  assert.equal(utcHourKey("2010-10-23",22),"2010-10-24T01:00");
  assert.throws(()=>referenceInstant("2010-10-23",24));
  const sky=calculateSky(A,"2026-12-15",20);
  assert.equal(sky.bodies.length,17);
  assert.equal(sky.bodies.filter(b=>b.star).length,8);
  for(const b of sky.bodies){assert.ok(b.alt>=-90&&b.alt<=90);assert.ok(b.az>=0&&b.az<360);}
  assert.ok(sky.illumination>=0&&sky.illumination<=1);
  assert.ok(Math.abs(sky.sunAltitude-(-14.86827))<.01);
  assert.equal(sky.planetCount,3);
  assert.ok(Math.abs(separation({alt:0,az:0},{alt:0,az:90})-90)<1e-9);
  assert.ok(Math.abs(separation({alt:30,az:15},{alt:30,az:15}))<.00001);
  assert.notEqual(calculateSky(A,"2026-12-15",12).sunAltitude,sky.sunAltitude);
});
test("clima usa coordenadas públicas, modelo ERA5 e blocos temporais sem solicitar datas recentes",()=>{
  const now=Date.parse("2026-12-26T15:00:00Z");
  assert.equal(weatherCutoff(now),"2026-12-20");
  const a=[row(1140,"2009-12-31"),row(1200,"2010-10-23"),row(2460,"2022-01-01"),row(3100,"2026-12-23")];
  assert.deepEqual(weatherRanges(a,now),[{start:"2009-12-31",end:"2010-10-23"},{start:"2022-01-01",end:"2022-01-01"}]);
  const u=new URL(weatherUrl("2010-10-23","2010-10-27"));
  assert.equal(u.searchParams.get("models"),"era5");assert.equal(Number(u.searchParams.get("latitude")),SITE.lat);
  assert.equal(u.searchParams.get("daily"),WEATHER_FIELDS.join(","));
  assert.equal(new URL(weatherUrl("2010-10-23","2010-10-23","hourly")).searchParams.get("timezone"),"GMT");
});
test("validação de dados meteorológicos não transforma ausentes em zero",()=>{
  const daily={time:["2020-01-01","2020-01-02"],...Object.fromEntries(WEATHER_FIELDS.map(k=>[k,[0,null]]))};
  const m=parseDailyWeather({daily});
  assert.equal(m.get("2020-01-01").precipitation_sum,0);
  assert.equal(m.get("2020-01-02").precipitation_sum,null);
  assert.throws(()=>parseDailyWeather({daily:{time:["2020-01-01"]}}));
  const h={time:["2020-01-01T23:00"],...Object.fromEntries(HOURLY_FIELDS.map(k=>[k,[10]]))};
  assert.equal(parseHourlyWeather({hourly:h}).get("2020-01-01T23:00").cloud_cover,10);
});
test("frequências: denominador da condição, comparação com demais e dados ausentes",()=>{
  const a=[
    {row:row(1,"2010-01-01"),sky:null},
    {row:row(2,"2010-01-02",[2,7,8,9,10,11]),sky:null},
    {row:row(3,"2010-01-03"),sky:null},
    {row:row(4,"2010-01-04"),sky:null}
  ];
  const m=new Map([["2010-01-01",{precipitation_sum:1}],["2010-01-02",{precipitation_sum:0}],["2010-01-03",{precipitation_sum:null}]]);
  const r=analyzeCondition(a,m,"rain");
  assert.equal(r.eligible,2);assert.equal(r.N,1);assert.equal(r.excluded,2);
  assert.equal(r.ranks.length,60);
  assert.equal(r.ranks.find(n=>n.number===1).rate,1);
  assert.equal(r.ranks.find(n=>n.number===1).other,0);
  assert.equal(r.ranks.find(n=>n.number===2).other,1);
  assert.equal(analyzeCondition(a,m,"above-Moon").eligible,0);
  a[0].sky=calculateSky(A,"2010-01-01");assert.equal(analyzeCondition(a,m,"above-Moon").eligible,1);
});
test("Lua e céu ficam depois da calculadora e da consulta pessoal",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.match(html,/<h3>Resultados por fase da Lua<\/h3>/);
  const offsets=["p-calculator","p-personal","p-lunar","p-sky"].map(id=>html.indexOf('id="'+id+'"'));
  assert.ok(offsets.every((i,j)=>i>=0&&(j===0||i>offsets[j-1])));
  assert.ok(html.indexOf('id="p-sky"')<html.indexOf('<footer'));
});

import {renderCelestial} from "../src/celestial-lab.mjs";
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function eventually(fn){
  for(let i=0;i<150;i++){if(fn())return;await wait(10);}
  assert.fail("Interface não concluiu a operação");
}
function fakePanel(){
  const nodes=new Map();
  const defaults={"sky-date":"2027-01-01","sky-hour":"11","sky-period":"2009","sky-size":"50","sky-lunar-mode":"near","sky-personal":""};
  const root={innerHTML:"",querySelector(sel){
    if(!nodes.has(sel)){
      let html="";
      const n={value:defaults[sel.slice(1)]||"",textContent:"",disabled:false,open:false,scrollIntoView(){}};
      Object.defineProperty(n,"innerHTML",{get:()=>html,set(v){html=v;if(sel==="#sky-contest")this.value=v.match(/value="([^"]+)"/)?.[1]||"";}});
      nodes.set(sel,n);
    }return nodes.get(sel);
  }};
  const click=(selector,dataset={})=>root.onclick({target:{closest(s){return s===selector?{dataset}:null;}}});
  return {root,nodes,click,get:id=>root.querySelector("#"+id)};
}
test("interface: data única calcula céu e clima, compara seleção pessoal e exclui a própria data",async()=>{
  const oldA=globalThis.Astronomy,oldFetch=globalThis.fetch;
  globalThis.Astronomy=A;
  let calls=0;
  globalThis.fetch=async url=>{
    calls++;const u=new URL(url),fields=u.searchParams.get("hourly").split(","),start=u.searchParams.get("start_date");
    return {ok:true,json:async()=>({hourly:{time:[start+"T14:00"],...Object.fromEntries(fields.map(k=>[k,[10]]))}})};
  };
  try{
    const p=fakePanel(),rows=[row(1225,"2010-10-23"),row(1226,"2010-10-27")];
    renderCelestial(p.root,rows,"all");
    await eventually(()=>p.get("sky-status").textContent.includes("configurações comparadas conjuntamente"));
    assert.match(p.get("sky-context").textContent,/2 concursos/);
    assert.match(p.get("sky-target").innerHTML,/Roda eclíptica/);
    assert.match(p.get("sky-target").innerHTML,/Minguante final/);
    assert.match(p.get("sky-target").innerHTML,/Quarto minguante/);
    assert.match(p.get("sky-analysis").innerHTML,/Nenhum dos 2 concursos anteriores atende ao filtro lunar/);
    p.get("sky-lunar-mode").value="all";p.root.onchange({target:{id:"sky-lunar-mode"}});
    assert.match(p.get("sky-analysis").innerHTML,/Amostra de céus próximos/);
    p.click("[data-sky-compare]",{skyCompare:"1225"});
    assert.match(p.get("sky-comparison").innerHTML,/36 ângulos entre pares/);
    await eventually(()=>p.get("sky-climate").innerHTML.includes("Umidade"));
    assert.ok(calls>=1);
    p.get("sky-personal").value="01 02 03";p.root.oninput({target:{id:"sky-personal"}});
    assert.match(p.get("sky-analysis").innerHTML,/Suas dezenas nos 2 céus semelhantes/);
    p.get("sky-date").value="2010-10-27";p.root.onchange({target:{id:"sky-date"}});
    await eventually(()=>p.get("sky-status").textContent.includes("1 configurações"));
    assert.match(p.get("sky-context").textContent,/1 concursos/);
    assert.doesNotMatch(p.get("sky-analysis").innerHTML,/27\/10\/2010/);
    p.get("sky-period").value="paulista";p.root.onchange({target:{id:"sky-period"}});
    await eventually(()=>p.get("sky-analysis").innerHTML.includes("Não há concursos anteriores"));
  }finally{globalThis.Astronomy=oldA;globalThis.fetch=oldFetch;}
});
