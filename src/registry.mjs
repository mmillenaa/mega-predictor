import {parseRegistryText,buildHistoryIndex,auditRegistry,MAX_REGISTRY_TEXT} from "./registry-model.mjs";
const fmt=n=>Number(n).toLocaleString("pt-BR");
const pad=n=>String(n).padStart(2,"0");
const date=s=>String(s).split("-").reverse().join("/");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const STORAGE_KEY="mega-predictor-registry-v1",PER_PAGE=12;
const blank=()=>({draft:"",verifiedText:null,ack:false,index:0,done:[],review:{}});
export function restoreRegistry(storage){
  try{
    const data=JSON.parse(storage?.getItem(STORAGE_KEY)||"null");
    if(!data||typeof data.draft!=="string"||data.draft.length>MAX_REGISTRY_TEXT)return blank();
    return {draft:data.draft,verifiedText:typeof data.verifiedText==="string"&&data.verifiedText.length<=MAX_REGISTRY_TEXT?data.verifiedText:null,
      ack:data.ack===true,index:Number.isInteger(data.index)&&data.index>=0?data.index:0,
      done:Array.isArray(data.done)?[...new Set(data.done.filter(n=>Number.isInteger(n)&&n>=0))]:[],
      review:data.review&&typeof data.review==="object"&&!Array.isArray(data.review)?data.review:{}};
  }catch{return blank();}
}
function gameName(game){
  if(game.id!==null)return "Jogo "+pad(game.id);
  return game.label===null?"Jogo "+pad(game.index+1):"Entrada "+pad(game.index+1);
}
const metric=(label,n)=>'<div><span>'+label+'</span><strong>'+n+'</strong></div>';
function gapLabel(g){return g.from===g.to?pad(g.from):pad(g.from)+"–"+pad(g.to);}
function statuses(game,audit){
  let out="";
  if(game.errors.length)out+='<div class="registry-bad">'+game.errors.map(esc).join(" ")+'</div>';
  if(game.duplicateOf!==null)out+='<span class="registry-badge warn">Duplicado de '+esc(gameName(audit.games[game.duplicateOf]))+' (entrada '+(game.duplicateOf+1)+')</span>';
  if(game.duplicateIdOf!==null)out+='<span class="registry-badge warn">Numeração repetida (entrada '+(game.duplicateIdOf+1)+')</span>';
  if(game.key){
    if(game.matches===null)out+='<span class="registry-badge neutral">Histórico indisponível</span>';
    else if(!game.matches.length)out+='<span class="registry-badge good">Jogo inédito no acervo</span>';
    else out+='<span class="registry-badge warn">Coincidência exata</span><div class="registry-matches">'+game.matches.map(m=>"Concurso "+esc(m.contest)+" · "+esc(date(m.date))).join("<br>")+'</div>';
  }
  return out;
}
export function auditMarkup(audit,done=[],page=0){
  if(audit.fatal)return '<p class="registry-bad">'+esc(audit.fatal)+'</p>';
  if(!audit.games.length)return '<p class="empty">Cole pelo menos um jogo para verificar.</p>';
  const max=Math.max(0,Math.ceil(audit.games.length/PER_PAGE)-1);
  const p=Math.max(0,Math.min(max,page)),from=p*PER_PAGE,to=Math.min(from+PER_PAGE,audit.games.length);
  const warnings=[];
  if(audit.gapCount)warnings.push("Numeração ausente: "+audit.gaps.map(gapLabel).join(", ")+".");
  if(audit.duplicateIds)warnings.push(fmt(audit.duplicateIds)+" número(s) de jogo repetido(s).");
  if(audit.duplicates)warnings.push(fmt(audit.duplicates)+" combinação(ões) duplicada(s) no lote.");
  if(audit.mixed)warnings.push("Há jogos com e sem numeração. As lacunas são calculadas somente pelos rótulos fornecidos.");
  if(audit.invalid)warnings.push("Corrija "+fmt(audit.invalid)+" entrada(s) inválida(s) antes de iniciar.");
  const summaries=metric("Jogos lidos",fmt(audit.games.length))+metric("Lacunas",fmt(audit.gapCount))+
    metric("Duplicados",fmt(audit.duplicates))+metric("Inválidos",fmt(audit.invalid))+
    metric("Coincidências exatas",audit.historyReady?fmt(audit.historical):"—")+metric("Inéditos no acervo",audit.historyReady?fmt(audit.novel):"—");
  const list=audit.games.slice(from,to).map(g=>{
    const title=gameName(g)+(done.includes(g.index)?" · registrado":"");
    const nums=g.key?g.nums.map(n=>'<span>'+pad(n)+'</span>').join(""):esc(g.raw||"(sem dezenas)");
    return '<article class="registry-audit-row"><div class="registry-audit-label"><strong>'+esc(title)+'</strong><small>Entrada '+(g.index+1)+' · linha '+g.line+'</small></div><div><div class="registry-audit-numbers">'+nums+'</div>'+statuses(g,audit)+
      (g.differences.length?'<details class="registry-gaps"><summary>Intervalos entre dezenas</summary><p>Diferenças entre dezenas vizinhas em ordem crescente: '+g.differences.join(" · ")+'</p></details>':"")+'</div></article>';
  }).join("");
  return '<h4>Conferência dos jogos</h4><div class="registry-summary">'+summaries+'</div>'+
    (warnings.length?'<div class="registry-warning" role="status">'+warnings.map(w=>'<p>'+esc(w)+'</p>').join("")+'</div>':"")+
    '<div class="registry-audit-list">'+list+'</div>'+
    (max?'<div class="registry-pagination"><span>'+fmt(from+1)+'–'+fmt(to)+' de '+fmt(audit.games.length)+'</span><div><button type="button" data-reg-page="-1" '+(p===0?"disabled":"")+'>Anterior</button> <button type="button" data-reg-page="1" '+(p===max?"disabled":"")+'>Próxima</button></div></div>':"");
}

export function setupGameRegistry(root,focus,bolao,{get=id=>document.getElementById(id),storage,confirmClear=()=>globalThis.confirm?.("Apagar os jogos e o progresso desta sessão?")!==false}={}){
  if(!root?.dataset?.gameRegistry||!focus||!bolao)return null;
  if(storage===undefined){try{storage=globalThis.sessionStorage;}catch{}}
  let state=restoreRegistry(storage),archive=null,index=null,audit=null,dirty=true,page=0,mode="edit",reviewPos=0;
  const text=get("registry-input"),auditRoot=get("registry-audit"),ack=get("registry-ack"),start=get("registry-start");
  const sessionNote=get("registry-session-note"),archiveNote=get("registry-archive-note");
  if(!text||!auditRoot||!ack||!start)return null;
  text.value=state.draft;
  function save(){
    try{if(!storage)throw Error("storage");storage.setItem(STORAGE_KEY,JSON.stringify(state));sessionNote.textContent="Rascunho e progresso mantidos apenas nesta sessão do navegador. Limpar apaga ambos.";}
    catch{sessionNote.textContent="O navegador não permitiu salvar o rascunho. O progresso será mantido somente enquanto esta página estiver aberta.";}
  }
  function sanitize(){
    const n=audit?.games.length||0;
    state.index=Math.max(0,Math.min(Math.max(0,n-1),state.index));
    state.done=state.done.filter(i=>i<n&&audit.games[i].key);
    state.review=Object.fromEntries(Object.entries(state.review).filter(([k,v])=>/^\d+$/.test(k)&&Number(k)<n&&Array.isArray(v)).map(([k,v])=>[k,[...new Set(v.filter(i=>Number.isInteger(i)&&i>=0&&i<6))]]));
  }
  function recalc(){
    if(state.verifiedText===null||state.draft!==state.verifiedText){dirty=true;audit=null;return;}
    dirty=false;audit=auditRegistry(parseRegistryText(state.verifiedText),index);sanitize();
  }
  function canStart(){return !dirty&&audit&&!audit.fatal&&audit.games.length>0&&!audit.invalid&&(!audit.warning||state.ack);}
  function renderAudit(){
    auditRoot.hidden=dirty;
    get("registry-actions").hidden=dirty;
    if(dirty){auditRoot.innerHTML="";return;}
    auditRoot.innerHTML=auditMarkup(audit,state.done,page);
    get("registry-ack-row").hidden=!audit.warning;
    ack.checked=state.ack;
    start.disabled=!canStart();
    start.textContent=state.done.length?"Retomar registro":"Iniciar registro";
    get("registry-progress-note").textContent=state.done.length?fmt(state.done.length)+" de "+fmt(audit.games.length)+" jogos registrados nesta sessão.":"";
  }
  function updateArchive(rows){
    if(archive===rows)return;
    archive=rows;index=rows?.length?buildHistoryIndex(rows):null;
    archiveNote.textContent=rows?.length?"Conferência com todo o acervo carregado: "+fmt(rows.length)+" concursos, até "+date(rows.at(-1)[1])+". O resultado é limitado à base disponível.":"Acervo histórico ainda indisponível. Nenhum jogo será classificado como inédito sem consulta.";
    if(state.verifiedText!==null){recalc();renderAudit();if(mode!=="edit")renderFocus();}
  }
  function verify(){
    const next=text.value;
    if(next!==state.verifiedText){state.done=[];state.review={};state.index=0;state.ack=false;}
    state.draft=next;state.verifiedText=next;page=0;
    recalc();renderAudit();save();
  }
  function markDirty(){
    state.draft=text.value;
    if(state.draft===state.verifiedText)recalc();
    else dirty=true;
    renderAudit();save();
  }
  function currentReview(){return state.review[state.index]??[];}
  function renderFocus(){
    if(!audit?.games.length)return;
    const g=audit.games[state.index],total=audit.games.length,count=state.done.length,registered=state.done.includes(state.index);
    get("registry-focus-progress").value=count;
    get("registry-focus-progress").max=total;
    get("registry-focus-progress-text").textContent=fmt(count)+" de "+fmt(total)+" jogos registrados";
    get("registry-focus-title").textContent="Jogo "+pad(state.index+1)+" de "+fmt(total);
    get("registry-focus-label").textContent=g.id!==null&&g.id!==state.index+1?"Nº colado: "+pad(g.id):"";
    get("registry-focus-grid").innerHTML=g.nums.map(n=>'<span>'+pad(n)+'</span>').join("");
    get("registry-focus-mark").textContent=registered?"✓ Registrado — desmarcar":"Marcar como registrado";
    get("registry-focus-mark").setAttribute("aria-pressed",String(registered));
    get("registry-focus-prev").disabled=state.index===0;
    get("registry-focus-next").disabled=state.index===total-1;
    get("registry-focus-complete").hidden=count!==total;
    const done=currentReview(),complete=done.length===6;
    get("registry-focus-review").textContent=done.length?"Revisar jogo ("+done.length+"/6 conferidas)":"Revisar jogo";
    get("registry-focus-game").hidden=mode==="review";
    get("registry-focus-review-pane").hidden=mode!=="review";
    if(mode==="review"){
      get("registry-review-title").textContent="Revisar "+gameName(g).toLowerCase();
      get("registry-review-position").textContent=complete?"Revisão concluída · 6 de 6":"Dezena "+(reviewPos+1)+" de 6";
      get("registry-review-steps").innerHTML=g.nums.map((_,i)=>'<span class="'+(done.includes(i)?"checked ":"")+(i===reviewPos?"current":"")+'" aria-label="Dezena '+(i+1)+(done.includes(i)?", conferida":"")+'">'+(done.includes(i)?"✓":"")+'</span>').join("");
      get("registry-review-number").textContent=pad(g.nums[reviewPos]);
      get("registry-review-number").classList.toggle("checked",done.includes(reviewPos));
      get("registry-review-sequence").innerHTML=g.nums.map((n,i)=>'<button type="button" data-reg-review="'+i+'" class="'+(done.includes(i)?"checked ":"")+(i===reviewPos?"current":"")+'" aria-label="Dezena '+pad(n)+(done.includes(i)?", conferida":"")+'" aria-current="'+(i===reviewPos?"step":"false")+'">'+pad(n)+(done.includes(i)?" ✓":"")+'</button>').join("");
      get("registry-review-confirm").textContent=done.includes(reviewPos)?"✓ Conferida — desmarcar":"Confirmar dezena";
      get("registry-review-prev").disabled=reviewPos===0;get("registry-review-next").disabled=reviewPos===5;
      get("registry-review-complete").hidden=!complete;
    }
  }
  function enter(){
    if(!canStart())return;
    mode="game";bolao.classList.add("registry-focus-mode");focus.hidden=false;renderFocus();save();
    focus.scrollIntoView?.({block:"start"});get("registry-focus-mark")?.focus?.({preventScroll:true});
  }
  function exit(scroll=true){
    if(mode==="edit")return;
    mode="edit";bolao.classList.remove("registry-focus-mode");focus.hidden=true;renderAudit();save();
    if(scroll){root.scrollIntoView?.({block:"start"});start.focus?.({preventScroll:true});}
  }
  function move(delta){
    if(!audit)return;
    state.index=Math.max(0,Math.min(audit.games.length-1,state.index+delta));mode="game";renderFocus();save();
  }
  function review(){
    mode="review";const done=currentReview();reviewPos=Array.from({length:6},(_,i)=>i).find(i=>!done.includes(i))??0;renderFocus();
  }
  function reviewMove(delta){reviewPos=Math.max(0,Math.min(5,reviewPos+delta));renderFocus();}
  text.addEventListener("input",markDirty);
  get("registry-verify").addEventListener("click",verify);
  get("registry-clear").addEventListener("click",()=>{if((state.draft||state.done.length)&&!confirmClear())return;state=blank();text.value="";audit=null;dirty=true;page=0;renderAudit();save();text.focus?.();});
  ack.addEventListener("change",()=>{state.ack=ack.checked;renderAudit();save();});
  start.addEventListener("click",enter);
  auditRoot.addEventListener("click",event=>{const b=event.target.closest("[data-reg-page]");if(!b)return;page+=Number(b.dataset.regPage);page=Math.max(0,Math.min(Math.ceil(audit.games.length/PER_PAGE)-1,page));renderAudit();});
  get("registry-exit").addEventListener("click",()=>exit());
  get("registry-focus-prev").addEventListener("click",()=>move(-1));
  get("registry-focus-next").addEventListener("click",()=>move(1));
  get("registry-focus-mark").addEventListener("click",()=>{state.done=state.done.includes(state.index)?state.done.filter(i=>i!==state.index):[...state.done,state.index];renderFocus();save();});
  get("registry-focus-review").addEventListener("click",review);
  get("registry-review-return").addEventListener("click",()=>{mode="game";renderFocus();});
  get("registry-review-prev").addEventListener("click",()=>reviewMove(-1));
  get("registry-review-next").addEventListener("click",()=>reviewMove(1));
  get("registry-review-confirm").addEventListener("click",()=>{
    const done=currentReview(),wasChecked=done.includes(reviewPos);
    state.review[state.index]=wasChecked?done.filter(i=>i!==reviewPos):[...done,reviewPos];
    if(!wasChecked)reviewPos=Math.min(5,reviewPos+1);renderFocus();save();
  });
  get("registry-review-sequence").addEventListener("click",event=>{const b=event.target.closest("[data-reg-review]");if(b){reviewPos=Number(b.dataset.regReview);renderFocus();}});
  if(state.verifiedText!==null)recalc();
  renderAudit();save();return {updateArchive,exit};
}
