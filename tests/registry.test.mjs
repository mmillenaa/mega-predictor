import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseRegistryText,auditRegistry,buildHistoryIndex,combinationKey,MAX_REGISTRY_TEXT} from "../src/registry-model.mjs";
import {setupGameRegistry,auditMarkup,restoreRegistry} from "../src/registry.mjs";

const historical=[
 [1,"1996-03-11",5,10,27,33,37,53,0,0,0],
 [2,"1996-03-18",2,5,8,9,12,44,0,0,0],
 [3,"1996-03-25",5,10,27,33,37,53,0,0,0]
];
test("importa os cinco formatos reais, números sem rótulo e vários jogos na mesma linha",()=>{
 const input="05 - 10 - 27 - 33 - 37 - 53\n01) 02 - 05 - 08 - 09 - 12 - 44\n02) 06 - 12 - 17 - 42 - 44 - 45\n03=21,24,33,41,48,56.\nO4= 09,13,21,32,33,57.       05=05,13,16,17,23,27.\n06: 04 - 16 - 22 - 23 - 31 - 57";
 const parsed=parseRegistryText(input);
 assert.equal(parsed.games.length,7);
 assert.deepEqual(parsed.games.map(g=>g.id),[null,1,2,3,4,5,6]);
 assert.deepEqual(parsed.games[4].nums,[9,13,21,32,33,57]);
 assert.deepEqual(parsed.games[5].nums,[5,13,16,17,23,27]);
 assert.ok(parsed.games.every(g=>g.key&&g.errors.length===0));
 const o=parseRegistryText("O1= 09,13,21,32,33,57.       02=05,13,16,17,23,27.");
 assert.deepEqual(o.games.map(g=>g.id),[1,2]);
});
test("validação não descarta entradas, acusa número repetido, ausente, fora da faixa e texto inválido",()=>{
 const raw="01: 01 - 01 - 02 - 03 - 04 - 05\n02: ....\n04: 00 02 03 04 05 61\n05: 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21\n06: 01 02 03 04 05 O6\n07: 01 - -02 - 03 - 04 - 05 - 06\n08: 01 02 03 04 05 06";
 const a=auditRegistry(parseRegistryText(raw),null);
 assert.equal(a.games.length,7);assert.equal(a.invalid,6);
 assert.deepEqual(a.games[0].repeated,[1]);
 assert.match(a.games[1].errors.join(" "),/encontradas 0/);
 assert.match(a.games[2].errors.join(" "),/fora de 01/);
 assert.match(a.games[3].errors.join(" "),/encontradas 21/);
 assert.match(a.games[4].errors.join(" "),/Use apenas/);
 assert.match(a.games[5].errors.join(" "),/ausente/);
 assert.deepEqual(a.gaps,[{from:3,to:3}]);assert.equal(a.gapCount,1);
 assert.equal(a.novel,0);assert.equal(a.historyReady,false);
 assert.ok(parseRegistryText("1".repeat(MAX_REGISTRY_TEXT+1)).fatal);
});
test("distingue combinação duplicada, numeração repetida, lacuna e coincidência histórica exata",()=>{
 const a=auditRegistry(parseRegistryText("01: 53 37 33 27 10 05\n03: 05 10 27 33 37 53\n03: 02 05 08 09 12 45"),buildHistoryIndex(historical));
 assert.equal(a.invalid,0);assert.equal(a.duplicates,1);assert.equal(a.duplicateIds,1);assert.equal(a.gapCount,1);
 assert.equal(a.games[1].duplicateOf,0);assert.equal(a.games[2].duplicateIdOf,1);
 assert.deepEqual(a.games[0].matches,[{contest:3,date:"1996-03-25",nums:[5,10,27,33,37,53]},{contest:1,date:"1996-03-11",nums:[5,10,27,33,37,53]}]);
 assert.equal(a.historical,2);assert.equal(a.novel,1);assert.deepEqual(a.games[2].matches,[]);
 assert.deepEqual(a.games[0].nums,[53,37,33,27,10,5]); // não muda a ordem colada
 assert.deepEqual(a.games[0].differences,[5,17,6,4,16]);
 assert.equal(combinationKey([5,10,27,33,37,53]),combinationKey([53,37,33,27,10,5]));
 assert.match(auditMarkup(a),/Concurso 3 · 25\/03\/1996/);
 assert.match(auditMarkup(a),/Jogo inédito no acervo/);
 assert.match(auditMarkup(a),/Repetição integral/);
 assert.match(auditMarkup(a),/Concurso 3 · 25\/03\/1996<\/span><strong class="registry-history-numbers">05 10 27 33 37 53<\/strong>/);
 assert.match(auditMarkup(a),/Concurso 1 · 11\/03\/1996<\/span><strong class="registry-history-numbers">05 10 27 33 37 53<\/strong>/);
 assert.match(auditMarkup(a),/class="registry-audit-numbers">53 37 33 27 10 05<\/span>/);
 assert.doesNotMatch(auditMarkup(a),/registry-warning|Numeração ausente|Intervalos entre dezenas|Diferenças entre dezenas/);
 assert.match(auditMarkup(a),/Duplicado do Jogo 01 \(entrada 1\)/);
});
test("auditoria sem acervo não afirma ineditismo e lacunas muito grandes são compactadas",()=>{
 const a=auditRegistry(parseRegistryText("999999: 01 02 03 04 05 06"),null);
 assert.deepEqual(a.gaps,[{from:1,to:999998}]);assert.equal(a.novel,0);assert.equal(a.games[0].matches,null);
 assert.match(auditMarkup(a),/Histórico indisponível/);
 assert.doesNotMatch(auditMarkup(a),/Jogo inédito no acervo/);
 const uns=auditRegistry(parseRegistryText("05 10 27 33 37 53\n01 02 03 04 05 06"),new Map());
 assert.equal(uns.gapCount,0);assert.equal(uns.mixed,false);
 const malicious=auditRegistry(parseRegistryText("<img src=x onerror=alert(1)>"),null);
 assert.doesNotMatch(auditMarkup(malicious),/<img src=x/);
});
function fixture(){
 const nodes=new Map(),memory=new Map();
 let timer=0;const pending=new Map();
 const schedule=fn=>{pending.set(++timer,fn);return timer;};
 const cancel=id=>pending.delete(id);
 const flush=()=>{for(const [id,fn] of [...pending]){pending.delete(id);fn();}};
 const get=id=>{
   if(!nodes.has(id)){
     const classes=new Set();
     nodes.set(id,{id,value:"",textContent:"",innerHTML:"",hidden:false,disabled:false,checked:false,handlers:{},dataset:{},
       classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),contains:n=>classes.has(n),toggle(n,on){if(on)classes.add(n);else classes.delete(n);}},
       addEventListener(n,fn){this.handlers[n]=fn;},setAttribute(n,v){this[n]=v;},scrollIntoView(){},focus(){}});
   }return nodes.get(id);
 };
 const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
 const mount=()=>{get("game-registry").dataset.gameRegistry="true";return setupGameRegistry(get("game-registry"),get("registry-focus"),get("bolao"),{get,storage,schedule,cancel,confirmClear:()=>true});};
 const click=id=>get(id).handlers.click({});
 return {get,storage,mount,click,flush};
}
test("registro confirma, avança automaticamente, permite corrigir e retoma o progresso",()=>{
 const {get,storage,mount,click,flush}=fixture();
 const panel=mount();
 panel.updateArchive(historical);
 get("registry-input").value="01: 05 10 27 33 37 53\n02: 02 05 08 09 12 45";
 get("registry-input").handlers.input();click("registry-verify");
 assert.match(get("registry-audit").innerHTML,/Jogo inédito no acervo/);
 assert.match(get("registry-audit").innerHTML,/Concurso 3/);
 assert.equal(get("registry-start").disabled,false);
 click("registry-start");
 assert.equal(get("registry-focus").hidden,false);
 assert.ok(get("bolao").classList.contains("registry-focus-mode"));
 assert.match(get("registry-focus-grid").innerHTML,/<span>05<\/span>.*<span>53<\/span>/);
 assert.equal(get("registry-focus-mark").textContent,"Registrado");
 click("registry-focus-mark");
 assert.equal(get("registry-focus-progress").value,1);
 assert.ok(get("registry-focus-grid").classList.contains("is-confirming"));
 assert.equal(get("registry-focus-mark").disabled,true);
 click("registry-focus-mark");
 assert.deepEqual(restoreRegistry(storage).done,[0]);
 assert.equal(restoreRegistry(storage).index,1);
 flush();
 assert.match(get("registry-focus-title").textContent,/Jogo 02 de 2/);
 assert.ok(!get("registry-focus-grid").classList.contains("is-confirming"));
 click("registry-focus-prev");
 assert.match(get("registry-focus-title").textContent,/Jogo 01 de 2/);
 assert.ok(get("registry-focus-grid").classList.contains("is-registered"));
 click("registry-focus-mark");
 assert.equal(get("registry-focus-progress").value,0);
 click("registry-focus-mark");flush();
 assert.match(get("registry-focus-title").textContent,/Jogo 02 de 2/);
 panel.exit();assert.equal(get("registry-focus").hidden,true);
 assert.deepEqual(restoreRegistry(storage).done,[0]);
 // Reload da mesma sessão restaura auditoria e progresso.
 const next=mount();next.updateArchive(historical);
 assert.match(get("registry-start").textContent,/Retomar/);
 click("registry-start");assert.equal(get("registry-focus-progress").value,1);
 click("registry-focus-mark");flush();
 assert.equal(get("registry-focus-progress").value,2);
 assert.equal(get("registry-focus-complete").hidden,false);
 assert.match(get("registry-focus-title").textContent,/Jogo 02 de 2/);
 click("registry-exit");click("registry-clear");
 assert.equal(restoreRegistry(storage).draft,"");
 assert.deepEqual(restoreRegistry(storage).done,[]);
});
test("auditoria histórica não exige confirmação de lacunas/duplicados locais; entradas inválidas impedem início; lote novo não reaproveita progresso",()=>{
 const {get,mount,click}=fixture();const panel=mount();panel.updateArchive(historical);
 get("registry-input").value="01: 05 10 27 33 37 53\n03: 53 37 33 27 10 05";
 get("registry-input").handlers.input();click("registry-verify");assert.equal(get("registry-start").disabled,false);
 assert.doesNotMatch(get("registry-audit").innerHTML,/Numeração ausente|Intervalos entre dezenas/);
 assert.match(get("registry-audit").innerHTML,/Duplicado do Jogo 01/);
 click("registry-start");click("registry-focus-mark");click("registry-exit");
 get("registry-input").value="01: 01 01 02 03 04 05";get("registry-input").handlers.input();click("registry-verify");
 assert.equal(get("registry-start").disabled,true);
 assert.match(get("registry-audit").innerHTML,/repetida/);
 get("registry-input").value="01: 02 03 04 05 06 07";get("registry-input").handlers.input();click("registry-verify");click("registry-start");
 assert.equal(get("registry-focus-progress").value,0);
});
test("seção e modo de foco estão dentro do Bolão; não há substituição do cabeçalho, rodapé ou calculadora",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const bolao=html.split('id="bolao"')[1].split('id="conspiracao"')[0];
 for(const id of ["bolao-budget","bolao-options","plan-table","game-registry","registry-focus","registry-input","registry-focus-mark"])assert.ok(bolao.includes('id="'+id+'"'));
 assert.doesNotMatch(bolao,/id="registry-ack|id="registry-focus-review|id="registry-review-/);
 assert.match(bolao,/>Anterior<\/button><button id="registry-focus-next" type="button">Próximo<\/button>/);
 assert.match(html,/<header class="wrap masthead">/);assert.match(html,/<footer class="site-footer">/);
 const app=readFileSync(new URL("../src/app.mjs",import.meta.url),"utf8");
 assert.match(app,/gameRegistry\?\.updateArchive\(rows\)/);
 assert.doesNotMatch(app,/gameRegistry\?\.updateArchive\(activeRows\)/);
});

test("aposta múltipla confere todo o conjunto, sem confundir subconjunto com duplicata",()=>{
 const extended="60 5 10 27 33 37 53";
 const both="2 5 8 9 10 12 27 33 37 44 53 60 1 3 4 6 7 11 13 14";
 const no="1 2 3 4 5 6 7 8 9";
 const a=auditRegistry(parseRegistryText([extended,both,no,"53 37 33 27 10 5 60","5 10 27 33 37 53"].join("\n")),buildHistoryIndex(historical));
 assert.equal(a.invalid,0);
 assert.deepEqual(a.games.map(g=>g.matches.map(m=>m.contest)),[[3,1],[3,2,1],[],[3,1],[3,1]]);
 assert.equal(a.games[1].nums.length,20);
 assert.equal(a.duplicates,1);
 assert.equal(a.games[4].duplicateOf,null);
 assert.equal(a.historical,4);assert.equal(a.novel,1);
 assert.match(auditMarkup(a),/Contém combinação histórica de seis/);
 assert.match(auditMarkup(a),/Nenhuma combinação de seis no acervo/);
 assert.equal(auditRegistry(parseRegistryText(extended),null).games[0].matches,null);
 assert.equal(parseRegistryText(both+" 15").games[0].key,null);
 assert.equal(parseRegistryText(extended+" 53").games[0].key,null);
});
test("registro em foco exibe todas as dezenas da aposta múltipla",()=>{
 const {get,mount,click}=fixture();const panel=mount();panel.updateArchive(historical);
 get("registry-input").value=Array.from({length:20},(_,i)=>i+1).join(" ");
 get("registry-input").handlers.input();click("registry-verify");click("registry-start");
 assert.equal(get("registry-focus-grid")["data-extended"],"true");
 assert.equal(get("registry-focus-grid")["aria-label"],"20 dezenas do jogo");
 assert.equal((get("registry-focus-grid").innerHTML.match(/<span>/g)||[]).length,20);
});

test("duplicidade na lista é sinalizada sem ocultar o histórico, inclusive em apostas múltiplas ou noutra página",()=>{
 const a=auditRegistry(parseRegistryText("01: 05 10 27 33 37 53\n02: 53 37 33 27 10 05\n03: 01 02 03 04 05 06 07\n04: 07 06 05 04 03 02 01\n05: 01 02 03 04 05 06"),buildHistoryIndex(historical));
 const html=auditMarkup(a);
 assert.equal(a.duplicates,2);
 assert.match(html,/2 entradas duplicadas mantidas/);
 assert.match(html,/Repetição integral<\/span><span class="registry-audit-status duplicate"[^>]*>Duplicado do Jogo 01 \(entrada 1\)/);
 assert.match(html,/Nenhuma combinação de seis no acervo<\/span><span class="registry-audit-status duplicate"[^>]*>Duplicado do Jogo 03 \(entrada 3\)/);
 assert.equal((html.match(/class="registry-audit-status duplicate"/g)||[]).length,2);
 assert.equal(a.games[4].duplicateOf,null);
 const entries=["60 5 10 27 33 37 53",...Array.from({length:11},(_,i)=>"01 02 03 04 05 "+(i+6)),"53 37 33 27 10 05 60"];
 const later=auditRegistry(parseRegistryText(entries.join("\n")),null);
 assert.match(auditMarkup(later,[],1),/Histórico indisponível<\/span><span class="registry-audit-status duplicate"[^>]*>Duplicado do Jogo 01 \(entrada 1\)/);
});
test("registro mantém duas entradas iguais, sem confirmação ou bloqueio",()=>{
 const {get,mount,click,flush}=fixture();const panel=mount();panel.updateArchive(historical);
 get("registry-input").value="01: 05 10 27 33 37 53\n02: 53 37 33 27 10 05";
 get("registry-input").handlers.input();click("registry-verify");
 assert.equal(get("registry-start").disabled,false);
 assert.match(get("registry-audit").innerHTML,/1 entrada duplicada mantida/);
 click("registry-start");click("registry-focus-mark");flush();click("registry-focus-mark");flush();
 assert.equal(get("registry-focus-progress").value,2);
 assert.equal(get("registry-focus-complete").hidden,false);
});
