import test from "node:test";
import assert from "node:assert/strict";
import {parseSelection,selectedHistory,filterMatches} from "../src/selected-numbers-model.mjs";
import {SCENARIOS,scenarioProfile,sampleWithFixed,simulateScenario} from "../src/scenario-model.mjs";
import {makeRng} from "../src/pattern-calculator-model.mjs";
import {renderScenarioLab,setScenarioFixed} from "../src/scenario-lab.mjs?v=forecaster-v2";
import {renderPersonalHistory} from "../src/personal-lab.mjs?v=holistic-v1";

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

test("alertas mostram quartetos e quintetos com todas as ocorrências; consecutivo exige número oficial adjacente",()=>{
  const sel=[11,13,31,40,50,55];
  const rows=[
    row(1225,"2010-10-23",[31,32,34,40,50,55]),
    row(1226,"2010-10-27",[10,31,40,50,55,56]),
    row(1228,"2010-11-03",[11,13,31,40,50,58])
  ];
  const m=selectedHistory(rows,sel);
  const q=m.largeGroups.find(g=>g.values.join(",")==="31,40,50,55");
  assert.equal(q.count,2);
  assert.deepEqual(q.rows.map(r=>r[1]),["2010-10-23","2010-10-27"]);
  assert.deepEqual(q.consecutive.map(([a,b])=>[a[0],b[0]]),[[1225,1226]]);
  assert.equal(m.largeGroups.find(g=>g.values.length===5).count,1);
  assert.equal(m.complete,0);
  assert.equal(filterMatches(m,{group:[31,40,50,55]}).length,2);
  const nonAdjacent=selectedHistory([
    rows[0],row(1227,"2010-10-30",rows[1].slice(2,8))
  ],sel);
  assert.equal(nonAdjacent.largeGroups[0].consecutive.length,0);
});
test("DNA numérico distingue gêmeos estruturais de resultados idênticos e ordena por intervalos e soma",()=>{
  const sel=[11,13,31,40,50,55];
  const a=[
    row(1,"1996-03-11",sel),
    row(2,"1996-03-18",[12,14,32,41,51,56]),
    row(3,"1996-03-25",[10,14,30,41,50,55]),
    row(4,"1996-04-01",[7,9,27,38,49,52]),
    row(5,"1996-04-08",[11,14,30,38,49,55])
  ];
  const m=selectedHistory(a,sel),s=m.structure;
  assert.equal(m.complete,1);
  assert.equal(s.total,200);
  assert.deepEqual(s.gaps,[2,18,9,10,5]);
  assert.deepEqual(s.twins.map(x=>x.row[0]),[2]);
  assert.deepEqual(s.sameSum.map(x=>x.row[0]),[1,3]);
  assert.equal(s.nearest[0].row[0],2);
  assert.equal(s.nearest[0].gapDistance,0);
  assert.equal(s.nearest[0].sumDistance,6);
  assert.ok(!s.nearest.some(x=>x.count===6));
  const x=s.comparisons.find(x=>x.row[0]===4);
  assert.equal(x.gapDistance,5);assert.equal(x.sumDistance,18);
  assert.equal(filterMatches(m,{structure:"twins"})[0].row[0],2);
  assert.equal(filterMatches(m,{structure:"sameSum"}).length,2);
  assert.equal(selectedHistory(a,[11,13]).structure,null);
});
test("interface sinaliza datas e quartetos repetidos, oferece consulta estrutural e recalcula sem alertas obsoletos",()=>{
  const p=fakeRoot({"personal-numbers":"11-13-31-40-50-55"});
  const a=[
    row(1225,"2010-10-23",[31,32,34,40,50,55]),
    row(1226,"2010-10-27",[10,31,40,50,55,56]),
    row(3050,"2026-08-27",[11,14,30,38,49,55])
  ];
  renderPersonalHistory(p.root,a,"all");
  const alert=p.nodes.get("personal-alerts").innerHTML;
  assert.doesNotMatch(alert,/Nenhum resultado idêntico/);
  assert.match(p.nodes.get("personal-summary").innerHTML,/Combinações idênticas/);
  assert.match(alert,/Repetição em concursos consecutivos/);
  assert.match(alert,/23\/10\/2010/);
  assert.match(alert,/27\/10\/2010/);
  assert.match(alert,/data-personal-group="31,40,50,55"/);
  assert.match(p.nodes.get("personal-structure").innerHTML,/2 · 18 · 9 · 10 · 5/);
  p.root.onclick({target:{closest(sel){return sel==="[data-personal-group]"?{dataset:{personalGroup:"31,40,50,55"}}:null;}}});
  assert.match(p.nodes.get("personal-matches").innerHTML,/2 registro\(s\)/);
  assert.doesNotMatch(p.nodes.get("personal-matches").innerHTML,/3050/);
  p.root.onclick({target:{closest(sel){return sel==="[data-personal-structure]"?{dataset:{personalStructure:"nearest"}}:null;}}});
  assert.match(p.nodes.get("personal-matches").innerHTML,/Dif\. intervalos/);
  assert.match(p.nodes.get("personal-matches").innerHTML,/Dif\. soma/);
  renderPersonalHistory(p.root,a.slice(1),"all");
  assert.doesNotMatch(p.nodes.get("personal-alerts").innerHTML,/Repetição em concursos consecutivos/);
  assert.doesNotMatch(p.nodes.get("personal-alerts").innerHTML,/23\/10\/2010/);
  p.nodes.get("personal-numbers").value="11-13";
  p.root.oninput({target:{id:"personal-numbers"}});
  assert.equal(p.nodes.get("personal-alerts").innerHTML,"");
  assert.equal(p.nodes.get("personal-structure").innerHTML,"");
});

test("seleção múltipla pessoal conserva ordem, diferencia excedentes e calcula só as primeiras seis",()=>{
 const s=fakeRoot({"scenario-mode":"shape","scenario-window":"100"});
 renderScenarioLab(s.root,fixture(100),"all");
 const p=fakeRoot({"personal-numbers":"53 17 42 09 34 28"});
 const cells=Array.from({length:60},(_,i)=>({dataset:{personalN:String(i+1)},setAttribute(k,v){this[k]=v;}}));
 p.root.querySelectorAll=()=>cells;
 const a=[row(1211,"2011-01-01",[9,17,28,34,42,53]),row(1212,"2011-01-03",[1,9,17,28,34,42])];
 renderPersonalHistory(p.root,a,"all");
 const matches=p.nodes.get("personal-matches").innerHTML;
 const click=n=>p.root.onclick({target:{closest(sel){return sel==="[data-personal-n]"?cells[n-1]:null;}}});
 for(const n of [1,2,3,4])click(n);
 assert.equal(p.nodes.get("personal-numbers").value,"53 17 42 09 34 28 01 02 03 04");
 assert.equal(p.nodes.get("personal-matches").innerHTML,matches);
 for(const n of [53,17,42,9,34,28])assert.equal(cells[n-1]["data-personal-tier"],"primary");
 assert.equal(cells[0]["data-personal-tier"],"orange");
 assert.equal(cells[1]["data-personal-tier"],"blue");
 assert.equal(cells[2]["data-personal-tier"],"purple");
 assert.equal(cells[3]["data-personal-tier"],"orange");
 p.root.onclick({target:{closest(sel){return sel==="#personal-transfer";}}});
 assert.deepEqual(s.nodes.get("scenario-fixed").value.split(" ").map(Number).sort((a,b)=>a-b),[9,17,28,34,42,53]);
 click(53);
 assert.equal(cells[0]["data-personal-tier"],"primary");
 assert.equal(cells[52]["aria-pressed"],"false");
 assert.match(p.nodes.get("personal-matches").innerHTML,/1212/);
 const twenty=Array.from({length:20},(_,i)=>60-i).join(" ");
 assert.deepEqual(parseSelection(twenty,{max:20,preserveOrder:true}).numbers,Array.from({length:20},(_,i)=>60-i));
 assert.ok(parseSelection(twenty+" 40",{max:20,preserveOrder:true}).error);
 p.nodes.get("personal-numbers").value=twenty;p.root.oninput({target:{id:"personal-numbers"}});
 click(40);
 assert.match(p.nodes.get("personal-error").textContent,/20 dezenas/);
 assert.equal(p.nodes.get("personal-numbers").value,twenty);
});
