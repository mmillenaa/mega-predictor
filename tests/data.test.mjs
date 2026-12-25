import test from "node:test";
import assert from "node:assert/strict";
import {parseArchive,count,edition,byYear,fetchArchive,valid} from "../src/data.mjs";
const payload=[
  {contestNumber:1,drawDate:"1996-03-11",numbers:[4,5,30,33,41,52],sena:{winners:0},quina:{winners:17},quadra:{winners:2016}},
  {contestNumber:2,drawDate:"1996-03-18",numbers:[9,37,39,41,43,49],sena:{winners:1},quina:{winners:65},quadra:{winners:2088}}
].map(JSON.stringify).join("\n");
test("parseia resultados e preserva zero",()=>{let r=parseArchive(payload);assert.equal(r.length,2);assert.equal(r[0][8],0);assert.equal(count(r,8).value,1);assert.equal(byYear(r)[0].contests,2)});
test("rejeita lacunas, duplicatas e dezenas inválidas",()=>{assert.throws(()=>parseArchive(payload.replace('"contestNumber":2','"contestNumber":3')));assert.throws(()=>parseArchive(payload.replace('"contestNumber":2','"contestNumber":1')));assert.throws(()=>parseArchive(payload.replace("[4,5,30,33,41,52]","[4,4,30,33,41,52]")))});
test("edição Virada 2025 sorteada em 2026",()=>{assert.equal(edition([2955,"2026-01-01",1,2,3,4,5,6,0,0,0]),2025);assert.equal(edition([1035,"2008-12-31",1,2,3,4,5,6,0,0,0]),null)});
test("valida contagens e ausências",()=>{assert(valid([1,"1996-03-11",1,2,3,4,5,6,0,null,3]));assert(!valid([1,"1996-03-11",1,2,3,4,5,6,0,-1,3]));assert(!valid([1,"1996-02-30",1,2,3,4,5,6,0,null,3]))});
test("consulta HTTP e trata falhas",async()=>{const r=await fetchArchive({fetchImpl:async()=>({ok:true,text:async()=>payload})});assert.equal(r.length,2);await assert.rejects(fetchArchive({fetchImpl:async()=>({ok:false,status:503})}));});
