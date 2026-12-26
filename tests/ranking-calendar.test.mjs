import test from "node:test";
import assert from "node:assert/strict";
import {filterRankingCalendar,rankingCalendarLabel,initRankingCalendar} from "../src/ranking-calendar.mjs";
import {frequencyRanking,selectScope} from "../src/rankings.mjs";
const rows=[
 [1,"1996-03-11",1,2,3,4,5,6],
 [2,"2000-02-29",2,3,4,5,6,7],
 [3,"2001-03-15",1,2,3,4,5,6],
 [4,"2001-03-16",10,11,12,13,14,15],
 [1140,"2009-12-31",1,11,21,31,41,51],
 [6,"2010-01-02",1,12,23,34,45,56],
 [2955,"2026-01-01",1,12,13,14,15,16],
 [3000,"2026-12-30",1,11,21,31,41,51]
];
const dates=rows=>rows.map(r=>r[1]);
const range=(startDay,startMonth,endDay,endMonth)=>({mode:"range",startDay,startMonth,endDay,endMonth});
test("mês selecionado em todos os anos e ranking integral da amostra",()=>{
 const march=filterRankingCalendar(rows,{mode:"month",month:"03"});
 assert.deepEqual(dates(march),["1996-03-11","2001-03-15","2001-03-16"]);
 const ranked=frequencyRanking(march);
 assert.equal(ranked.length,60);
 assert.equal(ranked[0].count,2);
 assert.equal(ranked[0].rate,2/3);
 assert.equal(ranked.reduce((s,e)=>s+e.count,0),18);
 assert.equal(filterRankingCalendar(rows,{mode:"month",month:"13"}).length,0);
 assert.equal(filterRankingCalendar(rows,{mode:"all",month:"13"}),rows);
 assert.equal(rankingCalendarLabel({mode:"month",month:3}),"Março");
});
test("intervalo recorrente inclui limites, cruza o ano, aceita dia exato e rejeita datas inválidas",()=>{
 assert.deepEqual(dates(filterRankingCalendar(rows,range("01","03","15","03"))),["1996-03-11","2001-03-15"]);
 const turn=range("31","12","01","01");
 assert.deepEqual(dates(filterRankingCalendar(rows,turn)),["2009-12-31","2026-01-01"]);
 assert.equal(rankingCalendarLabel(turn),"31/12 a 01/01 (atravessa o fim do ano)");
 assert.deepEqual(dates(filterRankingCalendar(rows,range(29,2,29,2))),["2000-02-29"]);
 assert.deepEqual(dates(filterRankingCalendar(rows,range(1,1,31,12))),dates(rows));
 assert.equal(filterRankingCalendar(rows,range(31,4,15,5)).length,0);
 assert.equal(filterRankingCalendar(rows,range(1,3,15,13)).length,0);
 assert.equal(filterRankingCalendar(rows,range(1,7,31,7)).length,0);
});
test("filtro intersecta apenas os concursos disponíveis no recorte e no tipo selecionado",()=>{
 const turn=range(31,12,1,1);
 assert.deepEqual(dates(filterRankingCalendar(rows.filter(r=>r[1].slice(0,4)==="2026"),turn)),["2026-01-01"]);
 assert.deepEqual(dates(filterRankingCalendar(selectScope(rows,"virada"),turn)),["2009-12-31","2026-01-01"]);
});
test("controles mudam recorte imediatamente, impedem dias inválidos e isolam modos ocultos",()=>{
 const nodes=new Map();
 let changes=0;
 const get=id=>{
  if(!nodes.has(id))nodes.set(id,{value:"",innerHTML:"",hidden:false,handlers:{},setAttribute(n,v){this[n]=v;},addEventListener(n,f){this.handlers[n]=f;}});
  return nodes.get(id);
 };
 const calendar=initRankingCalendar(get,()=>changes++);
 assert.equal(calendar.selection().mode,"all");
 assert.equal(changes,0);
 assert.equal(get("rank-fields-month").hidden,true);
 get("rank-mode-month").handlers.click();
 get("rank-calendar-month").value="03";get("rank-calendar-month").handlers.change();
 assert.equal(changes,2);
 assert.equal(calendar.selection().month,"03");
 assert.equal(get("rank-fields-range").hidden,true);
 get("rank-preset-virada").handlers.click();
 assert.equal(calendar.selection().mode,"range");
 assert.equal(calendar.selection().startMonth,"12");
 assert.equal(calendar.selection().startDay,"31");
 assert.equal(calendar.selection().endMonth,"01");
 assert.equal(calendar.selection().endDay,"01");
 assert.equal(get("rank-fields-range").hidden,false);
 get("rank-start-month").value="02";get("rank-start-month").handlers.change();
 assert.equal(calendar.selection().startDay,"29");
 assert.doesNotMatch(get("rank-start-day").innerHTML,/value="30"/);
 get("rank-mode-all").handlers.click();
 assert.equal(calendar.selection().mode,"all");
 assert.equal(get("rank-fields-range").hidden,true);
 assert.deepEqual(filterRankingCalendar(rows,calendar.selection()),rows);
});
