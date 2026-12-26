import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseOrderArchive,orderForRow,fetchOrderArchive,validOrder} from "../src/order-data.mjs";
import {buildOrderAnalysis,colorIndex,sameColorReference,nearReference,renderDrawOrder} from "../src/extraction-order.mjs";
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
