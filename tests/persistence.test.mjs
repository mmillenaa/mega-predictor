import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildPersistence,selectedRuns,orderPersistence,renderPersistence} from "../src/persistence.mjs";
const row=(id,d,a)=>[id,d,...a,0,0,0];
const nums=[1,5,11,25,50,60],without=[1,2,3,4,5,6];
test("persistência conta blocos máximos, interrompe por lacuna, ausência e fim do recorte",()=>{
  const rows=[
    row(1,"1996-03-11",nums),row(2,"1996-03-18",nums),row(3,"1996-03-25",nums),
    row(4,"1996-04-01",without),row(5,"1996-04-08",nums),row(6,"1996-04-15",nums),
    row(8,"1996-04-29",nums),row(9,"1996-05-06",nums)
  ];
  const m=buildPersistence(rows,"all"),n=m.records[10];
  assert.deepEqual(n.counts,{2:2,3:1});assert.equal(n.appearances,7);assert.equal(n.repeats,4);
  assert.equal(n.eligible,5);assert.equal(n.rate,.8);assert.equal(n.longest,3);
  assert.deepEqual(selectedRuns(m,11,"3").map(r=>r.rows.map(x=>x[0])),[[1,2,3]]);
  assert.deepEqual(selectedRuns(m,11,"2").map(r=>r.rows.map(x=>x[0])),[[8,9],[5,6]]);
  assert.equal(selectedRuns(m,11,"5+").length,0);
  assert.equal(orderPersistence(m.records,"number")[10].number,11);
  assert.equal(buildPersistence([]).records[0].rate,null);
});
test("Virada usa edições anuais sucessivas; regular não atravessa a Virada",()=>{
  const rows=[
    row(1139,"2009-12-29",nums),row(1140,"2009-12-31",nums),row(1141,"2010-01-02",nums),
    row(1245,"2010-12-31",nums),row(1350,"2011-12-31",nums),
    row(1665,"2014-12-31",nums)
  ];
  // A fonte usa datas e concursos oficiais para as edições da Virada.
  const v=buildPersistence(rows,"virada").records[10];
  assert.ok(v.runs.some(r=>r.length===3));
  assert.equal(buildPersistence(rows,"regular").records[10].repeatedRuns,0);
});
test("interface oferece tabela das 60 dezenas e exibe os concursos juntos",()=>{
  const nodes=new Map();
  const root={innerHTML:"",querySelector(sel){if(!nodes.has(sel))nodes.set(sel,{innerHTML:"",textContent:"",value:sel==="#persist-order"?"longest":"",scrollIntoView(){}});return nodes.get(sel);}};
  const rows=[row(3028,"2026-07-07",[2,10,11,25,51,56]),row(3029,"2026-07-09",[1,11,24,33,35,59]),row(3030,"2026-07-11",[6,11,25,45,48,58])];
  renderPersistence(root,rows,"all");
  assert.match(root.innerHTML,/Persistência das dezenas/);
  assert.match(root.querySelector("#persistence-table").innerHTML,/60 dezenas/);
  const b={dataset:{persistNumber:"11",persistLength:"3"}};
  root.onclick({target:{closest:s=>s==="[data-persist-length]"?b:null}});
  const evidence=root.querySelector("#persistence-evidence").innerHTML;
  assert.match(evidence,/Dezena 11 · 3 seguidos/);assert.match(evidence,/3\.028/);assert.match(evidence,/3\.030/);
  assert.equal((evidence.match(/class="pattern-ball is-hit">11/g)||[]).length,3);
  renderPersistence(root,rows.slice(1),"all");
  assert.match(root.querySelector("#persistence-evidence").innerHTML,/Nenhuma sequência corresponde/);
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.ok(html.indexOf('id="p-magnet"')<html.indexOf('id="p-persistence"')&&html.indexOf('id="p-persistence"')<html.indexOf('id="p-lunar"'));
  assert.match(html,/<a href="#p-persistence">Persistência<\/a>/);
});
