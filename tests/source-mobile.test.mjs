import {test} from "node:test";
import assert from "node:assert/strict";
import {fetchResilient,SOURCES} from "../src/source-mobile.mjs";
const payload=JSON.stringify({contestNumber:1,drawDate:"1996-03-11",numbers:[4,5,30,33,41,52]});
const ok={ok:true,text:async()=>payload};
test("usa a fonte reserva quando a principal falha",async()=>{
  let calls=[],source;
  const rows=await fetchResilient({fetchImpl:async url=>{calls.push(url);if(url===SOURCES[0][0])throw Error("rede");return ok;},onSource:s=>source=s});
  assert.equal(rows.length,1);assert.equal(calls[1],SOURCES[1][0]);assert.equal(source.cached,false);
});
test("usa CDN se a fonte e o espelho local falham",async()=>{
  let calls=[];
  await fetchResilient({fetchImpl:async url=>{calls.push(url);return url===SOURCES[2][0]?ok:{ok:false,status:503}}});
  assert.equal(calls.length,3);
});
test("usa cópia validada salva, sem indicar atualização nova",async()=>{
  const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  await fetchResilient({storage,fetchImpl:async()=>ok});
  let source;
  const rows=await fetchResilient({storage,fetchImpl:async()=>{throw Error("offline")},onSource:s=>source=s});
  assert.equal(rows[0][0],1);assert.equal(source.cached,true);
  await assert.rejects(fetchResilient({storage,minContest:2,fetchImpl:async()=>ok}));
});

test("a busca pelo concurso não para em uma fonte válida, mas ainda desatualizada",async()=>{
 const next=JSON.stringify({contestNumber:2,drawDate:"1996-03-18",numbers:[2,3,4,5,6,7]});
 let calls=[],source;
 const rows=await fetchResilient({preferRows:r=>r.at(-1)[0]>=2,fetchImpl:async url=>{calls.push(url);return {ok:true,text:async()=>url===SOURCES[0][0]?payload:payload+"\n"+next};},onSource:s=>source=s});
 assert.equal(rows.at(-1)[0],2);assert.equal(calls.length,2);assert.equal(source.label,SOURCES[1][1]);
 const stale=await fetchResilient({preferRows:r=>r.at(-1)[0]>=3,fetchImpl:async url=>({ok:true,text:async()=>url===SOURCES[0][0]?payload:payload+"\n"+next})});
 assert.equal(stale.at(-1)[0],2);
});
