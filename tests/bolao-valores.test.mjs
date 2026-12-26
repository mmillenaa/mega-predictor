import {test} from "node:test";
import assert from "node:assert/strict";
import {parseBRL,countCombos,buildBudgetScenarios,summarizePlan,setupBolao,MAX_BUDGET_CENTS} from "../src/bolao.mjs";
test("aceita meio milhão e formatos monetários sem alterar os centavos",()=>{
 for(const s of ["500.000","500.000,00","R$ 500.000,00","500000","500 mil","0,5 milhão","meio milhão","meio milhão de reais"])assert.equal(parseBRL(s),50_000_000,s);
 assert.equal(parseBRL("1 milhão"),100_000_000);
 assert.equal(parseBRL("1 bilhão"),MAX_BUDGET_CENTS);
 assert.equal(parseBRL("meio bilhão"),MAX_BUDGET_CENTS/2);
 assert.equal(parseBRL("1,25 mil"),125_000);
 assert.equal(parseBRL("1,234"),null);
});
test("contagem exata não perde inteiros acima do limite de precisão do JavaScript",()=>{
 assert.equal(countCombos(16,7),3n);
 assert.equal(countCombos(83333,20),61313037514492916n);
 assert.equal(countCombos(100001,20),null);
});
test("orçamentos pequenos e grandes produzem todas as faixas acessíveis e totais corretos",()=>{
 for(const b of [0,599,600,4200,10000,100000,1000000,10000000,50000000,100000000,MAX_BUDGET_CENTS]){
  const m=buildBudgetScenarios(b);
  assert.ok(m);
  if(b<600){assert.equal(m.rows.length,0);continue;}
  assert.equal(m.rows[0].q[6],Math.floor(b/600));
  assert.deepEqual(new Set(m.rows.map(r=>r.max)),new Set(m.sizes));
  for(const r of m.rows){
   assert.equal(r.total+r.remaining,b);assert.ok(r.remaining>=0&&r.remaining<600);
   const p=summarizePlan(r.q,600,3);
   assert.equal(r.total,p.total);assert.equal(r.forms,p.forms);assert.equal(r.bets,p.bets);
  }
  if(m.complete)assert.equal(BigInt(m.rows.length),m.total);
  else assert.ok(m.rows.length<=60);
 }
 assert.equal(buildBudgetScenarios(MAX_BUDGET_CENTS+1),null);
 const m=buildBudgetScenarios(50_000_000);
 assert.equal(m.sizes.length,15);assert.equal(m.rows[0].q[6],83333);
 assert.equal(m.rows[0].total,49_999_800);assert.equal(m.rows[0].remaining,200);
 assert.equal(m.rows[0].forms,27778);
 assert.ok(m.rows.some(r=>r.q[20]===2&&r.q[6]===5813));
});
test("interface pagina os grandes valores e filtra o tamanho; entrada inválida não fica vazia",()=>{
 const items=new Map(),el=id=>{
  if(!items.has(id))items.set(id,{value:"",dataset:{},innerHTML:"",textContent:"",disabled:false,handlers:{},setAttribute(){},addEventListener(e,f){this.handlers[e]=f},classList:{add(){},remove(){}}});
  return items.get(id);
 };
 globalThis.document={getElementById:el};
 try{
  setupBolao();
  el("bolao-budget").value="meio milhão";el("bolao-budget").handlers.input();
  const out=el("bolao-options");
  assert.match(out.innerHTML,/61\.313\.037\.514\.492\.916/);
  assert.match(out.innerHTML,/Jogos de 20/);
  assert.match(out.innerHTML,/Mostrando 1–20 de 54 opções/);
  assert.equal((out.innerHTML.match(/<tr(?: |>)\s*/g)||[]).length,21);
  assert.match(el("bolao-simple").innerHTML,/83\.333/);
  out.handlers.click({target:{closest:()=>({dataset:{comboPage:"1"}})}});
  assert.match(out.innerHTML,/Mostrando 21–40 de 54 opções/);
  out.handlers.change({target:{id:"combo-max-size",value:"20"}});
  assert.match(out.innerHTML,/value="20" selected/);
  el("bolao-budget").value="valor inválido";el("bolao-budget").handlers.input();
  assert.match(out.innerHTML,/Valor não reconhecido/);
  el("bolao-budget").value="2 bilhões";el("bolao-budget").handlers.input();
  assert.match(out.innerHTML,/limite desta calculadora/);
 }finally{delete globalThis.document;}
});
