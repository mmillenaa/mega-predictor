import test from "node:test";
import assert from "node:assert/strict";
import {parseCaixaOrder,requestCaixa,syncOrders} from "../scripts/sync-draw-orders.mjs";
const payload=(numero,order=["41","05","04","52","30","33"],date="11/03/1996")=>({numero,dataApuracao:date,dezenasSorteadasOrdemSorteio:order,listaDezenas:order.slice().sort(),localSorteio:"Auditório",nomeMunicipioUFSorteio:"Brasília, DF"});
const record=n=>parseCaixaOrder(payload(n),n);
test("formato da CAIXA mantém ordem real e rejeita inconsistência",()=>{
  const r=parseCaixaOrder(payload(1),1);
  assert.deepEqual(r.drawOrder,[41,5,4,52,30,33]);
  assert.equal(r.drawDate,"1996-03-11");assert.equal(r.local,"Auditório");
  assert.throws(()=>parseCaixaOrder(payload(2),1));
  assert.throws(()=>parseCaixaOrder({...payload(1),listaDezenas:["01","02","03","04","05","06"]},1));
  assert.throws(()=>parseCaixaOrder({...payload(1),dezenasSorteadasOrdemSorteio:null},1));
});
test("retries e consulta de concurso específico",async()=>{
  let calls=0;
  const r=await requestCaixa(1,{wait:async()=>{},fetchImpl:async url=>{assert.match(url,/megasena\/1$/);calls++;return calls===1?{ok:false,status:503}:{ok:true,json:async()=>payload(1)};}});
  assert.equal(calls,2);assert.equal(r.contestNumber,1);
});
test("sincronização acrescenta novos concursos e prioriza conferência do recorte recente",async()=>{
  const initial=new Map([1,1140,2436].map(n=>[n,{...record(n),source:"asloterias"}]));
  const calls=[];
  const a=await syncOrders(initial,{verifyBatch:1,wait:async()=>{},log(){},warn(){},request:async n=>{calls.push(n);return record(n??2438);}});
  assert.deepEqual(calls,[undefined,2437,2436]);
  assert.equal(a.orders.get(2438).source,"caixa");assert.equal(a.orders.get(2436).source,"caixa");
  assert.equal(a.orders.get(1).source,"asloterias");assert.equal(a.changed,3);assert.equal(initial.size,3);
});
test("falhas e recuos não descartam ordens ou saltam novos concursos",async()=>{
  const initial=new Map([[1,record(1)]]);
  const result=await syncOrders(initial,{verifyBatch:0,wait:async()=>{},warn(){},request:async n=>{if(n===2)throw Error("rede");return record(3);}});
  assert.equal(result.orders.size,1);
  await assert.rejects(syncOrders(new Map([[2,record(2)]]),{request:async()=>record(1)}));
});
test("conflitos de conjunto ou data não sobrescrevem o registro existente",async()=>{
  const r={...record(1),source:"asloterias"},initial=new Map([[1,r]]);let warning="";
  const res=await syncOrders(initial,{verifyBatch:1,wait:async()=>{},warn:s=>warning=s,request:async()=>parseCaixaOrder(payload(1,["01","02","03","04","05","06"]))});
  assert.equal(res.changed,0);assert.equal(res.orders.get(1),r);assert.match(warning,/Conflito/);
});

import {splitCsv,parseSecondaryCsv,auditSecondary,syncSecondary,syncWithFallback,SECONDARY_URL,requestSecondary} from "../scripts/sync-draw-orders.mjs";
const csvHeader="concurso,data_sorteio,dezenas,ordem_sorteio,local_sorteio,municipio_uf_sorteio,observacao,fonte,provisorio";
const csvRow=(n,ord="41 05 04 52 30 33",d="1996-03-11",provisorio="0")=>n+","+d+",04 05 30 33 41 52,"+ord+",Auditório,\"Brasília, DF\",\"observação com \"\"aspas\"\"\",caixa,"+provisorio;
const csvInput=(...rows)=>[csvHeader,...rows].join("\r\n")+"\r\n";
test("CSV de contingência: respeita campos entre aspas e distingue fonte intermediada",async()=>{
  const feed=parseSecondaryCsv(csvInput(csvRow(1),csvRow(2,"", "1996-03-18"),csvRow(3,"41 05 04 52 30 33","1996-03-25","1")));
  assert.equal(feed.latest,3);assert.equal(feed.records.size,1);assert.equal(feed.missingOrder,1);assert.equal(feed.provisional,1);
  assert.equal(feed.records.get(1).municipality,"Brasília, DF");
  assert.equal(feed.records.get(1).reportedSource,"caixa");
  assert.equal(feed.records.get(1).source,"resultadoloteriahoje");
  assert.deepEqual(feed.records.get(1).drawOrder,[41,5,4,52,30,33]);
  assert.deepEqual(splitCsv('a,b\r\n"linha\nseguinte","a""b"\r\n'),[["a","b"],["linha\nseguinte",'a"b']]);
  assert.throws(()=>parseSecondaryCsv(csvInput(csvRow(1),csvRow(1))));
  assert.throws(()=>parseSecondaryCsv("concurso,dezenas\n1,1 2 3 4 5 6"));
  const r=await requestSecondary({fetchImpl:async url=>{assert.equal(url,SECONDARY_URL);return {ok:true,text:async()=>csvInput(csvRow(1))};}});
  assert.equal(r.records.size,1);
});
test("auditoria compara ordens e não sobrescreve registros conhecidos",()=>{
  const official=record(1),existing=new Map([[1,official]]);
  const feed=parseSecondaryCsv(csvInput(csvRow(1),csvRow(2,"41 05 04 52 30 33","1996-03-18")));
  assert.equal(auditSecondary(existing,feed.records).exact,1);
  const result=syncSecondary(existing,feed,{log(){},warn(){}});
  assert.equal(result.changed,1);
  assert.equal(result.orders.get(1),official);assert.equal(result.orders.get(2).source,"resultadoloteriahoje");
  const mismatch=parseSecondaryCsv(csvInput(csvRow(1,"05 41 04 52 30 33"),csvRow(2,"41 05 04 52 30 33","1996-03-18")));
  assert.equal(auditSecondary(existing,mismatch.records).differentOrder,1);
  const refused=syncSecondary(existing,mismatch,{log(){},warn(){}});
  assert.equal(refused.changed,0);assert.equal(refused.orders.size,1);
});
test("contingência só inclui novos concursos consecutivos e preserva ordens anteriores",()=>{
  const existing=new Map([[1,record(1)]]);
  const feed=parseSecondaryCsv(csvInput(csvRow(1),csvRow(3,"41 05 04 52 30 33","1996-03-25")));
  assert.equal(syncSecondary(existing,feed,{warn(){},log(){}}).changed,0);
});
test("HTTP 403 aciona fonte pública sem converter a procedência em CAIXA",async()=>{
  const existing=new Map([[1,record(1)]]);let calls=0;
  await assert.rejects(requestCaixa(1,{attempts:3,wait:async()=>{},fetchImpl:async()=>{calls++;return {ok:false,status:403};}}));
  assert.equal(calls,1);
  const result=await syncWithFallback(existing,{official:async()=>{throw Error("HTTP 403");},secondary:async()=>parseSecondaryCsv(csvInput(csvRow(1),csvRow(2,"41 05 04 52 30 33","1996-03-18"))),warn(){},log(){}});
  assert.equal(result.changed,1);assert.equal(result.orders.get(2).source,"resultadoloteriahoje");
  await assert.rejects(syncWithFallback(existing,{official:async()=>{throw Error("HTTP 403");},secondary:async()=>{throw Error("rede");},warn(){},log(){}}));
  assert.equal(existing.size,1);
});
