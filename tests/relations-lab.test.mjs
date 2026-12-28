import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {choose,TOTAL,PAIR_P,TRIPLE_P,overlapReference,seedRandom,randomDraw,scoped,adjacent,network,focalEdges,hypergroups,johnson,maxima,nullExperiment,diagnostics} from "../src/relations-model.mjs";
import {MODEL_IDS,normalize,ranking,score,runModels,evaluateRecord} from "../src/relations-forecast.mjs";
import {renderRelationsLab} from "../src/relations-lab.mjs";
const r=(n,d,a)=>[n,d,...a,0,0,0];
const a=[1,2,3,4,5,6],b=[1,2,3,4,5,7],c=[1,2,3,4,8,9];
const rows=[r(2800,"2025-01-01",a),r(2801,"2025-01-02",b),r(2803,"2025-01-04",c),r(2804,"2025-01-05",a)];
const near=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<t,`${x} != ${y}`);
const generated=(n=160)=>{const rng=seedRandom(7);return Array.from({length:n},(_,i)=>r(2800+i,"2025-01-02",randomDraw(rng).map(x=>x+1)));};
test("referências exatas de sextetos e hipergeométrica",()=>{
 assert.equal(TOTAL,50063860);assert.equal(choose(60,2),1770);assert.equal(choose(60,3),34220);
 near(PAIR_P,choose(6,2)/choose(60,2));near(TRIPLE_P,choose(6,3)/choose(60,3));
 for(const k of [6,10]){let p=Array.from({length:7},(_,h)=>overlapReference(k,h));near(p.reduce((x,y)=>x+y),1);near(p.reduce((x,y,i)=>x+y*i,0),k/10);}
});
test("rede: pares, transições contíguas, origem e destino, metade temporal e hipergrafo",()=>{
 const n=network(rows);assert.equal(n.n,4);assert.equal(n.transitions,2);assert.equal(n.counts[0],4);
 assert.equal(n.co.reduce((x,y)=>x+y,0),4*30);assert.equal(n.co[1],4);assert.equal(n.trans.reduce((x,y)=>x+y,0),2*36);
 const e=focalEdges(n,1,"co").find(e=>e.y===2);assert.equal(e.count,4);near(e.expected,4*PAIR_P);assert.equal(e.first,1);assert.equal(e.last,1);
 const t=focalEdges(n,6,"trans").find(e=>e.y===7);assert.equal(t.count,1);assert.equal(t.den,1);
 for(const k of [3,4,5,6]){const g=hypergroups(n,k);assert.equal(g.reduce((s,x)=>s+x.count,0),4*choose(6,k));assert.ok(hypergroups(n,k,1).every(x=>x.nums.includes(1)));}
 assert.equal(hypergroups(n,4).find(x=>x.nums.join()==="1,2,3,4").count,4);
 assert.equal(n.communities.flat().length,60);
});
test("não atravessa lacunas, modalidade excluída ou fase histórica",()=>{
 assert.equal(adjacent(rows[1],rows[2],"all"),false);
 assert.equal(adjacent(r(1139,"2009-12-29",a),r(1140,"2009-12-31",b),"all"),false);
 const special=[r(2800,"2024-12-31",a),r(2801,"2025-01-02",b),r(2950,"2025-12-31",c)];
 assert.equal(scoped(special,"virada").length,2);assert.equal(scoped(special,"regular").length,1);
 assert.equal(adjacent(scoped(special,"virada")[0],scoped(special,"virada")[1],"virada"),true);
});
test("Johnson: todas as cascas particionam o universo e guardam concursos",()=>{
 const bins=johnson(rows,a);assert.equal(bins.reduce((t,b)=>t+b.possible,0),TOTAL);
 assert.equal(bins.reduce((t,b)=>t+b.count,0),4);near(bins.reduce((t,b)=>t+b.expected,0),4);
 assert.deepEqual(bins.slice(0,3).map(b=>b.count),[2,1,1]);assert.deepEqual(bins[0].rows.map(r=>r[0]),[2804,2800]);
 assert.equal(johnson(rows,[1,1,2,3,4,5]),null);
});
test("simulação uniforme reproduzível e recordes calculados corretamente",()=>{
 assert.deepEqual(maxima(network(rows).a),{pair:4,trio:4});assert.deepEqual(nullExperiment(12,5,17),nullExperiment(12,5,17));
 const rng=seedRandom(4);for(let i=0;i<100;i++){let a=randomDraw(rng);assert.equal(new Set(a).size,6);assert.ok(a.every(x=>x>=0&&x<60));}
});
test("diagnósticos: censura de lacunas, amostras pequenas e covariância sem reposição",()=>{
 const d=diagnostics(network(rows),"all",6);assert.equal(d.segment,2);assert.equal(d.coded,null);assert.equal(d.spectrum.length,0);assert.equal(d.change.length,0);assert.equal(d.risk[0].atRisk,1);assert.equal(d.risk[0].events,0);
 near(d.cov[0],0);near(d.cov[5*60+5],.25);near(d.idealEigen,.09*60/59);
 const dd=diagnostics(network(generated()),"all",1);assert.ok(dd.entropy<=dd.uniformEntropy+1e-12);assert.equal(dd.segment,160);assert.equal(dd.spectrum.length,80);assert.ok(Number.isFinite(dd.coded));
});
test("dez modelos: probabilidades marginais coerentes, referência e ausência de dados futuros",()=>{
 const history=generated(),m=runModels(history,"all",.7);assert.equal(MODEL_IDS.length,10);assert.equal(m.cut,112);assert.equal(m.evaluated,48);
 for(const id of MODEL_IDS){const p=m.next[id];near(p.reduce((x,y)=>x+y,0),6);assert.ok(p.every(x=>x>0&&x<1));assert.equal(m.results[id].n,48);assert.equal(m.results[id].hist6.reduce((a,b)=>a+b),48);assert.equal(m.results[id].bins.reduce((a,b)=>a+b.n,0),48*60);}
 near(m.results.uniform.brier/m.evaluated,.09);assert.equal(runModels(history.slice(0,59)),null);
 const p=normalize(Array.from({length:60},(_,i)=>i/59));near(p.reduce((a,b)=>a+b),6);
 const prefix=history.slice(0,112),first=runModels(prefix).next,changed=history.slice();changed[112]=r(changed[112][0],changed[112][1],[55,56,57,58,59,60]);
 // Primeira previsão fora da amostra é feita com o estado do prefixo, independentemente do resultado.
 const result=runModels(changed,"all",.7);for(const id of MODEL_IDS){const scores=score(first[id],changed[112].slice(2,8),changed[112][0]);near(result.timeline[0].scores[MODEL_IDS.indexOf(id)],scores.brier);}
 assert.deepEqual(ranking(first.uniform,42),ranking(first.uniform,42));assert.equal(new Set(ranking(first.uniform,42)).size,60);
 assert.equal(evaluateRecord({contest:9999,p:first},history),null);
 assert.equal(Object.keys(evaluateRecord({contest:history[112][0],p:first},history)).length,10);
});
test("Matemática fica em aba independente e Teorias da conspiração preserva Lua, céu e ordem",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8"),app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 assert.match(html,/data-tab="conspiracao"[^>]*>Teorias da conspiração/);assert.match(html,/data-tab="matematica"[^>]*>Matemática/);assert.ok(html.indexOf('id="p-order"')<html.indexOf('id="p-lunar"'));assert.ok(html.indexOf('id="p-lunar"')<html.indexOf('id="p-sky"'));assert.ok(html.indexOf('id="matematica"')<html.indexOf('id="relations-lab"'));assert.ok(html.indexOf('id="p-sky"')<html.indexOf('id="matematica"'));assert.equal((html.match(/id="relations-lab"/g)||[]).length,1);assert.match(html,/id="math-scope"/);
 assert.match(app,/renderRelationsLab\(relations,activeRows,scope.value,rows\)/);assert.match(app,/if\(id==="matematica"\)refreshMathLab\(\)/);assert.match(app,/\$\("math-scope"\)\?\.addEventListener\("change",refreshMathLab\)/);
});
function fakeUI(context=null){
 const nodes=new Map(),buttons=[];
 function parse(html){for(const m of html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)){const node=new Node();node.open=/\bopen\b/.test(m[0]);nodes.set(m[2],node);if(m[1]==="select"){const str=html.slice(m.index,html.indexOf("</select>",m.index));const opt=[...str.matchAll(/<option(?: value="([^"]+)")?([^>]*)>([^<]*)<\/option>/g)];const o=opt.find(x=>x[2].includes("selected"))||opt[0];node.value=o?.[1]||o?.[3]||"";}}
 for(const m of html.matchAll(/data-rel-mode="([^"]+)"/g)){if(!buttons.some(b=>b.dataset.relMode===m[1])){const b=new Node();b.dataset.relMode=m[1];buttons.push(b);}}}
 class Node{constructor(){this.events={};this.dataset={};this.value="";this.textContent="";this.open=false;this.checked=false;}set innerHTML(v){this.html=v;parse(v);}get innerHTML(){return this.html||"";}addEventListener(k,f){this.events[k]=f;}setAttribute(){}getContext(){return context;}querySelector(k){return nodes.get(k.slice(1));}querySelectorAll(){return buttons;}}
 return new Node();
}
test("interface simulada: grafo, hipergrafo, Johnson, diagnósticos, auditoria e recortes",async()=>{
 const root=fakeUI(),history=generated(80),q=id=>root.querySelector("#"+id);renderRelationsLab(root,history,"all",history);
 for(const id of ["p-relations","p-johnson","p-math","p-models"])assert.ok(q(id));
 q("p-relations").open=true;q("p-relations").events.toggle();assert.match(q("rel-network-note").textContent,/80 concursos/);
 for(const mode of ["overview","trans","hyper","co"]){root.querySelectorAll().find(b=>b.dataset.relMode===mode).events.click();assert.match(q("rel-edge-table").innerHTML,/<table/);assert.match(q("rel-edge-table").innerHTML,/class="rel-supplement"/);if(mode==="hyper")assert.match(q("rel-hyper-legend").innerHTML,/data-rel-group/);}
 q("p-johnson").open=true;q("p-johnson").events.toggle();assert.match(q("rel-johnson-output").innerHTML,/Distância/);assert.match(q("rel-johnson-output").innerHTML,/rel-viz-row/);
 q("p-math").open=true;q("p-math").events.toggle();assert.match(q("rel-math-output").innerHTML,/Sobrevivência/);assert.match(q("rel-math-output").innerHTML,/rel-line-chart/);
 q("rel-run-models").events.click();await new Promise(r=>setTimeout(r,100));assert.equal(q("rel-model-status").textContent,"Auditoria concluída.");assert.match(q("rel-model-output").innerHTML,/Uniforme/);assert.match(q("rel-model-output").innerHTML,/rel-diverging/);assert.match(q("rel-next-output").innerHTML,/todas as 60 dezenas/);assert.equal(q("rel-freeze").disabled,false);
 renderRelationsLab(root,[],"all",history);assert.match(q("rel-network-note").textContent,/Nenhum concurso/);assert.equal(q("rel-freeze").disabled,true);
});

import {radialLayout,hyperLayout,compareBars,signedBars,lineChart} from "../src/relations-visuals.mjs";
test("hipergrafo circular mantém membros exatos, nós compartilhados e regiões distintas",()=>{
 const groups=[{nums:[1,2,8]},{nums:[2,8,50]},{nums:[5,8,10,12]}],layout=hyperLayout(groups);
 assert.equal(layout.nodes.length,7);assert.equal(layout.polygons.length,3);
 for(let i=0;i<groups.length;i++)assert.deepEqual(layout.polygons[i].points.map(n=>n.n).sort((a,b)=>a-b),groups[i].nums);
 const common=layout.nodes.find(n=>n.n===8);assert.ok(layout.polygons.every(p=>p.points.includes(common)));
 assert.equal(new Set(layout.polygons.map(p=>p.color)).size,3);
 for(const n of radialLayout([1,2,3,4]))near(Math.hypot(n.x-310,n.y-310),272);
});
test("gráficos exibem valores, sinal, referência e lacunas sem NaN",()=>{
 const b=compareBars([{id:1,name:"01",value:2,reference:4},{id:2,name:"02",value:null}],{action:"rel-edge",legend:"Real"});
 assert.match(b,/data-rel-edge="1"/);assert.match(b,/width:50%/);assert.match(b,/—/);assert.doesNotMatch(b,/NaN/);
 const s=signedBars([{name:"01",value:-2},{name:"02",value:1}]);assert.match(s,/class="negative"/);assert.match(s,/class="positive"/);
 const c=lineChart([{name:"observado",points:[{x:0,y:.1},{x:1,y:null},{x:2,y:.2}]}],{min:0,max:1});
 assert.match(c,/<svg/);assert.equal((c.match(/<circle/g)||[]).length,2);assert.doesNotMatch(c,/<polyline|NaN/);
});

test("canvas desenha hiperarestas fechadas e seleção destaca grupo com evidência",()=>{
 const calls=[];
 const ctx=Object.fromEntries(["clearRect","beginPath","arc","stroke","fill","fillText","moveTo","lineTo","closePath"].map(k=>[k,(...args)=>calls.push([k,...args])]));
 const root=fakeUI(ctx),history=generated(80),q=id=>root.querySelector("#"+id);
 renderRelationsLab(root,history,"all",history);
 calls.length=0;
 root.querySelectorAll().find(b=>b.dataset.relMode==="hyper").events.click();
 assert.ok(calls.filter(c=>c[0]==="closePath").length>0);
 assert.ok(calls.filter(c=>c[0]==="arc").length>=3);
 root.events.click({target:{closest:()=>({dataset:{relGroup:"0"}})}});
 assert.match(q("rel-hyper-legend").innerHTML,/data-rel-group="0" aria-pressed="true"/);
 assert.match(q("rel-edge-detail").innerHTML,/Região do grupo destacada/);
 root.events.click({target:{closest:()=>({dataset:{relHyperClear:"1"}})}});
 assert.doesNotMatch(q("rel-hyper-legend").innerHTML,/aria-pressed="true"/);
});
