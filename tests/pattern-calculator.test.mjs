import test from "node:test";
import assert from "node:assert/strict";
import {selectCalculatorRows,summarize,backtest,gaps,serialInfo,signature,profileLabel,exampleSets,makeRng,runAudit,homogeneitySetup} from "../src/pattern-calculator-model.mjs";
import {renderPatternCalculator} from "../src/pattern-calculator.mjs";

const row=(id,date,a=[1,2,3,4,5,6])=>[id,date,...a,0,0,0];
const dates=(start,n)=>Array.from({length:n},(_,i)=>new Date(Date.parse(start+"T00:00:00Z")+i*86400000).toISOString().slice(0,10));
const simple=(n,start,id,offset=0)=>dates(start,n).map((d,i)=>row(id+i,d,Array.from({length:6},(_,j)=>1+((i+offset+j*10)%60))));
test("interseção do recorte selecionado com o marco 1140 e modalidade",()=>{
  const a=[row(1139,"2009-12-26"),row(1140,"2009-12-31"),row(1141,"2010-01-02")];
  assert.deepEqual(selectCalculatorRows(a).map(r=>r[0]),[1140,1141]);
  assert.deepEqual(selectCalculatorRows(a,"regular").map(r=>r[0]),[1141]);
  assert.deepEqual(selectCalculatorRows(a,"virada").map(r=>r[0]),[1140]);
  assert.equal(selectCalculatorRows(a,"all","all").length,3);
  assert.equal(selectCalculatorRows([]).length,0);
});
test("uniformidade, frequências, perfis e ausências são descritivos",()=>{
  const a=simple(60,"2010-02-01",1141);
  const m=summarize(a,"all","60");
  assert.equal(m.n,60);
  assert.equal(m.uniform.stat,0);
  assert.equal(m.uniform.p,1);
  assert.equal(m.perNumber.length,60);
  assert.equal(m.perNumber.every(x=>x.count===6),true);
  assert.equal(m.profiles.reduce((acc,x)=>acc+x.count,0),60);
  assert.equal(m.backtest,null);
  assert.equal(summarize([]).n,0);
  assert.equal(summarize([]).uniform.p,null);
});
test("validação cronológica usa somente a primeira parte e erro de Brier agregado",()=>{
  const a=dates("2018-01-01",100).map((d,i)=>row(1141+i,d,i<50?[1,2,3,4,5,6]:[7,8,9,10,11,12]));
  const b=backtest(a.map((r,i)=>i>=50?[r[0],"2020"+r[1].slice(4),...r.slice(2)]:r),"2020");
  assert.equal(b.trainN,50);
  assert.equal(b.testN,50);
  assert.ok(Math.abs(b.historic-.2)<1e-10);
  assert.equal(b.base,.09);
  assert.ok(b.delta>0);
  assert.equal(backtest(a,"60"),null);
});
test("intervalos: não usa a primeira aparição como retorno nem a cauda como intervalo completo",()=>{
  const a=[row(1141,"2010-01-02"),row(1142,"2010-01-03",[7,8,9,10,11,12]),row(1143,"2010-01-04")];
  const g=gaps(a);
  assert.equal(g.total,6);
  assert.equal(g.bins[0].returns,6);
  assert.equal(g.bins[0].exposures,18);
  assert.equal(g.tail[1],0);
  assert.equal(g.tail[7],1);
  assert.equal(g.tail[13],null);
});
test("repetição não atravessa faixas, lacunas, nem concurso de Virada excluído",()=>{
  const a=[row(2150,"2019-05-11"),row(2151,"2019-05-15"),row(2152,"2019-05-18"),row(2154,"2019-05-25")];
  const r=serialInfo(a,"all");
  assert.equal(r.count,1);assert.equal(r.total,6);
  const b=[row(1140,"2009-12-31"),row(1245,"2010-12-31"),row(1455,"2012-12-31")];
  assert.equal(serialInfo(b,"virada").count,1);
});
test("amostras são seis dezenas distintas e da classe histórica, nunca ponderadas por frequência ou atraso",()=>{
  const a=[5,7,20,32,46,59],key=signature(a);
  assert.match(profileLabel(key),/2/);
  const x=exampleSets(key,3,makeRng(123));
  assert.equal(x.length,3);
  for(const v of x){assert.equal(v.length,6);assert.equal(new Set(v).size,6);assert.ok(v.every(n=>n>=1&&n<=60));assert.equal(signature(v),key);}
  assert.deepEqual(x,exampleSets(key,3,makeRng(123)));
  assert.equal(exampleSets("9:99",3,makeRng(1),100).length,0);
});
test("permutação do concurso inteiro, p Monte Carlo e reprodução com semente fixa",async()=>{
  const a=[...simple(30,"2018-01-01",1141),...simple(30,"2020-01-01",2151,8)];
  assert.ok(homogeneitySetup(a));
  assert.equal(homogeneitySetup(a.slice(0,10)),null);
  const opts={seed:12,yieldTask:()=>Promise.resolve()};
  const first=await runAudit(a,"all",19,opts),second=await runAudit(a,"all",19,opts);
  assert.deepEqual(first,second);
  assert.equal(first.tests.length,3);
  assert.equal(Object.values(first.ref).reduce((s,n)=>s+n,0),20000);
  for(const t of first.tests){assert.ok(t.p>=1/20&&t.p<=1);assert.ok(t.pAdjusted>=t.p&&t.pAdjusted<=1);}
  assert.equal(await runAudit(a,"all",19,{cancelled:()=>true}),null);
});
test("interface acompanha filtros e não gera exemplos para amostra curta",()=>{
  const map=new Map();
  const root={innerHTML:"",querySelector(sel){
    const id=sel.slice(1);
    if(!map.has(id)){
      const e={value:({"calc-from":"1140","calc-split":"2020","calc-reps":"199"})[id]||"",textContent:"",disabled:false};
      let html="";Object.defineProperty(e,"innerHTML",{get(){return html;},set(v){html=v;if(id==="calc-profile")this.value=v.match(/value="([^"]+)"/)?.[1]||"";}});
      map.set(id,e);
    }return map.get(id);
  }};
  const a=simple(120,"2010-01-02",1141);
  renderPatternCalculator(root,a,"all");
  assert.match(map.get("calc-scope").textContent,/120 concursos/);
  assert.equal(map.get("calc-examples").disabled,false);
  assert.match(map.get("calc-diagnostics").innerHTML,/Consultar as 60 dezenas/);
  root.onclick({target:{closest(sel){return sel==="#calc-examples";}}});
  assert.match(map.get("calc-example-output").innerHTML,/Amostra sintética/);
  renderPatternCalculator(root,a.slice(0,10),"all");
  assert.match(map.get("calc-scope").textContent,/10 concursos/);
  assert.equal(map.get("calc-examples").disabled,true);
  assert.equal(map.get("calc-example-output").innerHTML,"");
  renderPatternCalculator(root,[],"all");
  assert.equal(map.get("calc-run").disabled,true);
});
