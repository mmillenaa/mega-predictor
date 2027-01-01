import {fetchResilient} from "./source-mobile.mjs?v=conferencia-ao-vivo-v1";
import {outcomeTitle,printPoolReport} from "./bolao-report.mjs?v=conferencia-ao-vivo-v1";
import {createPoolResultEffects} from "./bolao-result-effects.mjs?v=resultado-v2";
import {parsePool,parseTarget,lookupContest,summarizePool,waitingMessage,formatDate,PRIZE_NAMES,manualCandidate,manualResult,findArchive,archiveResult,equalResult,todayBrasilia} from "./bolao-checker-model.mjs?v=conferencia-ao-vivo-v1";

const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const int=n=>Number(n).toLocaleString("pt-BR");
const money=n=>n===null?"—":n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const PAGE_SIZE=20;
const KEY="mega-predictor-pool-checker-v1";
export function gameMarkup(game){
  const label=(game.group?esc(game.group)+" · ":"")+"Jogo "+(game.id!==null?esc(String(game.id).padStart(3,"0")):int(game.index+1));
  return '<div class="pool-row'+(game.hits>=4?' winner':'')+'"><span class="pool-row-label">'+label+'</span><span class="pool-row-nums">'+game.nums.map(n=>'<span class="pool-num'+(game.matched.includes(n)?' hit':'')+'">'+pad(n)+'</span>').join("")+'</span><span class="pool-hit-count">'+(PRIZE_NAMES[game.hits]||game.hits+" acerto"+(game.hits===1?"":"s"))+'</span></div>';
}
export function resultMarkup(summary,result,duplicates){
  const {distribution:d,max,won,best,average}=summary;
  const title=result.provisional?(won?"Acertos provisórios · "+PRIZE_NAMES[max]:"Resultado provisório · sem premiação nesta conferência"):outcomeTitle(max);
  const msg=won?int(won)+" jogo(s) com 4 ou mais acertos. Confira os bilhetes registrados e o rateio oficial.":"Melhor resultado: "+max+" acerto"+(max===1?"":"s")+". "+int(best.length)+" jogo(s) nessa faixa.";
  const first='<div class="pool-draw"><strong>Concurso '+result.contest+' · '+formatDate(result.date)+'</strong><div class="balls">'+result.nums.map(n=>'<span class="ball">'+pad(n)+'</span>').join("")+'</div><p class="pool-note-small">Fonte: '+esc(result.source)+'</p></div>';
  const alert='<div class="pool-alert '+(won?"win":"loss")+'" role="status"><strong>'+title+'</strong><p>'+msg+'</p></div>';
  const stats='<div class="pool-stats"><div class="pool-stat"><strong>'+int(summary.ranked.length)+'</strong>Jogos conferidos</div><div class="pool-stat"><strong>'+max+' de 6</strong>Melhor jogo</div><div class="pool-stat"><strong>'+average.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2})+'</strong>Média de acertos</div></div>';
  const dist='<div class="pool-dist" aria-label="Distribuição de acertos">'+d.map((count,hits)=>'<div class="'+(hits>=4?"prize":"")+'"><strong>'+int(count)+'</strong>'+hits+' ac.</div>').join("")+'</div>';
  const warning=duplicates?'<p class="pool-note-small">'+duplicates+' ocorrência(s) de combinações repetidas na lista; cada linha foi contada separadamente. Confira se os bilhetes foram registrados.</p>':"";
  const rates=result.provisional?'<p class="pool-note-small">Rateio nacional pendente de publicação oficial.</p>':'<details class="pool-rateio"><summary>Rateio nacional · Sena, Quina e Quadra</summary><table><thead><tr><th>Faixa</th><th>Ganhadores</th><th>Valor por aposta</th></tr></thead><tbody>'+result.rates.map(r=>'<tr><td>'+PRIZE_NAMES[r.hits]+'</td><td>'+(r.winners===null?"—":int(r.winners))+'</td><td>'+money(r.prize)+'</td></tr>').join("")+'</tbody></table><p class="pool-note-small">— = informação não disponível na fonte consultada. Confira o valor oficial, inclusive a divisão entre cotas do bolão.</p></details>';
  // Mostrar todos os jogos premiados nas primeiras posições; se não houver, os melhores.
  const featured=won?summary.ranked.filter(g=>g.hits>=4):best;
  const preview=featured.slice(0,8);
  const feature='<h4>'+(won?(result.provisional?"Jogos com acertos de premiação provisórios":"Jogos premiados"):"Jogos com mais acertos")+'</h4>'+preview.map(gameMarkup).join("")+(featured.length>preview.length?'<p class="pool-note-small">Mais '+int(featured.length-preview.length)+' jogo(s) nesta seleção. Abra a lista completa abaixo.</p>':"");
  const pdf='<div class="pool-pdf-actions"><button type="button" id="pool-print" class="pool-primary">Gerar PDF</button><details class="pool-pdf-options"><summary>Personalizar PDF</summary><div class="field"><label for="pool-report-title">Título do bolão (opcional)</label><input id="pool-report-title" type="text" maxlength="100" placeholder="Resultado do bolão"></div><div class="field"><label for="pool-report-mode">Conteúdo</label><select id="pool-report-mode"><option value="full">Completo · todos os jogos</option><option value="summary">Resumo · gráficos e melhores jogos</option></select></div></details></div>';
  const multipleNote=summary.ranked.some(g=>g.nums.length>6)?'<p class="pool-note-small">Apostas múltiplas: acertos contados entre as seis dezenas sorteadas; a classificação mostra a maior faixa atingida por jogo, sem calcular a quantidade ou o valor total de prêmios das combinações internas.</p>':"";
  return first+(result.provisional?'<div class="pool-provisional">Resultado provisório informado manualmente · aguarda confirmação oficial da CAIXA.</div>':"")+alert+stats+dist+pdf+warning+multipleNote+rates+feature+'<details class="pool-all"><summary>Ver todos os '+int(summary.ranked.length)+' jogos (ranking de acertos)</summary><div class="pool-page"><label for="pool-hits-filter">Faixa</label><select id="pool-hits-filter"><option value="">Todos</option>'+[6,5,4,3,2,1,0].map(h=>'<option value="'+h+'">'+h+' acertos ('+int(d[h])+')</option>').join("")+'</select></div><div id="pool-ranked"></div><div class="pool-page"><span id="pool-page-label"></span><button id="pool-prev" type="button">Anterior</button><button id="pool-next" type="button">Próxima</button></div></details>';
}

export function setupPoolChecker(root,pane,{doc=document,lookup=lookupContest,intervalMs=60000,win=globalThis.window,printReport=printPoolReport,now=()=>new Date()}={}){
  if(!root||!pane)return null;
  const el=id=>doc.getElementById(id);
  const input=el("pool-input"),contest=el("pool-contest"),date=el("pool-date"),modeContest=el("pool-mode-contest"),modeDate=el("pool-mode-date"),check=el("pool-check"),status=el("pool-status"),result=el("pool-result"),refreshWrap=el("pool-refresh-wrap");
  let archive=[],request=0,busy=false,pending=false,task=null,summary=null,page=0,filter="",lastCheck=0,reportName="",reportMode="full",animatedResult="";
  const manualPanel=el("pool-manual"),manualForm=el("pool-manual-form"),manualNumbers=el("pool-manual-numbers"),manualButton=el("pool-manual-submit");
  let candidate=null,provisional=null;
  const published=new Map();
  // O resultado publicado mais recente é lembrado nesta sessão, nunca o manual.
  try{
    const saved=JSON.parse(globalThis.sessionStorage?.getItem(KEY+"-published")||"null");
    if(saved?.date===todayBrasilia(now())&&!saved.provisional&&typeof saved.source==="string"&&
       Array.isArray(saved.nums)&&manualResult(saved,saved.nums.join(" "))&&
       Array.isArray(saved.rates)&&saved.rates.length===3&&saved.rates.every((r,i)=>r.hits===6-i&&
         (r.winners===null||Number.isSafeInteger(r.winners)&&r.winners>=0)&&
         (r.prize===null||Number.isFinite(r.prize)&&r.prize>=0)))published.set(saved.contest,saved);
  }catch{}
  const known=target=>[...published.values()].find(r=>target.contest!==undefined?r.contest===target.contest:r.date===target.date);
  function setManual(next,locked=false){
    candidate=next;
    manualPanel.hidden=!next&&!locked;
    manualForm.hidden=!next;
    manualNumbers.disabled=manualButton.disabled=!next;
    el("pool-manual-status").textContent=next?"Concurso "+next.contest+" · "+formatDate(next.date)+". Informe somente as dezenas observadas no sorteio. A publicação será consultada automaticamente.":locked?"Conferência manual bloqueada: resultado publicado localizado.":"";
    if(!next)el("pool-manual-error").textContent="";
  }
  setManual(null);
  const active=()=>!pane.hidden&&!pane.classList?.contains("registry-focus-mode")&&doc.visibilityState!=="hidden";
  const effects=createPoolResultEffects({doc,win,active});
  function setStatus(message,error=false){status.className="note"+(error?" pool-error":"");status.textContent=message;}
  function save(){
    try{globalThis.sessionStorage?.setItem(KEY,JSON.stringify({raw:input.value,mode:modeDate.checked?"date":"contest",contest:contest.value,date:date.value}));}catch{}
  }
  function showMode(){
    el("pool-date-field").hidden=!modeDate.checked;el("pool-contest-field").hidden=modeDate.checked;
  }
  try{
    const draft=JSON.parse(globalThis.sessionStorage?.getItem(KEY)||"null");
    if(draft){input.value=typeof draft.raw==="string"?draft.raw:"";contest.value=draft.contest||"";date.value=draft.date||"";modeDate.checked=draft.mode==="date";modeContest.checked=!modeDate.checked;}
  }catch{}
  showMode();
  function clearResult(message="Escolha um concurso e cole seus jogos para começar."){
    effects.stop();animatedResult="";provisional=null;setManual(null);manualNumbers.value="";
    request++;pending=false;task=null;summary=null;busy=false;check.disabled=false;el("pool-refresh").disabled=false;
    result.hidden=true;result.innerHTML="";refreshWrap.hidden=true;setStatus(message);
  }
  function edit(){save();clearResult("Dados alterados. Clique em Conferir jogos.");}
  function renderPage(){
    if(!summary)return;
    const list=filter===""?summary.ranked:summary.ranked.filter(g=>String(g.hits)===filter);
    const max=Math.max(0,Math.ceil(list.length/PAGE_SIZE)-1);page=Math.max(0,Math.min(page,max));
    const start=page*PAGE_SIZE,end=Math.min(start+PAGE_SIZE,list.length);
    el("pool-ranked").innerHTML=list.slice(start,end).map(gameMarkup).join("")||'<p class="note">Nenhum jogo nesta faixa.</p>';
    el("pool-page-label").textContent=list.length?int(start+1)+"–"+int(end)+" de "+int(list.length):"0 jogos";
    el("pool-prev").disabled=page===0;el("pool-next").disabled=page>=max;
  }
  function renderResult(res,parsed,checkedAt=new Date()){
    summary=summarizePool(parsed.games,res);
    result.innerHTML=resultMarkup(summary,res,parsed.duplicates);
    result.hidden=false;page=0;filter="";
    el("pool-hits-filter").addEventListener("change",e=>{filter=e.target.value;page=0;renderPage();});
    el("pool-prev").addEventListener("click",()=>{page--;renderPage();});
    el("pool-next").addEventListener("click",()=>{page++;renderPage();});
    const name=el("pool-report-title"),mode=el("pool-report-mode");
    name.value=reportName;mode.value=reportMode;
    name.addEventListener("input",()=>{reportName=name.value;});
    mode.addEventListener("change",()=>{reportMode=mode.value;});
    el("pool-print").addEventListener("click",()=>{
      effects.stop();
      try{
        if(!printReport(summary,res,{title:name.value,mode:mode.value,duplicates:parsed.duplicates,checkedAt},{doc,win}))setStatus("A impressão não está disponível neste navegador.",true);
      }catch{setStatus("Não foi possível abrir a impressão. Tente novamente.",true);}
    });
    renderPage();
    const resultKey=res.contest+":"+res.nums.join(",");
    if(resultKey!==animatedResult){animatedResult=resultKey;effects.start(summary.won>0);}
  }
  function submitManual(){
    if(!task||!candidate||candidate.date!==todayBrasilia(now())||known(task.target)||findArchive(archive,task.target).length)return;
    const res=manualResult(candidate,manualNumbers.value);
    if(!res){el("pool-manual-error").textContent="Informe exatamente seis dezenas distintas de 01 a 60.";return;}
    el("pool-manual-error").textContent="";
    provisional=res;pending=true;renderResult(res,task.parsed,now());
    setStatus("Resultado provisório. Conferência automática continua ativa.");
  }
  manualButton.addEventListener("click",submitManual);
  async function getFreshArchive(target){
    let source;
    const rows=await fetchResilient({minContest:archive.at(-1)?.[0]||0,timeoutMs:4500,preferRows:rows=>findArchive(rows,target).length>0,
      fetchImpl:(url,opts)=>fetch(url,{...opts,cache:"no-store"}),onSource:s=>source=s});
    if(rows.length>=archive.length)archive=rows;
    return {rows,source:source?.label||"Acervo histórico do Mega Predictor"};
  }
  async function run(){
    if(busy||!task)return;
    const my=++request,current=task;
    busy=true;check.disabled=true;el("pool-refresh").disabled=true;lastCheck=Date.now();
    setStatus("Consultando o resultado do concurso…");
    try{
      let out=await lookup(current.target,archive,{refreshArchive:()=>getFreshArchive(current.target)});
      // O acervo geral pode ter recebido o concurso durante uma consulta ainda em curso.
      if(out.state==="waiting"){
        const rows=findArchive(archive,current.target),cached=known(current.target);
        const arrived=rows.length===1?archiveResult(rows[0]):null;
        if(cached||arrived)out={state:"result",result:cached||arrived,offline:true};
      }
      if(my!==request)return;
      const time=new Date().toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",second:"2-digit"});
      refreshWrap.hidden=false;
      if(out.state==="result"){
        const previous=provisional,old=known(current.target);
        // Uma falha temporária não rebaixa um resultado direto já localizado.
        const publishedResult=out.offline&&old?.source.includes("consulta direta")?old:out.result;
        published.set(publishedResult.contest,publishedResult);
        if(publishedResult.date===todayBrasilia(now())){
          try{globalThis.sessionStorage?.setItem(KEY+"-published",JSON.stringify(publishedResult));}catch{}
        }
        provisional=null;
        setManual(null,Boolean(previous||candidate||publishedResult.date===todayBrasilia(now())));
        // As dezenas publicadas bloqueiam o manual mesmo se o rateio ainda estiver incompleto.
        pending=publishedResult.date===todayBrasilia(now())&&(out.offline||publishedResult.rates.some(r=>r.prize===null||r.winners===null));
        renderResult(publishedResult,current.parsed,now());
        const correction=previous?(equalResult(previous,publishedResult)?(out.offline?" As dezenas manuais coincidem com o acervo publicado.":" Resultado manual confirmado pela CAIXA."):" Atenção: as dezenas publicadas divergiam da entrada manual; a conferência foi corrigida."):"";
        setStatus((out.offline?"Resultado localizado no acervo; consulta direta indisponível.":"Resultado localizado na CAIXA.")+" Consulta às "+time+"."+correction);
      }else if(out.state==="waiting"){
        pending=true;result.hidden=false;
        const next=manualCandidate(current.target,out.schedule,archive,now(),out.latest);
        setManual(next||(!out.schedule&&!out.latest&&candidate?.date===todayBrasilia(now())?candidate:null));
        if(!provisional){effects.stop();result.innerHTML='<div class="pool-alert wait"><strong>Aguardando resultado</strong><p>'+esc(waitingMessage(out.schedule,now()))+'</p>'+(out.schedule?.source?'<p class="pool-note-small"><a href="'+esc(out.schedule.source)+'" target="_blank" rel="noopener noreferrer">Ver cronograma da CAIXA</a></p>':"")+'</div><p class="pool-note-small">'+int(current.parsed.games.length)+' jogos prontos para conferência. A página tenta novamente a cada minuto enquanto esta aba estiver visível.</p>';}
        setStatus((provisional?"Resultado manual provisório. ":"")+(out.offline?"CAIXA direta indisponível; consultado o acervo reserva. ":"")+"Última tentativa às "+time+".");
      }else{
        effects.stop();pending=false;provisional=null;setManual(null,out.state==="conflict");result.hidden=true;result.innerHTML="";
        setStatus(out.state==="ambiguous"?"Há mais de um concurso nesta data ("+out.contests.join(", ")+"). Selecione o número do concurso.":out.state==="conflict"?"O resultado da CAIXA diverge do acervo. Consulte o portal oficial antes de conferir.":"Nenhum concurso localizado nesta data ou número. Confira a seleção.",true);
      }
    }catch(err){
      if(my!==request)return;
      pending=true;refreshWrap.hidden=false;
      const cached=known(current.target);
      if(cached){provisional=null;setManual(null,true);renderResult(cached,current.parsed,now());}
      setStatus("Não foi possível consultar o resultado agora. Tente novamente; a ausência de dados não significa derrota.",true);
    }finally{if(my===request){busy=false;check.disabled=false;el("pool-refresh").disabled=false;}}
  }
  function submit(){
    clearResult();const parsed=parsePool(input.value);
    if(parsed.fatal){setStatus(parsed.fatal,true);return;}
    if(!parsed.games.length){setStatus("Cole pelo menos um jogo de 6 a 20 dezenas.",true);return;}
    const bad=parsed.games.filter(g=>!g.key);
    if(bad.length){
      setStatus(int(bad.length)+" jogo(s) inválido(s). Corrija antes de conferir.",true);
      result.hidden=false;result.innerHTML='<ul class="pool-errors">'+bad.slice(0,15).map(g=>'<li>Linha '+g.line+': '+esc(g.errors.join(" "))+'</li>').join("")+'</ul>'+(bad.length>15?'<p class="note">Há mais erros na lista.</p>':"");return;
    }
    const target=parseTarget(modeDate.checked?"date":"contest",modeDate.checked?date.value:contest.value);
    if(!target){setStatus("Informe um número de concurso válido ou uma data exata.",true);return;}
    task={target,parsed};save();
    const cached=known(target);
    if(cached){setManual(null,true);renderResult(cached,parsed,now());}
    void run();
  }
  input.addEventListener("input",edit);contest.addEventListener("input",edit);date.addEventListener("change",edit);
  for(const mode of [modeContest,modeDate])mode.addEventListener("change",()=>{showMode();edit();});
  check.addEventListener("click",submit);
  el("pool-refresh").addEventListener("click",()=>void run());
  el("pool-clear").addEventListener("click",()=>{input.value="";save();clearResult("Lista limpa.");});
  el("pool-use-registry").addEventListener("click",()=>{
    const text=el("registry-input")?.value||"";
    if(!text.trim()){setStatus("A lista de registro está vazia.",true);return;}
    input.value=text;edit();setStatus("Lista do registro copiada. Escolha o concurso e confira.");
  });
  // Não consulta em segundo plano quando a aba está fechada ou o registro imersivo está aberto.
  const tick=()=>{if(pending&&active()&&Date.now()-lastCheck>=intervalMs)void run();};
  const timer=setInterval(tick,intervalMs);
  doc.addEventListener("visibilitychange",tick);
  return {
    updateArchive(rows){
      if(rows?.length>=archive.length)archive=rows;
      if(task&&pending&&findArchive(archive,task.target).length===1){
        setManual(null,true);
        if(!busy&&active())void run();
      }
    },
    dispose(){effects.dispose();clearInterval(timer);doc.removeEventListener("visibilitychange",tick);clearResult();}
  };
}
