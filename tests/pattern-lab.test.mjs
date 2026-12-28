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

test("coincidências exatas 0–6: totais exclusivos, atualização e recorte",()=>{
 const sample=[r(1,"2009-12-20",[1,2,3,4,5,6])];
 // Um concurso com cada tamanho de interseção com o primeiro, inclusive 0 e 6.
 for(let k=0;k<=6;k++)sample.push(r(k+2,k===3?"2009-12-31":k>3?"2010-01-02":"2009-12-21",[
  ...Array.from({length:k},(_,n)=>n+1),...Array.from({length:6-k},(_,n)=>10+n+k*6)
 ].sort((a,b)=>a-b)));
 const brute=selected=>{
  const counts=Array(7).fill(0);
  for(let i=0;i<selected.length;i++)for(let j=0;j<i;j++){
   const shared=selected[i].slice(2,8).filter(n=>selected[j].slice(2,8).includes(n)).length;
   counts[shared]++;
  }
  return counts;
 };
 const model=buildPatternLab(sample);
 assert.deepEqual(model.overlapCounts,brute(sample));
 assert.ok(model.overlapCounts.every(n=>n>0));
 assert.equal(model.overlapCounts.reduce((a,b)=>a+b,0),28);
 assert.equal(model.almost.length,model.overlapCounts.slice(4).reduce((a,b)=>a+b,0));
 assert.deepEqual(buildPatternLab(sample.slice(0,4)).overlapCounts,brute(sample.slice(0,4)));
 assert.deepEqual(buildPatternLab(sample,"regular").overlapCounts,brute(sample.filter(row=>row[0]!==5)));
 assert.deepEqual(buildPatternLab(sample,"virada").overlapCounts,Array(7).fill(0));
 assert.deepEqual(buildPatternLab([]).overlapCounts,Array(7).fill(0));
});

test("participação histórica por concurso: categorias exatas independentes e contagem única",()=>{
 const sample=[r(1,"1996-03-11",[1,2,3,4,5,6]),r(2,"1996-03-18",[1,2,3,7,8,9]),r(3,"1996-03-25",[1,4,10,11,12,13]),r(4,"1996-04-01",[21,22,23,24,25,26]),r(5,"1996-04-08",[1,2,3,7,14,15])];
 const check=(model)=>{
  const selected=model.rows;
  const exact=selected.map((a,i)=>{
   const counts=Array(7).fill(0);
   for(let j=0;j<selected.length;j++)if(i!==j)counts[a.slice(2,8).filter(n=>selected[j].slice(2,8).includes(n)).length]++;
   return counts;
  });
  assert.deepEqual(model.overlapPartnersByContest,exact);
  assert.deepEqual(model.overlapContestCounts,Array.from({length:7},(_,k)=>exact.filter(c=>c[k]>0).length));
  assert.deepEqual(model.overlapCounts,Array.from({length:7},(_,k)=>exact.reduce((s,c)=>s+c[k],0)/2));
  assert.equal(model.isolatedContestCount,exact.filter(c=>!c.slice(1).some(n=>n>0)).length);
  const maximum=Array(7).fill(0);
  for(const c of exact){const k=c.findLastIndex(n=>n>0);if(k>=0)maximum[k]++;}
  assert.deepEqual(model.maxOverlapCounts,maximum);
  assert.equal(model.maxOverlapCounts.reduce((a,b)=>a+b,0),selected.length>=2?selected.length:0);
 };
 const model=buildPatternLab(sample);
 check(model);
 check(buildPatternLab(sample.slice(0,4)));
 check(buildPatternLab(sample.slice(0,1)));
 check(buildPatternLab([]));
 const twins=[...sample,r(6,"1996-04-15",[1,2,3,4,5,6]),r(7,"1996-04-22",[1,2,3,4,5,60]),r(1140,"2009-12-31",[1,2,3,4,56,58])];
 for(const scope of ["all","regular","virada"])check(buildPatternLab(twins,scope));
 assert.equal(model.overlapPartnersByContest[0][3],2);
 assert.equal(model.overlapContestCounts[3],3);
 assert.equal(model.isolatedContestCount,1);
});

test("nota de concursos distintos: texto após os detalhes e percentuais sobre o recorte",()=>{
 const sample=[r(1,"1996-03-11",[1,2,3,4,5,6]),r(2,"1996-03-18",[1,2,3,7,8,9]),r(3,"1996-03-25",[1,4,10,11,12,13]),r(4,"1996-04-01",[21,22,23,24,25,26])];
 const root={dataset:{patternLab:"true"},innerHTML:""};
 renderPatternLab(root,sample,"all");
 const summary=()=>root.innerHTML.split('id="p-almost-small-note">')[1].split("</p>")[0];
 const section=()=>root.innerHTML.split('id="p-almost"')[1].split("</section>")[0];
 assert.match(summary(),/3 dezenas: 2 concursos \(50,00%\)/);
 assert.match(summary(),/2 dezenas: 2 concursos \(50,00%\)/);
 assert.match(summary(),/1 dezena: 2 concursos \(50,00%\)/);
 assert.match(summary(),/Sem nenhuma dezena em comum com qualquer outro concurso do recorte: 1 concurso \(25,00%\)/);
 for(const k of [4,5,6])assert.match(summary(),new RegExp(k+" dezenas: 0 concursos \\(0,00%\\)"));
 assert.match(summary(),/percentuais não somam 100%/);
 assert.match(section(),/As barras e detalhes mostram pares de concursos/);
 assert.ok(section().indexOf('data-p-action="almost-page"')<section().indexOf('id="p-almost-small-note"'));
 assert.doesNotMatch(section().split('<details class="lab-method" id="p-almost-max-detail">')[0],/<table/);
 assert.doesNotMatch(section(),/data-p-action="almost-size" data-p-value="[123]"/);
 renderPatternLab(root,sample.slice(0,2),"all");
 assert.match(summary(),/3 dezenas: 2 concursos \(100,00%\)/);
 renderPatternLab(root,[],"all");
 assert.match(summary(),/pelo menos dois concursos/);
 assert.doesNotMatch(summary(),/NaN|Infinity|100%/);
});

test("distribuição exclusiva da maior coincidência: tabela expansível, 100% e pares preservados",()=>{
 const sample=[
  r(1,"1996-03-11",[1,2,3,4,5,6]),
  r(2,"1996-03-18",[1,2,3,4,5,7]),
  r(3,"1996-03-25",[1,2,3,8,9,10]),
  r(4,"1996-04-01",[21,22,23,24,25,26]),
  r(5,"1996-04-08",[21,22,23,24,27,28]),
  r(6,"1996-04-15",[40,41,42,43,44,45])
 ];
 const m=buildPatternLab(sample);
 assert.deepEqual(m.maxOverlapCounts,[1,0,0,1,2,2,0]);
 assert.equal(m.overlapCounts[3],2);
 assert.equal(m.overlapContestCounts[3],3);
 assert.equal(m.overlapCounts[4],1);
 assert.equal(m.overlapCounts[5],1);
 const root={dataset:{patternLab:"true"},innerHTML:""};
 renderPatternLab(root,sample);
 const details=()=>root.innerHTML.split('<details class="lab-method" id="p-almost-max-detail">')[1].split("</details>")[0];
 assert.match(details(),/<summary>Maior coincidência por concurso/);
 assert.match(details(),/<th scope="row">5 dezenas<\/th><td class="num">2<\/td>/);
 assert.match(details(),/<th scope="row">3 dezenas<\/th><td class="num">1<\/td>/);
 assert.match(details(),/<th scope="row">Total<\/th><td class="num">6<\/td><td class="num">100%/);
 const percents=[...details().split("<tfoot>")[0].matchAll(/<td class="num">(\d+,\d+)%<\/td>/g)];
 assert.equal(percents.length,7);
 assert.equal(percents.reduce((sum,m)=>sum+Math.round(Number(m[1].replace(",", "."))*10000),0),1000000);
 assert.match(root.innerHTML,/id="p-almost-small-note"/);
 assert.match(root.innerHTML,/data-p-action="almost-size" data-p-value="4"/);
 assert.doesNotMatch(root.innerHTML,/<details[^>]*id="p-almost-max-detail"[^>]* open/);
 renderPatternLab(root,sample.slice(0,1));
 assert.match(details(),/pelo menos dois concursos/);
 assert.doesNotMatch(details(),/100%|<table/);
});
