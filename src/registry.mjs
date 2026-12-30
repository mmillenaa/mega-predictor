import {parseRegistryText,buildHistoryIndex,auditRegistry,MAX_REGISTRY_TEXT} from "./registry-model.mjs?v=apostas-multiplas-v1";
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
  if(game.nums.length>6){
    if(!game.matches.length)return '<span class="registry-audit-status good">Nenhuma combinação de seis no acervo</span>';
    return '<span class="registry-audit-status exact">Contém combinação histórica de seis · '+fmt(game.matches.length)+' concurso(s)</span>';
  }
  if(!game.matches.length)return '<span class="registry-audit-status good">Jogo inédito no acervo</span>';
  return '<span class="registry-audit-status exact">Repetição integral</span>';
}
// Duplicidade da lista é independente da correspondência com o acervo.
function duplicateStatus(game,games){
  if(game.duplicateOf===null)return "";
  const first=games[game.duplicateOf];
  if(!first)return "";
  return '<span class="registry-audit-status duplicate" title="Jogo mantido na lista. Primeira ocorrência: entrada '+(first.index+1)+'.">Duplicado do '+esc(gameName(first))+' (entrada '+fmt(first.index+1)+')</span>';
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
  const extended=audit.games.some(g=>g.key&&g.nums.length>6);
  const summary=fmt(audit.games.length)+' jogos · '+(audit.historyReady?fmt(audit.novel)+(extended?' sem combinação de seis no acervo · ':' inéditos · ')+fmt(audit.historical)+(extended?' com combinação histórica de seis':' com repetição integral'):"Histórico indisponível")+(audit.invalid?' · '+fmt(audit.invalid)+' entradas inválidas':"")+(audit.duplicates?' · '+fmt(audit.duplicates)+(audit.duplicates===1?' entrada duplicada mantida':' entradas duplicadas mantidas'):"");
  const list=audit.games.slice(from,to).map(g=>{
    const title=gameName(g)+(done.includes(g.index)?" ✓":"");
    const nums=g.key?g.nums.map(pad).join(" "):esc(g.raw||"(sem dezenas)");
    return '<article class="registry-audit-row"><div class="registry-audit-line"><strong class="registry-audit-label">'+esc(title)+'</strong><span class="registry-audit-numbers">'+nums+'</span>'+historyStatus(g)+duplicateStatus(g,audit.games)+'</div>'+historyDetail(g)+'</article>';
  }).join("");
  return '<h4>Conferência dos jogos</h4><p class="registry-summary">'+summary+'</p><div class="registry-audit-list">'+list+'</div>'+
    (max?'<div class="registry-pagination"><span>'+fmt(from+1)+'–'+fmt(to)+' de '+fmt(audit.games.length)+'</span><div><button type="button" data-reg-page="-1" '+(p===0?"disabled":"")+'>Anterior</button> <button type="button" data-reg-page="1" '+(p===max?"disabled":"")+'>Próxima</button></div></div>':"");
}

export function setupGameRegistry(root,focus,bolao,{get=id=>document.getElementById(id),storage,schedule=(fn,ms)=>setTimeout(fn,ms),cancel=timer=>clearTimeout(timer),confirmClear=()=>globalThis.confirm?.("Apagar os jogos e o progresso desta sessão?")!==false}={}){
  if(!root?.dataset?.gameRegistry||!focus||!bolao)return null;
  if(storage===undefined){try{storage=globalThis.sessionStorage;}catch{}}
  let state=restoreRegistry(storage),archive=null,index=null,audit=null,dirty=true,page=0,mode="edit",nextIndex=null,advanceTimer=null;
  const text=get("registry-input"),auditRoot=get("registry-audit"),start=get("registry-start");
  const sessionNote=get("registry-session-note"),archiveNote=get("registry-archive-note");
  if(!text||!auditRoot||!start)return null;
  text.value=state.draft;
  function save(){
    try{if(!storage)throw Error("storage");storage.setItem(STORAGE_KEY,JSON.stringify({...state,index:nextIndex??state.index}));sessionNote.textContent="Rascunho e progresso mantidos apenas nesta sessão do navegador. Limpar apaga ambos.";}
    catch{sessionNote.textContent="O navegador não permitiu salvar o rascunho. O progresso será mantido somente enquanto esta página estiver aberta.";}
  }
  function sanitize(){
    const n=audit?.games.length||0;
    state.index=Math.max(0,Math.min(Math.max(0,n-1),state.index));
    state.done=state.done.filter(i=>i<n&&audit.games[i].key);
    state.review=Object.fromEntries(Object.entries(state.review).filter(([k,v])=>/^\d+$/.test(k)&&Number(k)<n&&Array.isArray(v)).map(([k,v])=>[k,[...new Set(v.filter(i=>Number.isInteger(i)&&i>=0&&i<audit.games[Number(k)].nums.length))]]));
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
  function renderFocus(){
    if(!audit?.games.length)return;
    const g=audit.games[state.index],total=audit.games.length,count=state.done.length,registered=state.done.includes(state.index);
    get("registry-focus-progress").value=count;
    get("registry-focus-progress").max=total;
    get("registry-focus-progress-text").textContent=fmt(count)+" de "+fmt(total)+" jogos registrados";
    get("registry-focus-title").textContent="Jogo "+pad(state.index+1)+" de "+fmt(total);
    get("registry-focus-label").textContent=g.id!==null&&g.id!==state.index+1?"Nº colado: "+pad(g.id):"";
    get("registry-focus-grid").innerHTML=g.nums.map(n=>'<span>'+pad(n)+'</span>').join("");
    const confirming=nextIndex!==null,grid=get("registry-focus-grid"),mark=get("registry-focus-mark");
    grid.setAttribute("data-extended",String(g.nums.length>6));
    grid.setAttribute("aria-label",g.nums.length+" dezenas do jogo");
    grid.classList.toggle("is-registered",registered);
    grid.classList.toggle("is-confirming",confirming);
    mark.textContent=registered&&!confirming?"Desmarcar":"Registrado";
    mark.setAttribute("aria-pressed",String(registered));
    mark.disabled=confirming;
    get("registry-focus-prev").disabled=confirming||state.index===0;
    get("registry-focus-next").disabled=confirming||state.index===total-1;
    get("registry-focus-complete").hidden=count!==total;
  }
  function enter(){
    if(!canStart())return;
    mode="game";bolao.classList.add("registry-focus-mode");focus.hidden=false;renderFocus();save();
    focus.scrollIntoView?.({block:"start"});get("registry-focus-mark")?.focus?.({preventScroll:true});
  }
  function exit(scroll=true){
    if(mode==="edit")return;
    mode="edit";finishAdvance();bolao.classList.remove("registry-focus-mode");focus.hidden=true;renderAudit();save();
    if(scroll){root.scrollIntoView?.({block:"start"});start.focus?.({preventScroll:true});}
  }
  function move(delta){
    if(!audit||nextIndex!==null)return;
    state.index=Math.max(0,Math.min(audit.games.length-1,state.index+delta));mode="game";renderFocus();save();
  }
  function finishAdvance(){
    if(nextIndex===null)return;
    if(advanceTimer!==null)cancel(advanceTimer);
    advanceTimer=null;state.index=nextIndex;nextIndex=null;
    if(mode==="game")renderFocus();
    save();
  }
  function markRegistered(){
    if(mode!=="game"||!audit||nextIndex!==null)return;
    if(state.done.includes(state.index)){
      state.done=state.done.filter(i=>i!==state.index);
      renderFocus();save();return;
    }
    state.done=[...state.done,state.index];
    const registered=new Set(state.done);
    let next=audit.games.findIndex((_,i)=>i>state.index&&!registered.has(i));
    if(next<0)next=audit.games.findIndex((_,i)=>!registered.has(i));
    nextIndex=next<0?state.index:next;
    renderFocus();save();
    advanceTimer=schedule(finishAdvance,450);
  }
  text.addEventListener("input",markDirty);
  get("registry-verify").addEventListener("click",verify);
  get("registry-clear").addEventListener("click",()=>{if((state.draft||state.done.length)&&!confirmClear())return;state=blank();text.value="";audit=null;dirty=true;page=0;renderAudit();save();text.focus?.();});
  start.addEventListener("click",enter);
  auditRoot.addEventListener("click",event=>{const b=event.target.closest("[data-reg-page]");if(!b)return;page+=Number(b.dataset.regPage);page=Math.max(0,Math.min(Math.ceil(audit.games.length/PER_PAGE)-1,page));renderAudit();});
  get("registry-exit").addEventListener("click",()=>exit());
  get("registry-focus-prev").addEventListener("click",()=>move(-1));
  get("registry-focus-next").addEventListener("click",()=>move(1));
  get("registry-focus-mark").addEventListener("click",markRegistered);
  if(state.verifiedText!==null)recalc();
  renderAudit();save();return {updateArchive,exit};
}
