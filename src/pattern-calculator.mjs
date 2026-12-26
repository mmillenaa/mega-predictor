import {selectCalculatorRows,summarize,runAudit,exampleSets,B_VALUES,MIN_SAMPLE} from "./pattern-calculator-model.mjs?v=lab-v1";
let state=null;
const fmt=n=>n==null?"—":Number(n).toLocaleString("pt-BR",{maximumFractionDigits:2});
const number=(n,d=6)=>n==null?"—":Number(n).toLocaleString("pt-BR",{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=p=>p==null?"—":Number(100*p).toLocaleString("pt-BR",{maximumFractionDigits:4})+"%";
const date=d=>d?d.split("-").reverse().join("/"):"—";
const pad=n=>String(n).padStart(2,"0");
const metric=(l,v)=>'<div class="pattern-metric"><small>'+l+'</small><strong>'+v+'</strong></div>';
const metrics=x=>'<div class="pattern-metrics">'+x+'</div>';
const note=s=>'<p class="note">'+s+'</p>';
const table=(headers,rows)=>'<div class="table-scroll"><table class="pattern-ranking calculator-table"><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>i===0?'<th scope="row">'+x+'</th>':'<td>'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
const rootHTML=()=>`
  <h3>Calculadora de padrões</h3>
  <p>Investigue a persistência das configurações históricas e simule exemplos de seis dezenas com a mesma estrutura. Uma configuração comum contém muitas combinações possíveis; nenhuma combinação individual se torna mais provável por reproduzir um padrão.</p>
  <div class="field calculator-fields">
    <div class="field"><label for="calc-from">Base da calculadora</label><select id="calc-from"><option value="1140">A partir do concurso 1.140 (31/12/2009)</option><option value="all">Todo o recorte histórico selecionado</option></select></div>
    <div class="field"><label for="calc-split">Validação cronológica</label><select id="calc-split"><option value="2020">Até 2019 / desde 2020</option><option value="60">60% iniciais / 40% finais</option><option value="70">70% iniciais / 30% finais</option><option value="80">80% iniciais / 20% finais</option></select></div>
    <div class="field"><label for="calc-reps">Permutações e séries simuladas</label><select id="calc-reps"><option value="199">199</option><option value="999" selected>999</option><option value="4999">4.999</option></select></div>
  </div>
  <p class="note" id="calc-scope" aria-live="polite"></p>
  <div id="calc-diagnostics"></div>
  <div class="calculator-run"><button type="button" id="calc-run">Executar testes de Monte Carlo</button><span id="calc-progress" class="note" aria-live="polite"></span></div>
  <div id="calc-audit" aria-live="polite"></div>
  <details class="lab-method calculator-method"><summary>Como interpretar os testes?</summary>
    <p>Uniformidade: compara a dispersão das 60 frequências com séries de seis extrações sem reposição. Homogeneidade: embaralha concursos completos entre as faixas da linha do tempo, sem assumir equiprobabilidade marginal. Dependência temporal: embaralha concursos inteiros dentro de cada faixa, preservando suas frequências; mede somente a repetição entre concursos elegíveis consecutivos. Não atravessa lacunas nem marcos.</p>
    <p>Usamos (ocorrências tão extremas + 1) / (simulações + 1); para repetição, duas caudas. A coluna ajustada usa Bonferroni dentro da família exibida. Isso não corrige todas as análises exploratórias feitas na plataforma. Testes têm poder limitado em amostras curtas. Os marcos são documentais, não identificadores de máquinas.</p>
    <p>Validação: frequências das dezenas na primeira parte são estimativas internas de inclusão na segunda, sem escolher dezenas nem otimizar resultados. O erro de Brier é a média de (estimativa − resultado)² sobre as 60 dezenas e os concursos de validação. Menor é melhor; a previsão uniforme dá 0,09. O intervalo de diferença é aproximado e assume concursos independentes. Trata-se de validação retrospectiva, não previsão prospectiva.</p>
    <p>Intervalos: contam concursos elegíveis entre duas aparições. A primeira aparição no recorte não permite medir a ausência anterior; a ausência ainda em curso não é tratada como intervalo completo. A taxa condicional usa todas as oportunidades observadas após uma aparição, não só intervalos completos. A referência uniforme permanece 10% a cada concurso. São valores descritivos, sem teste binomial ingênuo sobre observações dependentes.</p>
    <p>Referência estatística: <a href="https://doi.org/10.1111/1467-9884.00315" target="_blank" rel="noopener noreferrer">Genest, Lockhart e Stephens (2002)</a> · <a href="https://doi.org/10.2202/1544-6115.1585" target="_blank" rel="noopener noreferrer">Phipson e Smyth (2010)</a>.</p>
  </details>
  <div id="calc-profile-area" class="calculator-examples">
    <h4>Configurações históricas e amostras sintéticas</h4>
    <p class="note">As classes agrupam as distâncias 1, 2 ou 3 presentes nos pares e a faixa da soma das seis dezenas. As distâncias não listadas na classe estão ausentes. Escolha uma classe observada para simular exemplos uniformemente dentro dela, sem favorecer números específicos.</p>
    <div class="field"><label for="calc-profile">Configuração observada</label><select id="calc-profile"></select></div>
    <div id="calc-profile-summary"></div>
    <button type="button" id="calc-examples">Simular três exemplos da configuração</button>
    <div id="calc-example-output" aria-live="polite"></div>
    <p class="note"><strong>Não são jogos recomendados.</strong> São amostras para ilustrar a matemática das classes. Os intervalos são mostrados para consulta, nunca usados como peso. No modelo uniforme, cada combinação específica de seis dezenas tem chance de 1 em 50.063.860, inclusive as que estão fora desta classe.</p>
  </div>`;
function el(id){return state.root.querySelector("#"+id);}
function set(id,html){el(id).innerHTML=html;}
function diagnostics(m){
  if(!m.n)return note("Nenhum concurso nessa combinação de filtros. Selecione outro período.");
  const u=m.uniform,s=m.serial,b=m.backtest,g=m.gaps;
  const rows=m.perEra.map(e=>[e.title+'<small class="calculator-date">'+date(e.from)+' – '+date(e.to)+'</small>',fmt(e.n),fmt(e.stat),pct(e.p),pct(e.pAdjusted)]);
  const bt=b?metrics(metric("Correlação entre frequências",number(b.corr,3))+metric("Erro uniforme",number(b.base))+metric("Erro das frequências históricas",number(b.historic)))+
    note("Aprendizado: "+fmt(b.trainN)+" concursos ("+date(b.trainFrom)+" – "+date(b.trainTo)+"). Validação: "+fmt(b.testN)+" ("+date(b.testFrom)+" – "+date(b.testTo)+").")+
    note("Diferença de erro (histórico − uniforme): "+number(b.delta,8)+"; IC aproximado de 95%: ["+number(b.lower,8)+"; "+number(b.upper,8)+"]. "+(b.lower<=0&&b.upper>=0?"O intervalo inclui zero: não distingue os modelos de forma convincente.":b.upper<0?"O erro estimado foi menor neste recorte retrospectivo; o achado exige validação futura e não implica vantagem de aposta.":"O modelo histórico teve erro maior neste recorte.")):
    note("São necessários ao menos 50 concursos em cada parte. Se o corte de 2020 não couber na seleção, escolha um corte percentual.");
  return metrics(metric("Concursos da análise",fmt(m.n))+metric("Qui-quadrado ajustado",fmt(u.stat))+metric("Valor-p aproximado",pct(u.p))+metric("Repetições médias",s.mean==null?"—":number(s.mean,3)))+
    note("A média teórica de dezenas comuns a dois concursos independentes uniformes é 0,6. Comparações elegíveis: "+fmt(s.count)+". O valor-p aproximado é exibido a partir de 50 concursos.")+
    '<details class="lab-method"><summary>Uniformidade por faixas históricas</summary>'+
    table(["Faixa","Concursos","Estatística","p bruto","p ajustado"],rows)+note("Bonferroni entre as faixas com pelo menos 50 concursos.")+'</details>'+
    '<details class="lab-method" open><summary>Validação fora da amostra</summary>'+bt+'</details>'+
    '<details class="lab-method"><summary>Intervalos entre aparições e taxa histórica de retorno</summary>'+
    table(["Ausência (concursos elegíveis)","Retornos observados","Oportunidades","Taxa observada","Referência"],g.bins.map(b=>[b.label,fmt(b.returns),fmt(b.exposures),pct(b.rate),"10%"]))+
    note("Cada oportunidade é uma dezena cuja aparição anterior é conhecida. A taxa é o total de retornos dividido pelas oportunidades. Contagem retrospectiva; não é estimativa confiável da probabilidade do próximo sorteio.")+'</details>'+
    '<details class="lab-method"><summary>Consultar as 60 dezenas no recorte</summary>'+
    table(["Dezena","Aparições","Frequência","Ausência atual (concursos elegíveis)"],m.perNumber.map(d=>[pad(d.number),fmt(d.count),pct(d.rate),d.tail==null?"Sem aparição registrada":fmt(d.tail)]))+
    note("Ordem numérica. As contagens e ausências são históricas, não uma classificação de chances futuras.")+'</details>';
}
const testNames={uniform:"Uniformidade global",homogeneity:"Homogeneidade entre faixas",serial:"Dependência temporal (repetição)"};
function showAudit(a){
  if(!a)return;
  const rows=a.tests.map(t=>[testNames[t.id],t.id==="serial"?number(t.observed,3):fmt(t.observed),pct(t.p),pct(t.pAdjusted)]);
  const serial=a.tests.find(t=>t.id==="serial");
  set("calc-audit",table(["Teste","Estatística","p simulado","p ajustado"],rows)+
    note("Simulações por teste: "+fmt(a.B)+". Semente fixa: "+a.seed+". "+(serial?"Repetição média nas permutações: "+number(serial.nullMean,3)+". ":"")+
    (!a.tests.some(t=>t.id==="homogeneity")?"Homogeneidade não calculada: exige duas ou mais faixas, cada qual com pelo menos 20 concursos. ":"")+
    (!serial?"Dependência temporal não calculada: menos de 20 comparações elegíveis. ":"")+
    "Valores-p não são chances de ganhar, de fraude ou de uma hipótese ser verdadeira."));
}
function showProfile(){
  const m=state.model,key=el("calc-profile").value,p=m.profiles.find(p=>p.key===key);
  set("calc-example-output","");
  if(!p){set("calc-profile-summary",note("Nenhuma configuração disponível."));return;}
  const a=state.audit;
  set("calc-profile-summary",metrics(metric("Ocorrências no recorte",fmt(p.count)+" / "+fmt(m.n))+metric("Frequência histórica",pct(p.count/m.n))+
    (a?metric("Referência simulada",pct((a.ref[key]||0)/a.R)):""))+
    (a?note("Referência estimada em "+fmt(a.R)+" sorteios uniformes independentes; não é uma probabilidade individual."):"")+(m.n<MIN_SAMPLE?note("Exemplos indisponíveis para recortes com menos de 50 concursos."):""));
}
function showExamples(){
  const m=state.model,p=m.profiles.find(p=>p.key===el("calc-profile").value);
  if(!p||m.n<MIN_SAMPLE)return;
  const examples=exampleSets(p.key,3);
  const rows=examples.map((a,i)=>'<div class="calculator-example"><span class="note">Amostra sintética '+(i+1)+'</span><div class="calculator-balls">'+a.map(n=>'<span class="calculator-ball-wrap"><span class="pattern-ball">'+pad(n)+'</span><small>'+ (m.gaps.tail[n]==null?"s/ histórico":fmt(m.gaps.tail[n])+" aus.")+'</small></span>').join("")+'</div></div>');
  set("calc-example-output",rows.join("")+
    (examples.length<3?note("Nem todos os exemplos foram encontrados dentro do limite de simulações. Escolha outra configuração."):"")+
    note("“aus.” = concursos elegíveis desde a última aparição até o final do recorte. Não influencia a seleção das dezenas."));
}
function invalidate(){
  state.token++;state.audit=null;
  el("calc-progress").textContent="";
  set("calc-audit","");
  set("calc-example-output","");
}
function rebuild(){
  invalidate();
  const {input,scope}=state;
  state.rows=selectCalculatorRows(input,scope,el("calc-from").value);
  state.model=summarize(state.rows,scope,el("calc-split").value);
  const m=state.model,old=el("calc-profile").value;
  const label={all:"Todos os concursos",regular:"Mega-Sena comum",virada:"Mega da Virada"}[scope];
  el("calc-scope").textContent=label+" · "+fmt(m.n)+" concursos na interseção com o filtro global"+(m.n?" · concurso "+m.first+" a "+m.last+" · "+date(m.from)+" a "+date(m.to):"")+".";
  set("calc-diagnostics",diagnostics(m));
  el("calc-run").disabled=!m.n;
  el("calc-profile").innerHTML=m.profiles.map(p=>'<option value="'+p.key+'">'+p.label+' ('+fmt(p.count)+')</option>').join("");
  if(m.profiles.some(p=>p.key===old))el("calc-profile").value=old;
  el("calc-profile").disabled=!m.n;
  el("calc-examples").disabled=m.n<MIN_SAMPLE||!m.profiles.length;
  showProfile();
}
async function execute(){
  invalidate();const token=state.token,B=Number(el("calc-reps").value),rows=state.rows,scope=state.scope;
  if(!rows.length||!B_VALUES.includes(B))return;
  el("calc-run").disabled=true;el("calc-progress").textContent="Preparando simulações…";
  try {
    const a=await runAudit(rows,scope,B,{cancelled:()=>token!==state.token,onProgress:(i,n)=>{
      if(token===state.token)el("calc-progress").textContent="Simulando "+fmt(i)+" de "+fmt(n)+" séries…";
    }});
    if(token!==state.token||!a)return;
    state.audit=a;showAudit(a);showProfile();
    el("calc-progress").textContent="Simulação concluída.";
  }catch(err){
    if(token===state.token){el("calc-progress").textContent="Não foi possível concluir as simulações. Tente novamente.";console.warn(err);}
  }finally{if(token===state.token)el("calc-run").disabled=!state.rows.length;}
}
function fingerprint(rows,scope){
  let h=2166136261;
  for(const r of rows){for(let j=0;j<8;j++){const v=j===1?Number(r[j].replaceAll("-","")):r[j];h=Math.imul(h^v,16777619);}}
  return scope+":"+rows.length+":"+h;
}
export function renderPatternCalculator(root,rows,scope="all"){
  const key=fingerprint(rows,scope);
  if(state?.root===root&&state.key===key)return;
  if(state?.root!==root){
    if(state)state.token++;
    state={root,input:rows,scope,key,token:0,rows:[],model:null,audit:null};
    root.innerHTML=rootHTML();
    root.onchange=e=>{
      if(e.target.id==="calc-from"||e.target.id==="calc-split")rebuild();
      if(e.target.id==="calc-reps"){invalidate();el("calc-run").disabled=!state.rows.length;showProfile();}
      if(e.target.id==="calc-profile")showProfile();
    };
    root.onclick=e=>{
      if(e.target.closest("#calc-run"))execute();
      if(e.target.closest("#calc-examples"))showExamples();
    };
  }else Object.assign(state,{input:rows,scope,key});
  rebuild();
}
