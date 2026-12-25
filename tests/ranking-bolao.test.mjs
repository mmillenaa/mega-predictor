import test from "node:test";
import assert from "node:assert/strict";
import {frequencyRanking,selectScope,rankingMarkup} from "../src/rankings.mjs";
import {parseBRL,extractOfficialPrice,budgetOptions,summarizePlan,setupBolao} from "../src/bolao.mjs";
const rows=[
 [1139,"2009-12-29",1,2,3,4,5,6,0,1,2],
 [1140,"2009-12-31",1,11,21,31,41,51,1,2,3],
 [2955,"2026-01-01",1,12,23,34,45,56,2,3,4]
];
test("ranking completo em ordem decrescente; empates compartilham posição",()=>{
 const list=frequencyRanking(rows);
 assert.equal(list.length,60);
 assert.equal(list[0].number,1);
 assert.equal(list[0].count,3);
 for(let i=1;i<60;i++){
  assert.ok(list[i].count<=list[i-1].count);
  if(list[i].count===list[i-1].count)assert.equal(list[i].rank,list[i-1].rank);
 }
 assert.equal(list.reduce((s,d)=>s+d.count,0),rows.length*6);
 const selected=selectScope(rows,"virada");
 assert.equal(selected.length,2);
 const virada=frequencyRanking(selected);
 assert.equal(virada[0].count,2);
 assert.equal(virada.length,60);
 assert.equal((rankingMarkup(selected).match(/rank-number/g)||[]).length,60);
 assert.equal(frequencyRanking([]).length,60);
});
test("entrada monetária em centavos; formatos PT-BR, inválidos e excesso de casas",()=>{
 for(const [raw,expected] of [["R$ 1.234,56",123456],["500",50000],["500,5",50050],["1.000",100000],["42.50",4250],["0",0],["",null],["-20",null],["1,234",null],["abc",null]])assert.equal(parseBRL(raw),expected);
});
test("preço oficial só é extraído de texto que identifica a aposta de seis números",()=>{
 assert.equal(extractOfficialPrice("A aposta mínima, de 6 números, custa R$ 6,00."),600);
 assert.equal(extractOfficialPrice("A aposta mínima, de 6 números, custa R$ 6,50."),650);
 assert.equal(extractOfficialPrice("Prêmio R$ 6,00"),null);
});
test("15 alternativas, preços combinatórios oficiais, total e sobra coerentes",()=>{
 const prices=[600,4200,16800,50400,126000,277200,554400,1029600,1801800,3003000,4804800,7425600,11138400,16279200,23256000];
 const scenarios=budgetOptions(100000,600,2);
 assert.equal(scenarios.length,15);
 assert.deepEqual(scenarios.map(d=>d.unit),prices);
 assert.equal(scenarios[0].quantity,166);
 assert.equal(scenarios[0].forms,83);
 assert.equal(scenarios[0].remaining,400);
 for(const d of scenarios){
  assert.ok(d.spent<=100000);assert.equal(d.spent+d.remaining,100000);
  assert.ok(d.remaining<d.unit);assert.equal(d.forms,Math.ceil(d.quantity/2));
 }
 assert.equal(budgetOptions(599,600,2)[0].quantity,0);
 assert.equal(budgetOptions(0,0,2).length,0);
 assert.equal(budgetOptions(-1,600,2).length,0);
});
test("composição manual: soma dos valores, equivalentes e volantes por tamanho",()=>{
 const plan=summarizePlan({6:3,7:2,8:1},600,2);
 assert.equal(plan.bets,6);
 assert.equal(plan.equivalents,45);
 assert.equal(plan.total,27000);
 assert.equal(plan.forms,4);
 assert.equal(summarizePlan({6:-1},600,2),null);
 assert.equal(summarizePlan({},600,2).total,0);
});

test("interface do organizer reage ao orçamento, adiciona valor manual e rejeita excesso",()=>{
 const items=new Map();
 const el=id=>{
  if(!items.has(id)){
   const classes=new Set();
   items.set(id,{dataset:{},value:id==="bolao-price"?"6,00":id==="bolao-fields"?"2":id==="plan-size"?"6":"",textContent:"",innerHTML:"",disabled:false,
    handlers:{},setAttribute(){},addEventListener(ev,fn){this.handlers[ev]=fn;},
    classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c)}});
  }
  return items.get(id);
 };
 globalThis.document={getElementById:el};
 try{
   setupBolao();
   assert.ok(el("plan-add").disabled);
   el("bolao-budget").value="100,00";
   el("bolao-budget").handlers.input();
   assert.ok(!el("plan-add").disabled);
   assert.equal((el("bolao-options").innerHTML.match(/scope="row"/g)||[]).length,15);
   el("plan-size").value="7";el("plan-quantity").value="2";el("plan-add").handlers.click();
   assert.match(el("plan-table").innerHTML,/84,00/);
   el("plan-size").value="7";el("plan-quantity").value="1";el("plan-add").handlers.click();
   assert.match(el("plan-message").textContent,/excede/);
   assert.match(el("plan-table").innerHTML,/84,00/);
   el("plan-clear").handlers.click();
   assert.match(el("plan-table").innerHTML,/Nenhuma quantidade/);
 }finally{delete globalThis.document;}
});
