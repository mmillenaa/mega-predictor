import {test} from "node:test";
import assert from "node:assert/strict";
import {buildPatternLab,sumReference,mirrorReference,uniformStatistic,chiSquareTail,simulateUniform,renderPatternLab} from "../src/pattern-lab.mjs";
const r=(i,date,a)=>[i,date,...a,0,0,0];
const rows=[
 r(1,"1996-03-11",[3,10,25,36,51,58]),
 r(2,"1996-03-18",[3,10,25,36,51,59]),
 r(3,"1996-03-25",[1,4,7,15,25,45]),
 r(4,"1996-04-01",[3,4,7,15,25,45]),
 r(1140,"2009-12-31",[1,4,7,15,25,45])
];
test("catálogo completo de pares, trios e progressões, inclusive frequências zero",()=>{
 const m=buildPatternLab(rows);
 assert.equal(m.pairs.length,1770);assert.equal(m.triples.length,34220);assert.equal(m.progressions.length,870);
 assert.equal(m.pairs.find(x=>x.id==="03-10").count,2);
 assert.equal(m.triples.find(x=>x.id==="01-04-07").count,2);
 assert.ok(m.progressions.some(x=>x.id==="01-04-07"&&x.count===2));
 assert.equal(m.pairs.find(x=>x.id==="02-60").count,0);
});
test("quase idênticos em datas diferentes, não duplica combinação de seis dezenas",()=>{
 const m=buildPatternLab(rows);assert.ok(m.almost.some(x=>x.a===0&&x.b===1&&x.size===5));
 assert.equal(m.almost.filter(x=>x.a===2&&x.b===4).length,1);
 assert.equal(m.almost.find(x=>x.a===2&&x.b===4).size,6);
 assert.equal(new Set(m.almost.map(x=>x.a+":"+x.b)).size,m.almost.length);
});
test("simetrias e somas exatas; referência combinatória normalizada",()=>{
 const m=buildPatternLab(rows);
 assert.ok(m.mirrorGroups[3].includes(0));assert.deepEqual(m.mirrorMatches[0],[[3,58],[10,51],[25,36]]);
 assert.equal(m.sumGroups.reduce((a,v)=>a+v.length,0),rows.length);
 assert.ok(Math.abs(sumReference().reduce((a,v)=>a+v,0)-1)<1e-12);
 assert.ok(Math.abs([0,1,2,3].map(mirrorReference).reduce((a,v)=>a+v,0)-1)<1e-12);
});
test("recordes de ausência contam concursos elegíveis, Virada e recorte respeitados",()=>{
 const m=buildPatternLab(rows);const g=m.gaps.find(x=>x.n===3);
 assert.equal(g.length,1);assert.equal(g.prev,1);assert.equal(g.next,3);
 assert.equal(buildPatternLab(rows,"virada").N,1);
 assert.equal(buildPatternLab(rows,"regular").N,4);
 assert.equal(buildPatternLab(rows.slice(2)).N,3);
});
test("referência do teste de uniformidade ajustada e simulação reproduzível",()=>{
 assert.ok(Math.abs(chiSquareTail(93.62450252769712)-.0027544978520255402)<1e-10);
 assert.ok(Math.abs(chiSquareTail(104.83314436885864)-.00022369474157018615)<1e-10);
 assert.equal(uniformStatistic([0,...Array(60).fill(10)],100),0);
 let i=0;assert.ok(Number.isFinite(simulateUniform(5,()=>((i++%60)+.5)/60)));
});
test("interface produz todos os nove blocos; base vazia não causa erro",()=>{
 const root={dataset:{patternLab:"true"},innerHTML:""};
 renderPatternLab(root,rows,"all");
 for(const id of ["uniform","pairs","triples","arith","almost","mirror","sum","gap","sim"])assert.match(root.innerHTML,new RegExp('id="p-'+id+'"'));
 assert.match(root.innerHTML,/pattern-ball/);assert.match(root.innerHTML,/Concurso 1/);
 renderPatternLab(root,[],"all");assert.match(root.innerHTML,/0 concursos/);assert.doesNotMatch(root.innerHTML,/NaN|undefined/);
});

test("gêmeos de quatro: categorias exclusivas e consulta pela barra",()=>{
 const twins=[
  r(1,"1996-03-11",[1,2,3,4,5,6]),
  r(2,"1996-03-18",[1,2,3,4,7,8]),
  r(3,"1996-03-25",[1,2,3,4,5,9]),
  r(4,"1996-04-01",[1,2,3,4,5,6])
 ];
 const m=buildPatternLab(twins);
 assert.deepEqual([4,5,6].map(k=>m.almost.filter(x=>x.size===k).length),[3,2,1]);
 assert.equal(m.almost.length,6);
 assert.deepEqual(m.almost.find(x=>x.a===0&&x.b===1).common,[1,2,3,4]);
 const body={innerHTML:""},root={dataset:{patternLab:"true"},innerHTML:"",contains:()=>true,querySelector:()=>body};
 renderPatternLab(root,twins,"all");
 assert.match(root.innerHTML,/data-p-action="almost-size" data-p-value="4"/);
 root.onclick({target:{closest:()=>({dataset:{pAction:"almost-size",pValue:"4"}})}});
 assert.equal((body.innerHTML.match(/<h4>4 dezenas em comum/g)||[]).length,3);
 assert.doesNotMatch(body.innerHTML,/<h4>[56] dezenas em comum/);
});
