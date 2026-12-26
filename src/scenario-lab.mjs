import {SCENARIOS,scenarioProfile,simulateScenario} from "./scenario-model.mjs?v=forecaster-v2";
import {parseSelection} from "./selected-numbers-model.mjs?v=forecaster-v2";
import {gaps} from "./pattern-calculator-model.mjs?v=lab-v1";

let state=null;
const fmt=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:2});
const pct=p=>p==null?"—":fmt(p*100)+"%";
const date=s=>s?s.split("-").reverse().join("/"):"—";
const pad=n=>String(n).padStart(2,"0");
const metric=(l,v)=>'<div class="pattern-metric"><small>'+l+'</small><strong>'+v+'</strong></div>';
const note=s=>'<p class="note">'+s+'</p>';
const el=id=>state.root.querySelector("#"+id);
const markup=()=>`
  <h4>Forecaster experimental — cenários históricos</h4>
  <p>Escolha uma hipótese e uma classe observada para simular como seriam seis dezenas compatíveis com esse cenário. O modo de transição investiga a hipótese de que concursos se relacionem. Nenhum modo estabelece essa hipótese como verdadeira, prevê o próximo resultado ou seleciona dezenas mais prováveis.</p>
  <div class="scenario-fields">
    <div class="field"><label for="scenario-mode">Critério do cenário</label><select id="scenario-mode">${SCENARIOS.map(([key,label])=>'<option value="'+key+'"'+(key==="transition"?" selected":"")+'>'+label+'</option>').join("")}</select></div>
    <div class="field" id="scenario-window-wrap" hidden><label for="scenario-window">Janela anterior</label><select id="scenario-window"><option value="30">30 concursos</option><option value="60">60 concursos</option><option value="100" selected>100 concursos</option><option value="200">200 concursos</option></select></div>
    <div class="field"><label for="scenario-fixed">Dezenas pessoais fixas (opcional, até 6)</label><input id="scenario-fixed" type="text" maxlength="60" placeholder="Ex.: 07 23 41" inputmode="text" autocomplete="off"></div>
  </div>
  <p class="note" id="scenario-context" aria-live="polite"></p>
  <p class="note" id="scenario-description"></p>
  <div class="field"><label for="scenario-profile">Configuração observada · ordenada por frequência histórica</label><select id="scenario-profile"></select></div>
  <div id="scenario-summary"></div>
  <p class="note" id="scenario-message" aria-live="polite"></p>
  <button type="button" id="scenario-run">Simular até três exemplos de seis dezenas</button>
  <div id="scenario-result" aria-live="polite"></div>
  <p class="note scenario-disclaimer"><strong>Hipótese recreativa, não orientação de aposta.</strong> A seleção é uniforme dentro das condições escolhidas, não ponderada por chances. A condição pode incluir dezenas pessoais e características observadas, mas não aumenta a probabilidade de uma combinação específica. No modelo uniforme, cada combinação de seis dezenas tem chance de 1 em 50.063.860. Não há evidência de que o próximo concurso reproduza a classe modal.</p>`;

function clear(){
  state.token++;
  el("scenario-result").innerHTML="";
}
function validate(){
  const parsed=parseSelection(el("scenario-fixed").value,{min:0,max:6});
  el("scenario-fixed").setAttribute("aria-invalid",String(Boolean(parsed.error)));
  state.fixed=parsed.numbers;
  const m=state.model,profile=m?.profiles.find(p=>p.key===el("scenario-profile").value);
  el("scenario-message").textContent=parsed.error||(!profile?"Não há configurações históricas suficientes neste critério e recorte.":!m.classify?"Não há contexto anterior suficiente para simular.":parsed.numbers.length===6?"As seis dezenas estão fixas. A simulação apenas verifica se a seleção pertence a esta classe.":parsed.numbers.length?"Amostras condicionadas às "+parsed.numbers.length+" dezenas fixas.":"");
  el("scenario-run").disabled=Boolean(parsed.error)||!profile||!m?.classify;
  return !el("scenario-run").disabled;
}
function showProfile(){
  clear();
  const m=state.model,p=m.profiles.find(p=>p.key===el("scenario-profile").value);
  const tied=m.profiles.filter(q=>q.count===m.profiles[0]?.count).length;
  el("scenario-summary").innerHTML=p?
    '<div class="pattern-metrics">'+metric("Ocorrências históricas",fmt(p.count)+" / "+fmt(m.eligible))+metric("Frequência descritiva",pct(p.count/m.eligible))+'</div>'+
    note("A frequência é relativa à base elegível deste cenário, não uma previsão. "+(tied>1?"Há "+tied+" classes empatadas na maior frequência. ":"")+(m.eligible<50?"Amostra pequena: a moda pode mudar fortemente com poucos concursos.":"")):
    note("Nenhuma classe observada. Tente outro critério ou recorte.");
  validate();
}
function rebuild(){
  const mode=el("scenario-mode").value,window=Number(el("scenario-window").value);
  el("scenario-window-wrap").hidden=mode!=="recent";
  const old=el("scenario-profile").value;
  state.model=scenarioProfile(state.rows,state.scope,mode,window);
  const m=state.model;
  el("scenario-context").textContent=m.anchor?"Cenário hipotético após o último registro deste recorte: concurso "+m.anchor.contest+" · "+date(m.anchor.date)+" · "+fmt(m.N)+" concursos no recorte.":"Nenhum concurso no recorte.";
  el("scenario-description").textContent=m.description;
  el("scenario-profile").innerHTML=m.profiles.map(p=>'<option value="'+p.key+'">'+p.label+' ('+fmt(p.count)+')</option>').join("");
  if(m.profiles.some(p=>p.key===old)&&state.oldMode===mode)el("scenario-profile").value=old;
  el("scenario-profile").disabled=!m.profiles.length;
  state.oldMode=mode;
  showProfile();
}
async function simulate(){
  if(!validate())return;
  clear();const token=state.token,m=state.model,key=el("scenario-profile").value,fixed=state.fixed.slice(),tails=state.tails;
  el("scenario-run").disabled=true;el("scenario-message").textContent="Simulando exemplos condicionais…";
  try{
    await new Promise(r=>setTimeout(r,0));
    if(token!==state.token)return;
    const result=simulateScenario(m,key,fixed);
    if(token!==state.token)return;
    const rows=result.examples.map((a,i)=>'<div class="calculator-example"><span class="note">Amostra sintética '+(i+1)+'</span><div class="calculator-balls">'+a.map(n=>'<span class="calculator-ball-wrap"><span class="pattern-ball'+(fixed.includes(n)?" scenario-fixed-ball":"")+'">'+pad(n)+'</span><small>'+(fixed.includes(n)?"fixa · ":"")+(tails[n]===null?"s/ hist.":fmt(tails[n])+" aus.")+'</small></span>').join("")+'</div></div>');
    el("scenario-result").innerHTML=rows.join("")+
      (result.examples.length?note("“aus.” = número de concursos elegíveis desde a última aparição até o fim do recorte; as dezenas fixas estão marcadas. A classe é a condição da simulação, não um sinal preditivo."):"")+
      (result.referenceN===1?note(result.examples.length?"Sua seleção completa pertence à classe. Nenhuma nova combinação foi criada.":"Sua seleção completa não pertence à classe escolhida."):
      note("Referência simulada da classe entre "+fmt(result.referenceN)+" conjuntos uniformes"+(fixed.length?" que já contêm as dezenas fixadas":"") +": "+pct(result.reference)+". Isto não é a chance do próximo concurso.")+
      (result.examples.length<3?note("Foram encontradas "+fmt(result.examples.length)+" amostras distintas dentro do limite de "+fmt(result.attempts)+" tentativas. Isso não demonstra impossibilidade; altere a classe ou as dezenas fixas se desejar explorar outra condição."):""));
    el("scenario-message").textContent="Simulação concluída.";
  }catch(err){if(token===state.token){el("scenario-message").textContent="Não foi possível concluir esta simulação.";console.warn(err);}}
  finally{if(token===state.token)el("scenario-run").disabled=false;}
}
export function renderScenarioLab(root,rows,scope){
  if(state?.root!==root){
    if(state)state.token++;
    state={root,rows,scope,token:0,fixed:[],tails:[],model:null,oldMode:null};
    root.innerHTML=markup();
    root.onchange=e=>{
      if(e.target.id==="scenario-mode"||e.target.id==="scenario-window")rebuild();
      if(e.target.id==="scenario-profile")showProfile();
    };
    root.oninput=e=>{if(e.target.id==="scenario-fixed"){clear();validate();}};
    root.onclick=e=>{if(e.target.closest("#scenario-run"))simulate();};
  }else Object.assign(state,{rows,scope});
  state.tails=gaps(rows).tail;
  rebuild();
}
export function setScenarioFixed(numbers){
  if(!state?.root)return false;
  el("scenario-fixed").value=numbers.map(pad).join(" ");
  clear();validate();
  state.root.scrollIntoView?.({block:"start",behavior:"smooth"});
  return true;
}
