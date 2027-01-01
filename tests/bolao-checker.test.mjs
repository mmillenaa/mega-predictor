import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  parsePool,parseTarget,parseCaixa,fetchCaixaContest,archiveResult,
  lookupContest,summarizePool,waitingMessage,SPECIAL_SCHEDULE,manualCandidate,manualResult,todayBrasilia
} from "../src/bolao-checker-model.mjs";
import {gameMarkup,resultMarkup,setupPoolChecker} from "../src/bolao-checker.mjs";

const row=[3099,"2026-12-15",28,30,33,43,51,57,1,18,1883];
const payload={numero:3099,dataApuracao:"15/12/2026",listaDezenas:["28","30","33","43","51","57"],numeroConcursoProximo:3100,dataProximoConcurso:"01/01/2027",
  listaRateioPremio:[{faixa:1,numeroDeGanhadores:1,valorPremio:15317036.35},{faixa:2,numeroDeGanhadores:18,valorPremio:58231.21},{faixa:3,numeroDeGanhadores:1883,valorPremio:795.20}]};
const drawn=parseCaixa(payload).result;
const sample="MILLENA\n040) 28 - 30 - 33 - 43 - 51 - 57\n002) 01,28,30,33,43,51\nMATHIAS\n003) 02 - 03 - 30 - 43 - 51 - 57\n004) 01 - 02 - 03 - 04 - 05 - 06\n005) 01 - 02 - 03 - 04 - 05 - 28\n006) 01 - 02 - 03 - 04 - 28 - 30\n007) 01 - 02 - 03 - 28 - 30 - 33";
const offline=async()=>{throw new Error("HTTP 403")};

test("aceita nomes, formatos do registro, preserva rótulos e recusa linhas inválidas",()=>{
  const p=parsePool(sample);
  assert.equal(p.games.length,7);assert.equal(p.games[0].id,40);assert.equal(p.games[0].group,"MILLENA");assert.equal(p.games[2].group,"MATHIAS");
  assert.equal(parsePool("01) 01 01 02 03 04 05").games[0].key,null);
  assert.equal(parsePool("NOME").fatal,"Cabeçalho sem jogos na linha 1.");
  assert.equal(parsePool("01=01,02,03,04,05,06. 02=06,05,04,03,02,01.").duplicates,1);
});
test("concurso 3099 real: distingue sena, quina, quadra e zero a três acertos",()=>{
  const parsed=parsePool(sample),s=summarizePool(parsed.games,drawn);
  assert.deepEqual(s.distribution,[1,1,1,1,1,1,1]);
  assert.equal(s.won,3);assert.equal(s.max,6);assert.equal(s.average,3);
  assert.equal(s.ranked[0].id,40);assert.deepEqual(s.ranked[1].matched,[28,30,33,43,51]);
  assert.match(resultMarkup(s,drawn,0),/Você ganhou! Sena!/);
  assert.match(resultMarkup(s,drawn,0),/Quina/);
  assert.match(resultMarkup(s,drawn,0),/Quadra/);
  assert.match(gameMarkup(s.ranked[0]),/MILLENA · Jogo 040/);
  assert.match(resultMarkup(summarizePool([parsed.games[1]],drawn),drawn,0),/Você ganhou! Quina!/);
  assert.match(resultMarkup(summarizePool([parsed.games[2]],drawn),drawn,0),/Você ganhou! Quadra!/);
  assert.match(resultMarkup(summarizePool([parsed.games[3]],drawn),drawn,0),/Infelizmente não foi dessa vez!/);
  assert.throws(()=>summarizePool(parsePool("01 01 02 03 04 05").games,drawn));
});
test("CAIXA: valida concurso, datas, dezenas e rateio; 0 não é ausência",async()=>{
  assert.deepEqual(drawn.rates.map(x=>x.winners),[1,18,1883]);
  const zero=parseCaixa({...payload,listaRateioPremio:[{faixa:1,numeroDeGanhadores:0,valorPremio:0}]}).result;
  assert.deepEqual(zero.rates[0],{hits:6,winners:0,prize:0});assert.equal(zero.rates[1].winners,null);
  assert.equal(parseCaixa({...payload,listaDezenas:["01","01","02","03","04","05"]}).result,null);
  assert.equal(parseCaixa({...payload,listaDezenas:[]}).result,null);
  assert.throws(()=>parseCaixa({...payload,dataApuracao:"31/02/2026"}));
  await assert.rejects(fetchCaixaContest(3100,{fetchImpl:async()=>({ok:true,json:async()=>payload})}),/outro concurso/);
  await assert.rejects(fetchCaixaContest(3099,{fetchImpl:async()=>({ok:false,status:403})}),/403/);
});
test("histórico por data e concurso: CAIXA prioritária, contingência mantém resultado e ganhadores",async()=>{
  const official=async()=>parseCaixa(payload);
  for(const target of [{contest:3099},{date:"2026-12-15"}]){
    const out=await lookupContest(target,[row],{fetchOfficial:official});assert.equal(out.state,"result");assert.equal(out.result.rates[1].prize,58231.21);
    const fallback=await lookupContest(target,[row],{fetchOfficial:offline});assert.equal(fallback.state,"result");assert.equal(fallback.offline,true);assert.equal(fallback.result.rates[1].winners,18);assert.equal(fallback.result.rates[1].prize,null);
  }
  const conflict=await lookupContest({contest:3099},[row],{fetchOfficial:async()=>parseCaixa({...payload,listaDezenas:["01","28","30","33","43","51"]})});
  assert.equal(conflict.state,"conflict");
  const dateConflict=await lookupContest({date:"2026-12-15"},[row],{fetchOfficial:async()=>parseCaixa({...payload,dataApuracao:"16/12/2026"})});
  assert.equal(dateConflict.state,"conflict");
});
test("Virada futura: cronograma oficial 01/01 às 11h, não inventa horários ou vitória",async()=>{
  for(const target of [{contest:3100},{date:"2027-01-01"}]){
    const soon=await lookupContest(target,[row],{fetchOfficial:offline});
    assert.equal(soon.state,"waiting");assert.deepEqual(soon.schedule,SPECIAL_SCHEDULE);
    assert.match(waitingMessage(soon.schedule,new Date("2026-12-27T14:00:00Z")),/01\/01\/2027 às 11:00/);
    assert.match(waitingMessage(soon.schedule,new Date("2027-01-01T14:01:00Z")),/Aguardando a publicação/);
  }
  const unknown=await lookupContest({contest:3101},[row],{fetchOfficial:offline});
  assert.equal(unknown.state,"waiting");assert.equal(unknown.schedule,null);
  assert.equal((await lookupContest({date:"2026-12-14"},[row],{fetchOfficial:offline})).state,"missing");
  const changed=await lookupContest({contest:3100},[row],{fetchOfficial:async()=>parseCaixa({...payload,dataProximoConcurso:"02/01/2027"})});
  assert.equal(changed.schedule.date,"2027-01-02");assert.equal(changed.schedule.time,undefined);
});
test("publicação de novo resultado no acervo após atraso da CAIXA",async()=>{
  const newRow=[3100,"2027-01-01",1,2,3,4,5,6,0,null,null];
  const out=await lookupContest({contest:3100},[row],{fetchOfficial:offline,refreshArchive:async()=>({rows:[row,newRow],source:"Fonte reserva"})});
  assert.equal(out.state,"result");assert.deepEqual(out.result.nums,[1,2,3,4,5,6]);assert.equal(out.result.rates[0].winners,0);assert.equal(out.result.rates[1].winners,null);
});
test("UI inclui os dois modos, link oficial, preserva registro e usa paginação",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  for(const id of ["game-registry","registry-focus","pool-checker","pool-mode-contest","pool-mode-date","pool-input","pool-use-registry","pool-refresh"])assert.ok(html.includes('id="'+id+'"'),id);
  assert.ok(html.indexOf('id="game-registry"')<html.indexOf('id="pool-checker"'));
  assert.equal(parseTarget("date","2026-02-30"),null);assert.deepEqual(parseTarget("contest","0003099"),{contest:3099});
  assert.match(resultMarkup(summarizePool(parsePool(sample).games,drawn),drawn,0),/pool-hits-filter/);
});

test("interação do conferidor: aproveita registro, consulta passado e não destrói a lista original",async()=>{
  class Element {
    constructor(){this.value="";this.checked=false;this.hidden=false;this.disabled=false;this.innerHTML="";this.textContent="";this.listeners={};}
    addEventListener(name,fn){this.listeners[name]=fn;}
    dispatch(name){this.listeners[name]?.({target:this});}
  }
  const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
  const doc={getElementById:node,visibilityState:"visible",addEventListener(){},removeEventListener(){}};
  const pane=node("bolao");pane.classList={contains:()=>false};
  node("pool-mode-contest").checked=true;
  node("registry-input").value=sample;
  let target,printed;
  const api=setupPoolChecker(node("pool-checker"),pane,{doc,printReport:(summary,result,options)=>{printed={summary,result,options};return true;},lookup:async t=>{target=t;return {state:"result",result:drawn,offline:false};}});
  try{
    node("pool-use-registry").dispatch("click");assert.equal(node("pool-input").value,sample);
    node("pool-mode-date").checked=true;node("pool-mode-contest").checked=false;node("pool-mode-date").dispatch("change");
    assert.equal(node("pool-date-field").hidden,false);
    node("pool-date").value="2026-12-15";node("pool-date").dispatch("change");
    node("pool-check").dispatch("click");await new Promise(r=>setImmediate(r));
    assert.deepEqual(target,{date:"2026-12-15"});
    assert.match(node("pool-result").innerHTML,/Você ganhou! Sena!/);
    assert.match(node("pool-ranked").innerHTML,/Jogo 040/);
    node("pool-hits-filter").value="5";node("pool-hits-filter").dispatch("change");assert.match(node("pool-ranked").innerHTML,/Jogo 002/);assert.doesNotMatch(node("pool-ranked").innerHTML,/Jogo 040/);
    node("pool-report-title").value="Bolão da família";node("pool-report-mode").value="summary";
    node("pool-print").dispatch("click");
    assert.equal(printed.summary.ranked.length,7); // exporta todos, não só a página/faixa selecionada
    assert.equal(printed.result.contest,3099);assert.equal(printed.options.title,"Bolão da família");assert.equal(printed.options.mode,"summary");
    node("pool-clear").dispatch("click");assert.equal(node("pool-input").value,"");assert.equal(node("registry-input").value,sample);assert.equal(node("pool-result").hidden,true);
  }finally{api.dispose();}
});

test("apostas múltiplas contam apenas as seis sorteadas e informam a maior faixa",()=>{
 const p=parsePool("01 28 30 33 43 51 57\n"+[28,30,33,43,51,...Array.from({length:15},(_,i)=>i+1)].join(" "));
 assert.equal(p.games[1].nums.length,20);
 assert.ok(p.games.every(g=>g.key));
 const s=summarizePool(p.games,drawn);
 assert.deepEqual(s.ranked.map(g=>g.hits),[6,5]);
 assert.equal(s.won,2);
 assert.match(resultMarkup(s,drawn,0),/Apostas múltiplas/);
 assert.match(resultMarkup(s,drawn,0),/maior faixa/);
});

test("modo manual só para o concurso pendente de hoje, e valida exatamente seis dezenas",()=>{
 const now=new Date("2027-01-01T14:05:00Z"),target={contest:3100};
 assert.equal(todayBrasilia(new Date("2027-01-02T02:00:00Z")),"2027-01-01");
 const identity=manualCandidate(target,SPECIAL_SCHEDULE,[row],now);
 assert.deepEqual(identity,{contest:3100,date:"2027-01-01"});
 assert.deepEqual(manualCandidate({date:"2027-01-01"},SPECIAL_SCHEDULE,[row],now),identity);
 assert.deepEqual(manualCandidate(target,null,[row],now),identity);
 assert.equal(manualCandidate({contest:3101},null,[row],now),null);
 assert.equal(manualCandidate(target,SPECIAL_SCHEDULE,[row],new Date("2027-01-02T14:05:00Z")),null);
 assert.equal(manualCandidate({contest:3099},null,[row],now),null);
 assert.equal(manualCandidate(target,SPECIAL_SCHEDULE,[row,[3100,"2027-01-01",1,2,3,4,5,6,0,0,0]],now),null);
 for(const v of ["1 2 3 4 5","1 2 3 4 5 6 7","1 2 3 4 5 5","0 2 3 4 5 6","1 2 3 4 5 61","1 2 3 4 5 <6>"])assert.equal(manualResult(identity,v),null,v);
 const manual=manualResult(identity,"57, 51, 43, 33, 30, 28");
 assert.deepEqual(manual.nums,drawn.nums);assert.equal(manual.provisional,true);assert.deepEqual(manual.rates,[]);
 assert.match(resultMarkup(summarizePool(parsePool(sample).games,manual),manual,0),/Resultado provisório informado manualmente/);
 assert.doesNotMatch(resultMarkup(summarizePool(parsePool(sample).games,manual),manual,0),/Você ganhou!/);
});
function liveFixture({lookup,printReport,now=()=>new Date("2027-01-01T14:05:00Z"),intervalMs=60000}){
 class Element {
   constructor(){this.value="";this.checked=false;this.hidden=false;this.disabled=false;this.innerHTML="";this.textContent="";this.listeners={};}
   addEventListener(name,fn){this.listeners[name]=fn;}
   dispatch(name){this.listeners[name]?.({target:this});}
 }
 const nodes=new Map(),node=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
 const doc={getElementById:node,visibilityState:"visible",addEventListener(){},removeEventListener(){}};
 const pane=node("bolao");pane.classList={contains:()=>false};
 node("pool-mode-contest").checked=true;node("pool-contest").value="3100";node("pool-input").value=sample;
 const api=setupPoolChecker(node("pool-checker"),pane,{doc,lookup,printReport,now,intervalMs});
 api.updateArchive([row]);return {node,api};
}
test("conferência ao vivo preserva PDF durante espera, corrige divergência e bloqueia manual depois",async()=>{
 const published={...drawn,contest:3100,date:"2027-01-01",nums:[1,2,3,4,5,6]};
 let stage="waiting",printed;
 const {node,api}=liveFixture({lookup:async()=>stage==="published"?{state:"result",result:published,offline:false}:{state:"waiting",schedule:SPECIAL_SCHEDULE,offline:true},printReport:(s,r)=>{printed={s,r};return true;}});
 const flush=()=>new Promise(r=>setImmediate(r));
 try{
   node("pool-check").dispatch("click");await flush();
   assert.equal(node("pool-manual").hidden,false);assert.equal(node("pool-manual-submit").disabled,false);
   node("pool-manual-numbers").value="1 2 3 4 5 5";node("pool-manual-submit").dispatch("click");
   assert.match(node("pool-manual-error").textContent,/seis dezenas distintas/);
   node("pool-manual-numbers").value=drawn.nums.join(" ");node("pool-manual-submit").dispatch("click");
   assert.match(node("pool-result").innerHTML,/Resultado provisório informado manualmente/);
   node("pool-print").dispatch("click");assert.equal(printed.r.provisional,true);assert.equal(printed.s.max,6);
   node("pool-refresh").dispatch("click");await flush();assert.match(node("pool-result").innerHTML,/Resultado provisório informado manualmente/);
   stage="published";node("pool-refresh").dispatch("click");await flush();
   assert.equal(node("pool-manual-submit").disabled,true);assert.equal(node("pool-manual-form").hidden,true);
   assert.match(node("pool-manual-status").textContent,/bloqueada/);
   assert.match(node("pool-status").textContent,/divergiam.*corrigida/);
   assert.doesNotMatch(node("pool-result").innerHTML,/Resultado provisório informado manualmente/);
   node("pool-print").dispatch("click");assert.equal(printed.r.provisional,undefined);assert.deepEqual(printed.r.nums,published.nums);
   stage="waiting";node("pool-refresh").dispatch("click");await flush();assert.equal(node("pool-manual-submit").disabled,true);
   node("pool-manual-submit").dispatch("click");assert.doesNotMatch(node("pool-result").innerHTML,/Resultado provisório informado manualmente/);
   assert.equal(node("pool-input").value,sample);
 }finally{api.dispose();}
});
test("resultado no acervo geral bloqueia o manual imediatamente apesar da indisponibilidade da CAIXA",async()=>{
 const {node,api}=liveFixture({lookup:async()=>({state:"waiting",schedule:SPECIAL_SCHEDULE,offline:true})});
 const flush=()=>new Promise(r=>setImmediate(r));
 try{
   node("pool-check").dispatch("click");await flush();
   node("pool-manual-numbers").value=drawn.nums.join(" ");node("pool-manual-submit").dispatch("click");
   api.updateArchive([row,[3100,"2027-01-01",...drawn.nums,0,null,null]]);
   assert.equal(node("pool-manual-submit").disabled,true);await flush();
   assert.match(node("pool-status").textContent,/coincidem com o acervo/);
   assert.doesNotMatch(node("pool-result").innerHTML,/Resultado provisório informado manualmente/);
 }finally{api.dispose();}
});
test("resultado já publicado bloqueia a entrada desde a primeira consulta",async()=>{
 const {node,api}=liveFixture({lookup:async()=>({state:"result",result:{...drawn,contest:3100,date:"2027-01-01"},offline:false})});
 try{
   node("pool-check").dispatch("click");await new Promise(r=>setImmediate(r));
   assert.equal(node("pool-manual-form").hidden,true);assert.equal(node("pool-manual-submit").disabled,true);assert.match(node("pool-manual-status").textContent,/bloqueada/);
 }finally{api.dispose();}
});

test("consulta periódica bloqueia o manual sem precisar clicar em atualizar",async()=>{
 let ready=false,calls=0;
 const {node,api}=liveFixture({intervalMs:5,lookup:async()=>{calls++;return ready?{state:"result",result:{...drawn,contest:3100,date:"2027-01-01"},offline:false}:{state:"waiting",schedule:SPECIAL_SCHEDULE,offline:false};}});
 try{
   node("pool-check").dispatch("click");await new Promise(r=>setImmediate(r));
   assert.equal(node("pool-manual-submit").disabled,false);
   node("pool-manual-numbers").value=drawn.nums.join(" ");node("pool-manual-submit").dispatch("click");
   ready=true;
   const limit=Date.now()+1000;
   while(!node("pool-manual-submit").disabled&&Date.now()<limit)await new Promise(r=>setTimeout(r,10));
   assert.ok(calls>=2);assert.equal(node("pool-manual-submit").disabled,true);
   assert.match(node("pool-status").textContent,/confirmado pela CAIXA/);
 }finally{api.dispose();}
});
