import test from "node:test";
import assert from "node:assert/strict";
import {createPoolResultEffects,RESULT_EFFECT_MS} from "../src/bolao-result-effects.mjs";
function fixture(){
  const children=new Set(),classes=new Set(),frames=new Map(),timers=new Map(),events=new Map(),mediaEvents=new Map(),draws=[];
  let id=0,visible=true;
  const make=tag=>({tag,handlers:new Map(),setAttribute(){},addEventListener(e,fn){this.handlers.set(e,fn);},remove(){children.delete(this);},getContext(){return {clearRect(){},fillRect(...args){draws.push(args);},globalAlpha:1};}});
  const doc={visibilityState:"visible",createElement:make,body:{append(...nodes){nodes.forEach(n=>children.add(n));},classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}},addEventListener(e,fn){events.set(e,fn);},removeEventListener(e){events.delete(e);}};
  const media={matches:false,addEventListener(e,fn){mediaEvents.set(e,fn);},removeEventListener(e){mediaEvents.delete(e);}};
  const win={innerWidth:900,innerHeight:700,matchMedia:()=>media,requestAnimationFrame(fn){frames.set(++id,fn);return id;},cancelAnimationFrame(i){frames.delete(i);},setTimeout(fn,ms){timers.set(++id,{fn,ms});return id;},clearTimeout(i){timers.delete(i);},addEventListener(e,fn){events.set(e,fn);},removeEventListener(e){events.delete(e);}};
  const effect=createPoolResultEffects({doc,win,active:()=>visible});
  function frame(t){const list=[...frames.values()];frames.clear();list.forEach(f=>f(t));}
  return {children,classes,frames,timers,events,mediaEvents,draws,doc,media,win,effect,frame,inactive(){visible=false;}};
}
test("chuva ou confete dura três segundos e apenas a derrota dessatura; não deixa camada",()=>{
  const f=fixture();
  for(const won of [false,true]){
    assert.equal(f.effect.start(won),true);assert.equal(f.children.size,2);
    assert.equal(f.classes.has("pool-result-muted"),!won);
    assert.equal([...f.timers.values()][0].ms,RESULT_EFFECT_MS);
    f.frame(0);f.frame(1000);assert.ok(f.draws.length>0);f.frame(2999);assert.equal(f.children.size,2);
    f.frame(3000);assert.equal(f.children.size,0);assert.equal(f.classes.size,0);assert.equal(f.frames.size,0);assert.equal(f.timers.size,0);
  }
  f.effect.dispose();
});
test("pular, nova consulta, redução de movimento, impressão e troca de aba limpam as camadas",()=>{
  const f=fixture();
  f.effect.start(false);const original=[...f.children];f.effect.start(true);
  assert.equal(f.children.size,2);assert.ok(original.every(x=>!f.children.has(x)));assert.equal(f.frames.size,1);
  [...f.children].find(e=>e.tag==="button").handlers.get("click")();
  assert.equal(f.children.size,0);assert.equal(f.frames.size,0);
  f.media.matches=true;assert.equal(f.effect.start(true),false);f.media.matches=false;
  f.effect.start(false);f.media.matches=true;f.mediaEvents.get("change")();assert.equal(f.children.size,0);
  f.media.matches=false;f.effect.start(true);f.events.get("beforeprint")();assert.equal(f.children.size,0);
  f.effect.start(false);f.doc.visibilityState="hidden";f.events.get("visibilitychange")();assert.equal(f.children.size,0);
  f.doc.visibilityState="visible";f.effect.start(false);f.inactive();f.frame(0);assert.equal(f.children.size,0);
  f.effect.dispose();assert.equal(f.events.size,0);assert.equal(f.mediaEvents.size,0);
});
