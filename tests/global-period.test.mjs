import test from "node:test";
import assert from "node:assert/strict";

// DOM simulado: testa a orquestração real do app, sem rede ou navegador externo.
test("clique na linha do tempo altera resultados, Virada, ranking, coincidências e Lua",async()=>{
 const values={"period-era":"all","period-mode":"only",year:"all",kind:"all","page-size":"20","history-scope":"all","history-mode":"count","coincidence-scope":"all","math-scope":"all","coincidence-repeat-size":"all","coincidence-gap":"all","moon-phase":"0"};
 const nodes=new Map();
 const make=(id,value="")=>({
   id,value,textContent:"",innerHTML:"",hidden:false,disabled:false,handlers:{},dataset:{},options:[{}],
   classList:{add(){},remove(){}},append(){this.options.push({});},setAttribute(name,v){this[name]=v;},
   addEventListener(name,fn){this.handlers[name]=fn;},querySelector(){return make("stub");},querySelectorAll(){return [];},
   scrollIntoView(){},closest(){return {open:false};}
 });
 const el=id=>{if(id==="bolao-budget")return null;if(!nodes.has(id)){const n=make(id,values[id]??"");if(id==="pattern-lab")n.dataset.patternLab="true";if(id==="relations-lab"){n.dataset.relationsLab="true";n.querySelector=selector=>el(selector.slice(1));}if(id==="matematica")n.hidden=true;nodes.set(id,n);}return nodes.get(id);};
 const tabs=["results","virada","history","bolao","conspiracao","matematica"].map(id=>{const n=make(id);n.dataset.tab=id;return n;});
 const rank=make("rank");rank.dataset.historyView="ranking";
 const line=make("line");line.dataset.historyView="lines";
 const source=[
  ["1996-03-11",[1,2,7,19,39,49]],["1999-10-24",[3,7,19,29,39,49]],["2001-08-01",[4,7,19,29,39,49]],["2009-12-26",[5,7,19,29,39,49]],
  ["2009-12-31",[5,6,7,19,39,49]],["2019-05-15",[12,15,19,29,39,49]],["2021-12-09",[1,3,19,29,39,49]],["2023-08-22",[43,44,45,56,58,60]]
 ].map(([drawDate,numbers],i)=>JSON.stringify({contestNumber:i+1,drawDate,numbers,sena:{winners:0},quina:{winners:0},quadra:{winners:0}})).join("\n");
 const old={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch,setInterval:globalThis.setInterval};
 const bodyClasses=new Set(),windowEvents={};
 globalThis.document={body:{classList:{toggle(name,on){if(on)bodyClasses.add(name);else bodyClasses.delete(name);}}},getElementById:el,createElement:()=>make("option"),visibilityState:"visible",addEventListener(){},
   querySelectorAll(selector){if(selector==="[data-tab]")return tabs;if(selector===".pane")return tabs.map(t=>el(t.id));if(selector==="[data-history-view]")return [line,rank];return [];}
 };
 globalThis.window={scrollTo(){},addEventListener(name,fn){windowEvents[name]=fn;}};
 globalThis.fetch=async url=>({ok:true,text:async()=>String(url).includes("draw-orders.jsonl")?source.split("\n").map(line=>{const r=JSON.parse(line);return JSON.stringify({contestNumber:r.contestNumber,drawDate:r.drawDate,drawOrder:r.numbers,source:"asloterias"});}).join("\n"):source});
 globalThis.setInterval=()=>0;
 try{
   await import("../src/app.mjs");
   await new Promise(resolve=>setImmediate(resolve));
   assert.match(el("period-summary").textContent,/8 de 8 concursos/);
   assert.match(el("historical-timeline").innerHTML,/data-era-apply="globo-unico"/);
   el("historical-timeline").handlers.click({target:{closest(){return {dataset:{eraApply:"globo-unico"}};}}});
   assert.match(el("period-summary").textContent,/1 de 8 concursos/);
   assert.match(el("result-table").innerHTML,/31\/12\/2009/);
   assert.doesNotMatch(el("result-table").innerHTML,/26\/12\/2009/);
   assert.match(el("virada-table").innerHTML,/31\/12\/2009/);
   assert.match(el("history-scope-note").textContent,/1 concursos/);
   rank.handlers.click();
   assert.match(el("ranking-description").textContent,/1 concursos/);
   el("rank-mode-month").handlers.click();
   el("rank-calendar-month").value="01";el("rank-calendar-month").handlers.change();
   assert.match(el("ranking-description").textContent,/Janeiro · 0 concursos/);
   assert.match(el("ranking-table").innerHTML,/Nenhum concurso/);
   el("rank-preset-virada").handlers.click();
   assert.match(el("ranking-description").textContent,/31\/12 a 01\/01.*1 concursos/);
   assert.match(el("ranking-table").innerHTML,/rank-number/);
   // A seleção de datas é exclusiva do ranking e continua após mudança global.

   assert.match(el("coincidence-scope-note").textContent,/1 concursos/);
   assert.match(el("coincidence-pairs-table").innerHTML,/05-07/);
   assert.match(el("era-comparison").innerHTML,/globo-unico/);
   assert.doesNotMatch(el("era-comparison").innerHTML,/tres-semanais/);
   assert.match(el("pattern-lab").innerHTML,/1 concursos no recorte atual/);
   assert.match(el("moon-year").innerHTML,/2009/);
   assert.doesNotMatch(el("moon-year").innerHTML,/2023/);
   el("period-mode").value="from";el("period-mode").handlers.change();
   assert.match(el("period-summary").textContent,/4 de 8 concursos/);
   assert.match(el("history-scope-note").textContent,/4 concursos/);
   assert.match(el("ranking-description").textContent,/31\/12 a 01\/01.*1 concursos/);
   el("rank-mode-all").handlers.click();
   assert.match(el("ranking-description").textContent,/Ano inteiro · 4 concursos/);
   assert.match(el("coincidence-scope-note").textContent,/4 concursos/);
   tabs.find(t=>t.id==="bolao").handlers.click();
   assert.equal(el("period-panel").hidden,true);
   assert.ok(bodyClasses.has("bolao-active"));
   windowEvents.beforeprint();
   assert.ok(bodyClasses.has("bolao-active"));
   tabs.find(t=>t.id==="conspiracao").handlers.click();
   assert.equal(el("period-panel").hidden,false);
   assert.ok(!bodyClasses.has("bolao-active"));
   windowEvents.beforeprint();
   assert.ok(!bodyClasses.has("bolao-active"));
   assert.match(el("period-summary").textContent,/4 de 8 concursos/);
   assert.match(el("pattern-lab").innerHTML,/4 concursos no recorte atual/);
   tabs.find(t=>t.id==="matematica").handlers.click();
   assert.equal(el("conspiracao").hidden,true);
   assert.equal(el("matematica").hidden,false);
   assert.match(el("rel-scope").textContent,/4 concursos/);
   el("math-scope").value="regular";el("math-scope").handlers.change();
   assert.match(el("rel-scope").textContent,/3 concursos/);
   assert.equal(el("coincidence-scope").value,"all");
   el("math-scope").value="virada";el("math-scope").handlers.change();
   assert.match(el("rel-scope").textContent,/1 concursos/);
   tabs.find(t=>t.id==="conspiracao").handlers.click();
   assert.equal(el("matematica").hidden,true);
   assert.match(el("pattern-lab").innerHTML,/4 concursos no recorte atual/);

   el("period-reset").handlers.click();
   assert.match(el("period-summary").textContent,/8 de 8 concursos/);
   el("result-mode-day-month").handlers.click();
   el("result-month").value="12";el("result-month").handlers.change();
   el("result-day").value="09";el("result-day").handlers.change();
   assert.match(el("result-table").innerHTML,/09\/12\/2021/);
   assert.doesNotMatch(el("result-table").innerHTML,/31\/12\/2009/);
   assert.match(el("period-summary").textContent,/8 de 8 concursos/);
   el("reset").handlers.click();
   assert.match(el("result-table").innerHTML,/31\/12\/2009/);
   el("result-mode-date").handlers.click();el("result-date").value="2023-08-22";el("result-date").handlers.change();
   assert.match(el("result-table").innerHTML,/22\/08\/2023/);
   assert.doesNotMatch(el("result-table").innerHTML,/09\/12\/2021/);
   el("result-mode-year").handlers.click();el("year").value="2009";el("year").handlers.change();
   assert.match(el("result-table").innerHTML,/31\/12\/2009/);
   assert.doesNotMatch(el("result-table").innerHTML,/22\/08\/2023/);
   el("result-mode-range").handlers.click();el("result-from").value="2019-01-01";el("result-to").value="2021-12-31";el("result-to").handlers.change();
   assert.match(el("result-table").innerHTML,/09\/12\/2021/);
   assert.doesNotMatch(el("result-table").innerHTML,/31\/12\/2009/);
 }finally{Object.assign(globalThis,old);}
});
