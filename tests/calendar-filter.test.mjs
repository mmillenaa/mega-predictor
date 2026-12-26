import test from "node:test";
import assert from "node:assert/strict";
import {matchesCalendarDate,calendarDays,initCalendarFilter,initTemporalFilter} from "../src/calendar-filter.mjs";
const row=d=>[1,d,1,2,3,4,5,6,0,0,0];
test("dia e mês independentes do ano e combináveis com filtros existentes",()=>{
  const r=[row("1996-03-11"),row("2002-03-11"),row("2026-01-01"),row("2025-12-31"),row("2024-02-29")];
  assert.equal(r.filter(x=>matchesCalendarDate(x,{day:"11",month:"03"})).length,2);
  assert.equal(r.filter(x=>matchesCalendarDate(x,{day:"11"})).length,2);
  assert.equal(r.filter(x=>matchesCalendarDate(x,{month:"12"})).length,1);
  assert.equal(r.filter(x=>matchesCalendarDate(x,{day:"01",month:"01"})).length,1);
  assert.equal(r.filter(x=>matchesCalendarDate(x,{day:"29",month:"02"})).length,1);
  assert.equal(r.filter(x=>matchesCalendarDate(x)).length,5);
  assert.equal(calendarDays("02").length,29);
  assert.equal(calendarDays("04").length,30);
  assert.equal(calendarDays("").length,31);
});
test("controle recalcula dias do mês, permite 29/02 e limpa ambos",()=>{
  const el=()=>({value:"",innerHTML:"",handlers:{},addEventListener(k,f){this.handlers[k]=f;}});
  const day=el(),month=el();let changes=0;
  const c=initCalendarFilter(day,month,()=>changes++);
  day.value="31";month.value="02";month.handlers.change();
  assert.equal(day.value,"");assert.match(day.innerHTML,/29/);assert.doesNotMatch(day.innerHTML,/value="30"/);
  day.value="29";day.handlers.change();assert.deepEqual(c.selection(),{day:"29",month:"02"});assert.equal(changes,2);
  c.reset();assert.deepEqual(c.selection(),{day:"",month:""});
});

test("modos de calendário isolam dia e mês, data exata, ano e intervalo inclusivo",()=>{
  const rows=["1996-03-11","2002-03-11","2024-02-29","2025-12-31","2026-01-01"].map(row);
  const hits=selection=>rows.filter(r=>matchesCalendarDate(r,selection)).map(r=>r[1]);
  assert.deepEqual(hits({mode:"day-month",day:"11",month:"03",year:"2024"}),["1996-03-11","2002-03-11"]);
  assert.deepEqual(hits({mode:"date",date:"2002-03-11",day:"99"}),["2002-03-11"]);
  assert.deepEqual(hits({mode:"year",year:"2024",month:"12"}),["2024-02-29"]);
  assert.deepEqual(hits({mode:"range",from:"2025-12-31",to:"2026-01-01"}),["2025-12-31","2026-01-01"]);
  assert.deepEqual(hits({mode:"all",day:"30",month:"02",year:"1997"}),rows.map(r=>r[1]));
});
test("alternância mostra somente o campo ativo, sincroniza ano e limpa escolhas",()=>{
  const els=new Map(),get=id=>{
    if(!els.has(id))els.set(id,{value:"",hidden:false,innerHTML:"",attrs:{},handlers:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,f){this.handlers[k]=f;}});
    return els.get(id);
  };
  let c=0;
  const filter=initTemporalFilter("result",get,()=>c++);
  assert.equal(filter.selection().mode,"all");
  assert.equal(get("result-fields-date").hidden,true);
  get("result-mode-day-month").handlers.click();get("result-day").value="05";get("result-day").handlers.change();
  assert.equal(filter.selection().day,"05");assert.equal(get("result-fields-day-month").hidden,false);
  get("result-mode-date").handlers.click();get("result-date").value="2026-03-05";get("result-date").handlers.change();
  assert.equal(filter.selection().mode,"date");assert.equal(get("result-fields-day-month").hidden,true);assert.equal(get("result-mode-date").attrs["aria-pressed"],"true");
  filter.syncYears(["2026","2025"]);get("result-mode-year").handlers.click();get("year").value="2025";get("year").handlers.change();
  assert.equal(filter.selection().year,"2025");
  get("result-mode-range").handlers.click();get("result-from").value="2026-01-01";get("result-to").value="2025-12-01";get("result-from").handlers.change();
  assert.equal(filter.selection().to,"2026-01-01");
  filter.reset();assert.equal(filter.selection().mode,"all");assert.equal(filter.selection().day,"");assert.equal(filter.selection().date,"");assert.equal(filter.selection().year,"all");assert.ok(c>=8);
});
