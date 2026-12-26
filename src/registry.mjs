import {parseRegistryText,buildHistoryIndex,auditRegistry,MAX_REGISTRY_TEXT} from "./registry-model.mjs?v=auditoria-v2";
const fmt=n=>Number(n).toLocaleString("pt-BR");
const pad=n=>String(n).padStart(2,"0");
const date=s=>String(s).split("-").reverse().join("/");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const STORAGE_KEY="mega-predictor-registry-v1",PER_PAGE=12;
const blank=()=>({draft:"",verifiedText:null,index:0,done:[],review:{}});
export function restoreRegistry(storage){
  try{
    const data=JSON.parse(storage?.getItem(STORAGE_KEY)||"null");
    if(!data||typeof data.draft!=="string"||data.draft.length>MAX_REGISTRY_TEXT)return blank();
    return {draft:data.draft,verifiedText:typeof data.verifiedText==="string"&&data.verifiedText.length<=MAX_REGISTRY_TEXT?data.verifiedText:null,
      index:Number.isInteger(data.index)&&data.index>=0?data.index:0,
      done:Array.isArray(data.done)?[...new Set(data.done.filter(n=>Number.isInteger(n)&&n>=0))]:[],
      review:data.review&&typeof data.review==="object"&&!Array.isArray(data.review)?data.review:{}};
  }catch{return blank();}
}
function gameName(game){
  if(game.id!==null)return "Jogo "+pad(game.id);
  return game.label===null?"Jogo "+pad(game.index+1):"Entrada "+pad(game.index+1);
}
function historyStatus(game){
  if(!game.key)return '<span class="registry-audit-status invalid">Entrada inválida</span>';
  if(game.matches===null)return '<span class="registry-audit-status neutral">Histórico indisponível</span>';
  if(!game.matches.length)return '<span class="registry-audit-status good">Jogo inédito no acervo</span>';
  return '<span class="registry-audit-status exact">Repetição integral</span>';
}
function historyDetail(game){
  if(!game.key)return '<div class="registry-bad">Linha '+game.line+' · '+game.errors.map(esc).join(" ")+'</div>';
  if(!game.matches?.length)return "";
  return '<div class="registry-matches">'+game.matches.map(m=>'<div class="registry-history-entry"><span>Concurso '+esc(m.contest)+' · '+esc(date(m.date))+'</span><strong class="registry-history-numbers">'+m.nums.map(pad).join(" ")+'</strong></div>').join("")+'</div>';
}
export function auditMarkup(audit,done=[],page=0){
  if(audit.fatal)return '<p class="registry-bad">'+esc(audit.fatal)+'</p>';
  if(!audit.games.length)return '<p class="empty">Cole pelo menos um jogo para verificar.</p>';
  const max=Math.max(0,Math.ceil(audit.games.length/PER_PAGE)-1);
  const p=Math.max(0,Math.min(max,page)),from=p*PER_PAGE,to=Math.min(from+PER_PAGE,audit.games.length);
  const summary=fmt(audit.games.length)+' jogos · '+(audit.historyReady?fmt(audit.novel)+' inéditos · '+fmt(audit.historical)+' com repetição integral':"Histórico indisponível")+(audit.invalid?' · '+fmt(audit.invalid)+' entradas inválidas':"");
  const list=audit.games.slice(from,to).map(g=>{
    const title=gameName(g)+(done.includes(g.index)?" ✓":"");
    const nums=g.key?g.nums.map(pad).join(" "):esc(g.raw||"(sem dezenas)");
    return '<article class="registry-audit-row"><div class="registry-audit-line"><strong class="registry-audit-label">'+esc(title)+'</strong><span class="registry-audit-numbers">'+nums+'</span>'+historyStatus(g)+'</div>'+historyDetail(g)+'</article>';
  }).join("");
  return '<h4>Conferência dos jogos</h4><p class="registry-summary">'+summary+'</p><div class="registry-audit-list">'+list+'</div>'+
    (max?'<div class="registry-pagination"><span>'+fmt(from+1)+'–'+fmt(to)+' de '+fmt(audit.games.length)+'</span><div><button type="button" data-reg-page="-1" '+(p===0?"disabled":"")+'>Anterior</button> <button type="button" data-reg-page="1" '+(p===max?"disabled":"")+'>Próxima</button></div></div>':"");
}

export function setupGameRegistry(root,focus,bolao,{get=id=>document.getElementById(id),storage,confirmClear=()=>globalThis.confirm?.("Apagar os jogos e o progresso desta sessão?")!==false}={}){
  if(!root?.dataset?.gameRegistry||!focus||!bolao)return null;
  if(storage===undefined){try{storage=globalThis.sessionStorage;}catch{}}
  let state=restoreRegistry(storage),archive=null,index=null,audit=null,dirty=true,page=0,mode="edit",reviewPos=0;
  const text=get("registry-input"),auditRoot=get("registry-audit"),start=get("registry-start");
  const sessionNote=get("registry-session-note"),archiveNote=get("registry-archive-note");
  if(!text||!auditRoot||!start)return null;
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
  function canStart(){return !dirty&&audit&&!audit.fatal&&audit.games.length>0&&!audit.invalid;}
  function renderAudit(){
    auditRoot.hidden=dirty;
    get("registry-actions").hidden=dirty;
    if(dirty){auditRoot.innerHTML="";return;}
    auditRoot.innerHTML=auditMarkup(audit,state.done,page);
    start.disabled=!canStart();
    start.textContent=state.done.length?"Retomar registro":"Iniciar registro";
    get("registry-progress-note").textContent=state.done.length?fmt(state.done.length)+" de "+fmt(audit.games.length)+" jogos registrados nesta sessão.":"";
  }
  function updateArchive(rows){
    if(archive===rows)return;
    archive=rows;index=rows?.length?buildHistoryIndex(rows):null;
    archiveNote.textContent=rows?.length?"Acervo consultado: "+fmt(rows.length)+" concursos, até "+date(rows.at(-1)[1])+".":"Acervo histórico ainda indisponível. Nenhum jogo será classificado como inédito sem consulta.";
    if(state.verifiedText!==null){recalc();renderAudit();if(mode!=="edit")renderFocus();}
  }
  function verify(){
    const next=text.value;
    if(next!==state.verifiedText){state.done=[];state.review={};state.index=0;}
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
