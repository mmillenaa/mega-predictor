import test from "node:test";
import assert from "node:assert/strict";
import {buildTrajectory,persistenceRows,PERSISTENCE_START,renderPersistence} from "../src/persistence.mjs";
const win=[1,5,11,25,50,60],lose=[1,2,3,4,5,6];
const row=(i,d,a=win)=>[i,d,...a,0,0,0];
test("trajetória: retornos, ausências, dias, lacunas, cauda censurada",()=>{
  const rows=[row(1,"1996-03-11",lose),row(2,"1996-03-18"),row(3,"1996-03-25",lose),row(4,"1996-04-01"),row(5,"1996-04-08"),row(7,"1996-04-22",lose),row(8,"1996-04-29"),row(9,"1996-05-06",lose)];
  const t=buildTrajectory(rows,50);
  assert.equal(t.n,8);assert.equal(t.hits.length,4);
  assert.deepEqual(t.intervals.map(e=>[e.row[0],e.distance,e.misses,e.days]),[[4,2,1,14],[5,1,0,7]]);
  assert.equal(t.mean,1.5);assert.equal(t.median,1.5);assert.equal(t.max,2);assert.equal(t.tail,1);
  assert.equal(t.entries[5].gapBefore,true);assert.equal(t.entries[6].distance,null);
  assert.equal(t.entries[6].previous,null);assert.equal(t.entries[0].since,null);
  const abs=buildTrajectory(rows.slice(5,6),50);assert.equal(abs.tail,null);assert.equal(abs.tailLowerBound,1);
  assert.equal(buildTrajectory([],50).mean,null);assert.throws(()=>buildTrajectory(rows,0));
});
test("recorte local não recupera linhas já excluídas pelo recorte global e começa em 09/12/2021",()=>{
  const rows=[row(2435,"2021-12-07"),row(2436,"2021-12-09"),row(2437,"2021-12-11")];
  assert.equal(PERSISTENCE_START,"2021-12-09");
  assert.deepEqual(persistenceRows(rows,"paulista").map(r=>r[0]),[2436,2437]);
  assert.deepEqual(persistenceRows(rows.slice(2),"paulista").map(r=>r[0]),[2437]);
  assert.equal(persistenceRows(rows,"global").length,3);
});
test("50 retorna em 3004 e repete em 3005/3006; Virada usa edição, sem lacunas",()=>{
  const draws=[
    row(2995,"2026-04-14"),...Array.from({length:8},(_,i)=>row(2996+i,"2026-04-"+String(15+i).padStart(2,"0"),lose)),
    row(3004,"2026-05-05"),row(3005,"2026-05-07"),row(3006,"2026-05-09")
  ];
  const t=buildTrajectory(draws,50);
  assert.deepEqual(t.intervals.map(e=>e.distance),[9,1,1]);assert.deepEqual(t.intervals.map(e=>e.misses),[8,0,0]);
  const annual=buildTrajectory([row(1140,"2009-12-31"),row(1245,"2010-12-31"),row(1350,"2011-12-31",lose),row(1665,"2014-12-31")],50,"virada");
  assert.deepEqual(annual.intervals.map(e=>e.distance),[1]);assert.equal(annual.entries.at(-1).gapBefore,true);
});
test("interface seleciona dezena, restringe ao marco e navega concurso a concurso",()=>{
  const nodes=new Map(),root={innerHTML:"",querySelector(sel){if(!nodes.has(sel))nodes.set(sel,{innerHTML:"",textContent:"",value:sel==="#persist-order"?"longest":"",open:false,scrollIntoView(){}});return nodes.get(sel);}};
  const r=[row(2435,"2021-12-07"),row(2436,"2021-12-09"),row(2437,"2021-12-11",lose),row(2438,"2021-12-14")];
  const el=id=>root.querySelector("#"+id);
  const change=(id,value)=>{el(id).value=value;root.onchange({target:{id,value}});};
  const click=(selector,dataset={})=>root.onclick({target:{closest:s=>s===selector?{dataset}:null}});
  renderPersistence(root,r,"all");change("persist-period","paulista");change("persist-number","50");
  assert.match(el("persistence-context").textContent,/3 concursos/);
  let html=el("persistence-trajectory").innerHTML;
  assert.match(html,/Trajetória da dezena 50/);assert.match(html,/trace-row-2436/);assert.match(html,/trace-row-2437/);assert.match(html,/trace-row-2438/);assert.doesNotMatch(html,/trace-row-2435/);
  assert.match(html,/2 · 1 sem sair/);
  change("trace-mode","hits");html=el("persistence-trajectory").innerHTML;assert.doesNotMatch(html,/trace-row-2437/);
  el("trace-jump").value="2437";click("#trace-jump-button");
  assert.match(el("persistence-trajectory").innerHTML,/trace-row-2437" class="trajectory-focus/);
  renderPersistence(root,r.slice(2),"all");
  assert.doesNotMatch(el("persistence-trajectory").innerHTML,/trace-row-2436/);
});
