import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseOrderArchive,orderForRow,fetchOrderArchive,validOrder} from "../src/order-data.mjs";
import {buildOrderAnalysis,colorIndex,sameColorReference,nearReference,positionPeaks,rankPosition,sortOccurrences,renderDrawOrder} from "../src/extraction-order.mjs";
const rec=(i,drawDate,drawOrder,source="caixa")=>({contestNumber:i,drawDate,drawOrder,source});
const row=r=>[r.contestNumber,r.drawDate,...r.drawOrder.slice().sort((a,b)=>a-b),0,0,0];
const x=rec(2436,"2021-12-09",[1,11,2,12,30,31]),y=rec(2437,"2021-12-11",[1,2,11,12,30,31],"asloterias");
const z=rec(2439,"2021-12-16",[1,11,2,12,30,31]);
const map=new Map([x,y,z].map(r=>[r.contestNumber,r]));
test("arquivo complementar valida datas, seis dezenas, fontes e unicidade",async()=>{
  const txt=[x,y,z].map(JSON.stringify).join("\n");
  assert.equal(parseOrderArchive(txt).size,3);
  assert.throws(()=>parseOrderArchive(txt+"\n"+JSON.stringify(x)));
  assert.throws(()=>parseOrderArchive(JSON.stringify({...x,drawOrder:[1,1,2,3,4,5]})));
  assert.equal(validOrder({...x,drawDate:"2024-02-30"}),false);
  assert.equal(validOrder({...x,source:"desconhecida"}),false);
  assert.deepEqual(orderForRow(row(x),map).drawOrder,x.drawOrder);
  assert.equal(orderForRow([...row(x).slice(0,2),1,2,3,4,5,6,0,0,0],map),null);
  assert.equal(orderForRow([x.contestNumber,"2021-12-10",...row(x).slice(2)],map),null);
  assert.equal((await fetchOrderArchive({fetchImpl:async()=>({ok:true,text:async()=>txt})})).size,3);
  await assert.rejects(fetchOrderArchive({fetchImpl:async()=>({ok:false,status:404})}));
});
test("ordem de extração e cor: posições, transições, composição e lacunas",()=>{
  const m=buildOrderAnalysis([row(x),row(y),row(z)],map);
  assert.equal(m.N,3);assert.equal(m.total,15);assert.equal(m.positions[1][0],3);
  assert.equal(m.colorPositions[1][0],3);assert.equal(m.transitions[1][1],2);
  assert.equal(m.sameColor,4);assert.equal(m.composition[3],3);
  assert.equal(m.comparisons,1);assert.equal(m.repeatedPosition,4);assert.equal(m.repeatedColorPosition,4);
  assert.equal(m.verified,2);
  const only=buildOrderAnalysis([row(x),row(y),row(z)],map,{verifiedOnly:true});
  assert.equal(only.N,2);assert.equal(only.comparisons,0);
  assert.equal(colorIndex(60),0);assert.equal(colorIndex(51),1);
  assert.equal(sameColorReference,5/59);assert.equal(nearReference(1),1/30);
});
test("não recupera concursos fora do recorte global; sinaliza dados faltantes ou incompatíveis",()=>{
  const missing=[2438,"2021-12-14",1,2,3,4,5,6,0,0,0],conflict=[2437,"2021-12-11",1,2,3,4,5,6,0,0,0];
  const m=buildOrderAnalysis([row(x),conflict,missing],map);
  assert.equal(m.N,1);assert.equal(m.missing,1);assert.equal(m.conflicts,1);
  assert.equal(buildOrderAnalysis([row(y)],map,{from:2438}).N,0);
});
test("snapshot preserva os 3.099 concursos iniciais, conferências e data da Virada corrigida",()=>{
  const all=parseOrderArchive(readFileSync(new URL("../dados/draw-orders.jsonl",import.meta.url),"utf8"));
  // O arquivo cresce e as ordens pendentes podem ser corrigidas pela CAIXA.
  assert.ok(all.size>=3099);
  assert.deepEqual([...all.keys()].filter(n=>n<=3099),Array.from({length:3099},(_,i)=>i+1));
  assert.deepEqual(all.get(1140).drawOrder,[49,58,40,46,10,27]);
  assert.equal(all.get(2955).drawDate,"2026-01-01");
  assert.ok([...all.values()].filter(r=>r.source==="caixa").length>=4);
  const m=buildOrderAnalysis([...all.values()].filter(r=>r.contestNumber<=3099).map(row),all);
  assert.equal(m.N,664);assert.equal(m.total,3320);
  assert.equal(m.transitions.flat().reduce((a,b)=>a+b,0),m.total);
});
test("interface exibe resultados na ordem, procedência e controles de recorte",()=>{
  const parts=new Map(),handlers={};
  const root={innerHTML:"",querySelector(sel){if(!parts.has(sel))parts.set(sel,{textContent:"",innerHTML:""});return parts.get(sel);},addEventListener(k,f){handlers[k]=f;}};
  renderDrawOrder(root,[row(x),row(y)],map);
  assert.match(root.innerHTML,/Ordem e dinâmica de extração/);
  assert.match(parts.get(".extraction-coverage").textContent,/2 de 2 concursos/);
  assert.match(parts.get(".extraction-analysis").innerHTML,/Cores por posição/);
  assert.match(parts.get(".extraction-results").innerHTML,/As Loterias/);
  handlers.change({target:{id:"extraction-source",value:"caixa"}});
  assert.doesNotMatch(parts.get(".extraction-results").innerHTML,/As Loterias/);
});

test("rankings por posição e todas as extrações: maiores primeiro, empates e zeros",()=>{
  const m=buildOrderAnalysis([row(x),row(y),row(z)],map);
  const first=rankPosition(m.positions,0,{start:1});
  assert.equal(first.length,60);
  assert.deepEqual(first[0],{id:1,count:3,rank:1});
  assert.equal(first[1].rank,2);
  assert.equal(first[1].count,0);
  assert.equal(first.at(-1).rank,2);
  const second=rankPosition(m.positions,1,{start:1});
  assert.deepEqual(second.slice(0,2),[{id:11,count:2,rank:1},{id:2,count:1,rank:2}]);
  const allNumbers=rankPosition(m.positions,"all",{start:1});
  assert.equal(allNumbers.reduce((sum,r)=>sum+r.count,0),m.N*6);
  assert.deepEqual(allNumbers.slice(0,6).map(r=>r.rank),[1,1,1,1,1,1]);
  const allColors=rankPosition(m.colorPositions,"all");
  assert.equal(allColors.length,10);
  assert.equal(allColors.reduce((sum,r)=>sum+r.count,0),m.N*6);
  assert.equal(allColors[0].id,1);
  for(const list of [first,second,allNumbers,allColors])assert.ok(list.every((r,i)=>!i||list[i-1].count>=r.count));
});
test("consulta de ocorrências: ordem por data decrescente por padrão, opção inversa e preservação da base",()=>{
  const entries=[{row:[3,"2000-01-01"]},{row:[1,"1996-03-11"]},{row:[3099,"2026-12-26"]},{row:[3100,"2026-12-26"]}];
  assert.deepEqual(sortOccurrences(entries).map(e=>e.row[0]),[3100,3099,3,1]);
  assert.deepEqual(sortOccurrences(entries,"oldest").map(e=>e.row[0]),[1,3,3099,3100]);
  assert.deepEqual(entries.map(e=>e.row[0]),[3,1,3099,3100]);
});
test("interface compacta, recorte integral padrão, posição selecionável e ordenação da consulta",()=>{
  const old=rec(1,"1996-03-11",[1,2,3,4,5,6]);
  const latest=rec(3100,"2026-12-26",[2,1,3,4,5,6]);
  const records=new Map([old,latest].map(r=>[r.contestNumber,r]));
  const parts=new Map(),handlers={};
  const root={innerHTML:"",querySelector(sel){if(!parts.has(sel))parts.set(sel,{textContent:"",innerHTML:""});return parts.get(sel);},addEventListener(k,f){handlers[k]=f;}};
  renderDrawOrder(root,[row(latest),row(old)],records);
  const analysis=parts.get(".extraction-analysis"),results=parts.get(".extraction-results");
  assert.match(root.innerHTML,/<details class="lab-method extraction-fold"><summary>/);
  assert.match(root.innerHTML,/<details class="lab-method extraction-history"><summary>/);
  assert.match(root.innerHTML,/<select id="extraction-from"><option value="1">/);
  assert.doesNotMatch(analysis.innerHTML,/<details[^>]* open(?:[ >])/);
  assert.match(analysis.innerHTML,/Matrizes completas de cores e dezenas/);
  assert.match(analysis.innerHTML,/Na 1ª extração/);
  assert.ok(results.innerHTML.indexOf("26/12/2026")<results.innerHTML.indexOf("11/03/1996"));
  handlers.change({target:{id:"extraction-position",value:"5"}});
  assert.match(analysis.innerHTML,/Na 6ª extração/);
  handlers.change({target:{id:"extraction-position",value:"all"}});
  assert.match(analysis.innerHTML,/Todas as seis posições/);
  handlers.change({target:{id:"extraction-history-order",value:"oldest"}});
  assert.ok(results.innerHTML.indexOf("11/03/1996")<results.innerHTML.indexOf("26/12/2026"));
  handlers.change({target:{id:"extraction-from",value:"2436"}});
  assert.doesNotMatch(results.innerHTML,/11\/03\/1996/);
});
test("a seção complementar permanece entre Persistência e Lua",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  const position=id=>html.indexOf('id="'+id+'"');
  assert.ok(position("p-persistence")<position("p-order"));
  assert.ok(position("p-order")<position("p-lunar"));
  assert.ok(position("p-lunar")<position("p-sky"));
});

test("matriz destaca máximos de linha e coluna, inclusive empates, sem pintar zeros",()=>{
  const counts=[[100,100,100,100,100,100],[4,4,0,2,0,0],[1,4,5,0,0,0],[0,0,0,0,0,0],[4,2,5,3,0,0]];
  const marks=positionPeaks(counts,[1,2,3,4]);
  assert.deepEqual(marks[0][0],{rowPeak:true,columnPeak:true});
  assert.deepEqual(marks[0][1],{rowPeak:true,columnPeak:true});
  assert.deepEqual(marks[0][3],{rowPeak:false,columnPeak:false});
  assert.deepEqual(marks[1][1],{rowPeak:false,columnPeak:true});
  assert.deepEqual(marks[1][2],{rowPeak:true,columnPeak:true});
  assert.deepEqual(marks[3][0],{rowPeak:false,columnPeak:true});
  assert.deepEqual(marks[3][2],{rowPeak:true,columnPeak:true});
  assert.ok(marks[2].every(c=>!c.rowPeak&&!c.columnPeak));
  assert.ok(marks.every(r=>!r[4].rowPeak&&!r[4].columnPeak));
});
test("interface sinaliza máximos nas duas matrizes e mantém as seis posições",()=>{
  const parts=new Map(),handlers={};
  const root={innerHTML:"",querySelector(sel){if(!parts.has(sel))parts.set(sel,{textContent:"",innerHTML:""});return parts.get(sel);},addEventListener(k,f){handlers[k]=f;}};
  renderDrawOrder(root,[row(x),row(y),row(z)],map);
  const html=parts.get(".extraction-analysis").innerHTML;
  assert.equal((html.match(/extraction-table extraction-position-matrix/g)||[]).length,2);
  assert.match(html,/Maior frequência da dezena ou cor/);
  assert.match(html,/Maior frequência da posição/);
  assert.match(html,/class="num extraction-row-peak extraction-column-peak"/);
  assert.doesNotMatch(html,/<td class="num extraction-[^"]*peak[^"]*"[^>]*>0</);
  handlers.change({target:{id:"extraction-source",value:"caixa"}});
  const filtered=parts.get(".extraction-analysis").innerHTML;
  assert.match(filtered,/class="num extraction-row-peak extraction-column-peak"[^>]*>2/);
});

test("ícone original ao lado do título, antes e depois de carregar dados",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  const header=/<div class="extraction-heading"><h3>Ordem e dinâmica de extração<\/h3><img class="extraction-heading-icon" src="\.\/assets\/arco-iris-bau\.webp"[^>]*alt=""[^>]*><\/div>/;
  assert.match(html,header);
  const parts=new Map();
  const root={innerHTML:"",querySelector(sel){if(!parts.has(sel))parts.set(sel,{textContent:"",innerHTML:""});return parts.get(sel);},addEventListener(){}};
  renderDrawOrder(root,[row(x),row(y)],map);
  assert.match(root.innerHTML,header);
  const icon=readFileSync(new URL("../assets/arco-iris-bau.webp",import.meta.url));
  assert.equal(icon.toString("ascii",0,4),"RIFF");
  assert.equal(icon.toString("ascii",8,12),"WEBP");
});
