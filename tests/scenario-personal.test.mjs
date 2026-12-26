import test from "node:test";
import assert from "node:assert/strict";
import {parseSelection,selectedHistory,filterMatches} from "../src/selected-numbers-model.mjs";
import {SCENARIOS,scenarioProfile,sampleWithFixed,simulateScenario} from "../src/scenario-model.mjs";
import {makeRng} from "../src/pattern-calculator-model.mjs";
import {renderScenarioLab,setScenarioFixed} from "../src/scenario-lab.mjs?v=forecaster-v2";
import {renderPersonalHistory} from "../src/personal-lab.mjs?v=forecaster-v2";

const row=(i,d,a)=>[i,d,...a,0,0,0];
const dates=(start,n)=>Array.from({length:n},(_,i)=>new Date(Date.parse(start+"T00:00:00Z")+i*86400000).toISOString().slice(0,10));
const fixture=(n,start="2010-02-01",id=1141)=>dates(start,n).map((d,i)=>row(id+i,d,Array.from({length:6},(_,j)=>1+((i+j*10)%60))));
const fixed=[1,2,3,4,5,6];
test("seleção: aceita dezenas distintas de 01 a 60, rejeita repetição, excesso e entradas inválidas",()=>{
  assert.deepEqual(parseSelection("02, 01;60 / 15").numbers,[1,2,15,60]);
  assert.deepEqual(parseSelection("").numbers,[]);
  for(const v of ["0","61","1 1","01 1","1 2 3 4 5 6 7","1.5","1x","-1","1 2 -"]){assert.ok(parseSelection(v).error,v);}
  assert.ok(parseSelection("1 2",{min:6,max:6}).error);
});
test("consulta individual: coincidências exatas, parciais, grupos e ausência",()=>{
  const rows=[
    row(1,"1996-03-11",fixed),row(2,"1996-03-18",[1,2,3,4,5,7]),
    row(3,"1996-03-25",[1,2,9,10,11,12]),row(4,"1996-04-01",[15,16,17,18,19,20])
  ];
  const m=selectedHistory(rows,fixed);
  assert.equal(m.best,6);assert.equal(m.complete,1);
  assert.deepEqual(m.dist,[1,0,1,0,0,1,1]);
  assert.equal(filterMatches(m,{overlap:"best"})[0].row[0],1);
  assert.equal(filterMatches(m,{overlap:"5"})[0].row[0],2);
  assert.equal(filterMatches(m,{overlap:"all"}).length,3);
  assert.equal(filterMatches(m,{group:[1,2,3]}).length,2);
  assert.equal(m.groups.length,35);
  assert.equal(m.groups.find(g=>g.values.join(",")==="1,2").count,3);
  assert.equal(m.singles[0].absence,1);
  assert.equal(selectedHistory(rows,[1,2]).complete,3);
  assert.equal(selectedHistory([],fixed).best,null);
});
test("transições respeitam a sequência de concursos e as faixas históricas",()=>{
  const a=[
    row(1140,"2009-12-31",fixed),row(1141,"2010-01-02",[1,3,20,30,40,50]),
    row(1143,"2010-01-09",fixed),row(1144,"2010-01-13",[2,4,10,30,40,60]),
    row(1145,"2010-01-16",fixed)
  ];
  const m=scenarioProfile(a,"all","transition");
  assert.equal(m.eligible,2);
  assert.equal(m.profiles.reduce((s,p)=>s+p.count,0),2);
  assert.equal(m.anchor.contest,1145);
  assert.equal(scenarioProfile(a,"all","repeat").eligible,3);
  assert.equal(scenarioProfile(a.slice(4),"all","transition").eligible,0);
});
test("todas as hipóteses mantêm a classe descritiva e os exemplos contêm as dezenas fixadas",()=>{
  const a=fixture(160);
  for(const [mode] of SCENARIOS){
    const m=scenarioProfile(a,"all",mode,30);
    assert.ok(m.eligible>0,mode);
    assert.ok(m.classify,mode);
    assert.equal(m.profiles.reduce((sum,p)=>sum+p.count,0),m.eligible,mode);
    const p=m.profiles[0],r=simulateScenario(m,p.key,[1,17],{rng:makeRng(15),referenceN:200,maxAttempts:5000});
    assert.ok(r.reference>=0&&r.reference<=1);
    for(const x of r.examples){assert.equal(x.length,6);assert.equal(new Set(x).size,6);assert.ok(x.includes(1)&&x.includes(17));assert.equal(String(m.classify(x)),p.key);}
  }
});
test("frequências e intervalos nunca usam o próprio concurso para classificar a respectiva ocorrência",()=>{
  const a=fixture(110);
  assert.equal(scenarioProfile(a,"all","frequency").eligible,60);
  assert.equal(scenarioProfile(a,"all","recent",100).eligible,10);
  assert.equal(scenarioProfile(a,"all","recent",200).eligible,0);
  const sparse=dates("2011-01-01",10).map((d,i)=>row(1200+i,d,fixed));
  assert.equal(scenarioProfile(sparse,"all","gap").eligible,0);
  assert.equal(scenarioProfile(sparse,"all","gap").classify,null);
});
test("seis fixas não criam novo exemplo; condição incompatível não produz sugestão forçada",()=>{
  const a=fixture(100);
  const m=scenarioProfile(a,"all","shape"), own=m.classify(fixed);
  const other=m.profiles.find(p=>p.key!==own);
  if(other)assert.equal(simulateScenario(m,other.key,fixed,{referenceN:20,maxAttempts:30}).examples.length,0);
  const free=scenarioProfile(a,"all","free");
  assert.deepEqual(simulateScenario(free,"all",fixed).examples,[fixed]);
  assert.throws(()=>sampleWithFixed([1,1]));
  assert.throws(()=>sampleWithFixed([61]));
  assert.ok(sampleWithFixed([1,60],makeRng(7)).every(n=>n>=1&&n<=60));
});
function fakeRoot(defaults={}){
  const nodes=new Map(),root={innerHTML:"",scrollIntoView(){},querySelectorAll(){return []},querySelector(s){
    const id=s.slice(1);
    if(!nodes.has(id)){
      let html="";
      const node={value:defaults[id]??"",textContent:"",disabled:false,hidden:false,setAttribute(){},dataset:{}};
      Object.defineProperty(node,"innerHTML",{get(){return html;},set(v){html=v;if(id==="scenario-profile"||id==="personal-overlap")this.value=v.match(/value="([^"]+)"/)?.[1]||"";}});
      nodes.set(id,node);
    }
    return nodes.get(id);
  }};
  return {root,nodes};
}
test("interface pessoal usa o recorte, destaca coincidências e transfere apenas a seleção válida",()=>{
  const s=fakeRoot({"scenario-mode":"shape","scenario-window":"100"});
  renderScenarioLab(s.root,fixture(100),"all");
  assert.match(s.root.innerHTML,/Forecaster experimental/);
  const p=fakeRoot({"personal-numbers":"01 02 03 04 05 06"});
  const a=[row(1211,"2011-01-01",fixed),row(1212,"2011-01-03",[1,2,3,4,5,7])];
  renderPersonalHistory(p.root,a,"all");
  assert.match(p.nodes.get("personal-summary").innerHTML,/Combinações idênticas/);
  assert.match(p.nodes.get("personal-matches").innerHTML,/1211/);
  assert.match(p.nodes.get("personal-matches").innerHTML,/is-hit/);
  p.root.onclick({target:{closest(sel){return sel==="#personal-transfer";}}});
  assert.equal(s.nodes.get("scenario-fixed").value,"01 02 03 04 05 06");
  renderPersonalHistory(p.root,a.slice(1),"all");
  assert.match(p.nodes.get("personal-context").textContent,/1 concurso/);
  assert.doesNotMatch(p.nodes.get("personal-matches").innerHTML,/1211/);
  p.nodes.get("personal-numbers").value="1 1";p.root.oninput({target:{id:"personal-numbers"}});
  assert.match(p.nodes.get("personal-error").textContent,/Não repita/);
  assert.equal(p.nodes.get("personal-transfer").disabled,true);
  assert.equal(setScenarioFixed([7,9]),true);
  assert.equal(s.nodes.get("scenario-fixed").value,"07 09");
});
test("interface simula apenas a classe selecionada e respeita seis números fixos",async()=>{
  const s=fakeRoot({"scenario-mode":"free","scenario-window":"100","scenario-fixed":"01 02 03 04 05 06"});
  renderScenarioLab(s.root,fixture(100),"all");
  await s.root.onclick({target:{closest(sel){return sel==="#scenario-run";}}});
  await new Promise(r=>setTimeout(r,40));
  assert.match(s.nodes.get("scenario-result").innerHTML,/Amostra sintética 1/);
  assert.doesNotMatch(s.nodes.get("scenario-result").innerHTML,/Amostra sintética 2/);
  assert.match(s.nodes.get("scenario-result").innerHTML,/Nenhuma nova combinação foi criada/);
  assert.match(s.root.innerHTML,/não orientação de aposta/);
});
