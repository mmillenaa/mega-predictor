import {SITE,PAULISTA,selectSkyRows,calculateSky,conditions,analyzeCondition,weatherRanges,weatherCutoff,weatherUrl,parseDailyWeather,parseHourlyWeather,utcHourKey} from "./celestial-model.mjs?v=sky-v1";

const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString("pt-BR",{maximumFractionDigits:d,minimumFractionDigits:d}):"—";
const pct=n=>n===null?"—":fmt(n*100,1)+"%";
const date=s=>s.split("-").reverse().join("/");
const pad=n=>String(n).padStart(2,"0");
const balls=a=>'<span class="pattern-balls">'+a.map(n=>'<span class="pattern-ball">'+pad(n)+'</span>').join("")+'</span>';
const metric=(l,v)=>'<div class="pattern-metric"><small>'+l+'</small><strong>'+v+'</strong></div>';
const note=s=>'<p class="note">'+s+'</p>';
const yieldUI=()=>new Promise(r=>setTimeout(r,0));
const el=id=>state.root.querySelector("#"+id);
const weather=new Map(),hourly=new Map();
let state=null,enginePromise=null;
export function loadAstronomy(){
  if(globalThis.Astronomy?.Equator)return Promise.resolve(globalThis.Astronomy);
  if(!enginePromise)enginePromise=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src=new URL("./vendor/astronomy.browser.min.js?v=2.1.19",import.meta.url).href;
    script.onload=()=>globalThis.Astronomy?.Equator?resolve(globalThis.Astronomy):reject(Error("Motor astronômico indisponível."));
    script.onerror=()=>{script.remove();reject(Error("Não foi possível carregar o motor astronômico."));};
    document.head.append(script);
  }).catch(e=>{enginePromise=null;throw e;});
  return enginePromise;
}
const markup=()=>`
  <h3>Observatório celeste e meteorológico</h3>
  <p>Reconstrua o céu de São Paulo em cada data do sorteio e compare a frequência das dezenas em diferentes condições astronômicas e meteorológicas.</p>
  <p class="note"><strong>Ponto fixo de referência:</strong> Avenida Paulista, 750 · ${SITE.lat.toFixed(4)}, ${SITE.lon.toFixed(4)}. O novo Espaço da Sorte é documentado em dezembro de 2021; reconstruções anteriores representam São Paulo, não necessariamente o local da extração. O arquivo não informa a hora exata. A hora escolhida é fixa em UTC−03, sem ajuste de horário de verão.</p>
  <div class="sky-fields nao-imprime">
    <div class="field"><label for="sky-period">Base do observatório</label><select id="sky-period"><option value="2009">Desde o concurso 1.140 (2009)</option><option value="paulista">Desde o marco da Paulista (09/12/2021)</option></select></div>
    <div class="field"><label for="sky-hour">Hora de referência (UTC−03)</label><select id="sky-hour">${Array.from({length:24},(_,i)=>'<option value="'+i+'"'+(i===20?" selected":"")+'>'+pad(i)+':00</option>').join("")}</select></div>
  </div>
  <p class="note" id="sky-context"></p>
  <div class="sky-actions nao-imprime"><button type="button" id="sky-calculate">Calcular céu do recorte</button><button type="button" id="sky-weather">Consultar clima histórico</button></div>
  <p class="note" id="sky-status" role="status"></p><p class="note" id="sky-weather-status" role="status"></p>
  <h4>Como estava o céu neste concurso?</h4>
  <div class="sky-contest-controls nao-imprime"><div class="field"><label for="sky-contest">Concurso</label><select id="sky-contest"></select></div><button type="button" id="sky-prev">Anterior</button><button type="button" id="sky-next">Próximo</button></div>
  <div id="sky-snapshot"></div>
  <div id="sky-climate"></div>
  <h4>Resultados por condição celeste ou meteorológica</h4>
  <div class="sky-fields nao-imprime"><div class="field"><label for="sky-condition">Condição</label><select id="sky-condition"><optgroup label="Céu">${conditions().filter(c=>c.type==="sky").map(c=>'<option value="'+c.id+'"'+(c.id==="above-Moon"?" selected":"")+'>'+c.label+'</option>').join("")}</optgroup><optgroup label="Clima diário">${conditions().filter(c=>c.type==="weather").map(c=>'<option value="'+c.id+'">'+c.label+'</option>').join("")}</optgroup></select></div>
  <div class="field"><label for="sky-sort">Ordenar dezenas</label><select id="sky-sort"><option value="rank">Mais às menos frequentes</option><option value="number">Ordem numérica</option></select></div></div>
  <div id="sky-analysis"></div>
  <details class="lab-method"><summary>Fontes, método e limites</summary>
    <p>Posições topocêntricas geométricas do Sol, Lua, sete planetas e oito estrelas de referência: <a href="https://github.com/cosinekitty/astronomy/tree/v2.1.19" target="_blank" rel="noopener noreferrer">Astronomy Engine 2.1.19 (MIT)</a>. Estrelas: coordenadas J2000 aproximadas do <a href="https://rwoconne.github.io/rwoclass/astr1230/table-of-brightest-stars-Cosmobrain.html" target="_blank" rel="noopener noreferrer">catálogo de estrelas brilhantes (Hipparcos)</a>, sem movimento próprio. Referência na superfície, sem refração, relevo ou edifícios. Acima do horizonte não significa visível a olho nu.</p>
    <p>Clima externo: reanálise Copernicus ERA5 (grade de aproximadamente 25 km), via <a href="https://open-meteo.com/en/docs/historical-weather-api?models=era5" target="_blank" rel="noopener noreferrer">Open-Meteo Historical Weather API</a> · <a href="https://open-meteo.com/en/license" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Usamos o dia conforme o fuso devolvido pela API (pode não reproduzir mudanças históricas de horário de verão) e filtramos as datas dos concursos. A janela horária avulsa é em UTC, convertida para a referência fixa. A disponibilidade de ERA5 costuma ter atraso de vários dias. Não são medições internas do globo nem do edifício. O serviço gratuito se destina a uso não comercial.</p>
    <p>Marco da sede: <a href="https://www.caixa.gov.br/Downloads/caixa-loterias/A_Sorte_em_Numeros_2020_2021.pdf#page=47" target="_blank" rel="noopener noreferrer">CAIXA, A Sorte em Números 2020–2021</a>. O corte de 09/12/2021 é o marco de observação adotado na linha do tempo, não confirmação de local para cada concurso. Não incluímos satélites artificiais: seria necessário um arquivo orbital histórico por objeto e instante, além de sua cobertura e validação.</p>
    <p>Condições e limiares são escolhas exploratórias. A comparação é descritiva entre concursos com e sem a condição (somente registros cobertos), não um teste de causalidade ou previsão. Não há evidência de que astros ou clima externo alterem as chances de uma combinação.</p>
  </details>`;
function resetStatus(){
  el("sky-calculate").disabled=!state.rows.length||state.running;
  el("sky-weather").disabled=!state.rows.length||state.weatherRunning;
  el("sky-status").textContent=state.running?"Calculando posições celestes…":state.entries.length&&state.entries.every(e=>e.sky)?fmt(state.entries.length)+" concursos com posições calculadas.":"O cálculo astronômico ocorre no navegador, sem consultar um serviço externo.";
  const known=state.rows.filter(r=>weather.has(r[1])&&Object.values(weather.get(r[1])).some(Number.isFinite)).length;
  if(!state.weatherRunning)el("sky-weather-status").textContent=known?fmt(known)+" de "+fmt(state.rows.length)+" concursos com algum dado diário ERA5.":"Clima não consultado. Consulta externa opcional, independente dos resultados da Mega-Sena.";
}
function populate(){
  state.generation++;
  state.weatherGeneration++;
  state.abort?.abort();
  state.hourAbort?.abort();
  state.running=false;state.weatherRunning=false;
  state.hour=Number(el("sky-hour").value);
  if(state.cacheHour!==state.hour){state.skyCache.clear();state.cacheHour=state.hour;}
  state.rows=selectSkyRows(state.allRows,state.scope,el("sky-period").value);
  state.entries=state.rows.map(row=>({row,sky:state.skyCache.get(row[1])||null}));
  const old=Number(el("sky-contest").value);
  const selected=state.rows.find(r=>r[0]===old)||state.rows.at(-1);
  el("sky-context").textContent=state.rows.length?fmt(state.rows.length)+" concursos no recorte ativo · "+date(state.rows[0][1])+" – "+date(state.rows.at(-1)[1])+".":"Nenhum concurso desde o marco selecionado neste recorte.";
  el("sky-contest").innerHTML=state.rows.slice().reverse().map(r=>'<option value="'+r[0]+'">'+fmt(r[0])+' · '+date(r[1])+'</option>').join("");
  if(selected)el("sky-contest").value=String(selected[0]);
  el("sky-contest").disabled=!selected;state.page=0;resetStatus();renderSnapshot();renderAnalysis();
  if(state.activated&&state.entries.some(e=>!e.sky))runSky();
}
function skyChart(s){
  const points=s.bodies.filter(b=>b.alt>=0).map(b=>{
    const r=116*(90-b.alt)/90,theta=b.az*Math.PI/180,x=150+r*Math.sin(theta),y=150-r*Math.cos(theta);
    return '<g><title>'+b.name+' · altura '+fmt(b.alt,1)+'° · azimute '+fmt(b.az,1)+'°</title><circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(b.star?3.2:6.1)+'" fill="'+b.color+'" stroke="#f1f4eb" stroke-width=".6"/></g>';
  }).join("");
  return '<svg class="sky-chart" viewBox="0 0 300 300" role="img" aria-label="Mapa polar das posições acima do horizonte: norte no topo, zênite no centro."><circle cx="150" cy="150" r="116" fill="#263b37" stroke="#709084"/><g fill="none" stroke="#7f9b8c" stroke-opacity=".48" stroke-width=".8"><circle cx="150" cy="150" r="77.33"/><circle cx="150" cy="150" r="38.67"/><path d="M34 150 H266 M150 34 V266"/></g><g font-size="12" fill="currentColor" text-anchor="middle"><text x="150" y="25">N</text><text x="279" y="154">L</text><text x="150" y="283">S</text><text x="20" y="154">O</text></g><g font-size="9" fill="#b2c7b9"><text x="154" y="147">90°</text><text x="154" y="110">60°</text><text x="154" y="71">30°</text></g>'+points+'</svg>';
}
function tableSky(s){
  return '<div class="table-scroll sky-table"><table><thead><tr><th>Astro</th><th>Altura</th><th>Azimute</th><th>Horizonte</th></tr></thead><tbody>'+s.bodies.map(b=>'<tr><td><i class="sky-dot" style="background:'+b.color+'"></i> '+b.name+'</td><td>'+fmt(b.alt,1)+'°</td><td>'+fmt(b.az,1)+'°</td><td>'+ (b.alt>=0?"Acima":"Abaixo")+'</td></tr>').join("")+'</tbody></table></div>';
}
const weatherMetric=(label,value,unit,d=1)=>metric(label,Number.isFinite(value)?fmt(value,d)+unit:"—");
function renderClimate(row){
  const w=weather.get(row[1]),key=utcHourKey(row[1],state.hour),h=hourly.get(key);
  const older=key.slice(0,10)<=weatherCutoff();
  el("sky-climate").innerHTML='<div class="sky-climate"><h5>Condições meteorológicas da região</h5>'+ (w?'<p class="note">Reanálise do dia · não medição no local ou na hora do sorteio.</p><div class="pattern-metrics">'+weatherMetric("Temperatura média",w.temperature_2m_mean," °C")+weatherMetric("Precipitação acumulada",w.precipitation_sum," mm")+weatherMetric("Vento máximo (10 m)",w.wind_speed_10m_max," km/h")+weatherMetric("Direção dominante",w.wind_direction_10m_dominant,"°",0)+'</div>':note("Sem dados diários consultados para esta data."))+
    '<button type="button" class="nao-imprime" id="sky-hour-weather"'+(!older?" disabled":"")+'>Consultar clima na hora de referência</button><p class="note" id="sky-hour-status">'+(!older?"Data recente, ainda fora da janela segura de ERA5.":"")+'</p>'+
    (h?'<div class="pattern-metrics">'+weatherMetric("Temperatura",h.temperature_2m," °C")+weatherMetric("Umidade relativa",h.relative_humidity_2m,"%",0)+weatherMetric("Cobertura de nuvens",h.cloud_cover,"%",0)+weatherMetric("Vento (10 m)",h.wind_speed_10m," km/h")+weatherMetric("Direção do vento",h.wind_direction_10m,"°",0)+weatherMetric("Pressão superficial",h.surface_pressure," hPa")+weatherMetric("Precipitação na hora anterior",h.precipitation," mm")+'</div>':"")+'</div>';
}
function renderSnapshot(){
  const i=state.entries.findIndex(e=>e.row[0]===Number(el("sky-contest").value)),e=state.entries[i];
  el("sky-prev").disabled=i<=0;el("sky-next").disabled=i<0||i>=state.entries.length-1;
  if(!e){el("sky-snapshot").innerHTML=note("Nenhum concurso no recorte.");el("sky-climate").innerHTML="";return;}
  const row=e.row,s=e.sky;
  el("sky-snapshot").innerHTML='<div class="sky-record"><strong>Concurso '+fmt(row[0])+' · '+date(row[1])+' · '+pad(state.hour)+':00 UTC−03</strong>'+balls(row.slice(2,8))+'</div>'+
    (row[1]<PAULISTA?note("Data anterior à sede da Paulista: reconstrução para as coordenadas de referência, não para um local de sorteio verificado."):"")+
    (s?'<div class="pattern-metrics">'+metric("Planetas acima do horizonte",s.planetCount+" / 7")+metric("Lua iluminada",pct(s.illumination))+metric("Altura do Sol",fmt(s.sunAltitude,1)+"°")+'</div><div class="sky-atlas"><div>'+skyChart(s)+note("Centro: zênite (90°). Borda: horizonte (0°). Pontos menores são estrelas. Não é uma fotografia nem prova de visibilidade.")+'</div>'+tableSky(s)+'</div>'+note("Menor separação angular da Lua: "+s.moonNear[0].name+" · "+fmt(s.moonNear[0].angle,1)+"°"+(s.moonNear[0].above?" · ambos acima do horizonte.":" · um ou ambos abaixo do horizonte.")):note("Calcule as posições celestes para visualizar este concurso."));
  renderClimate(row);
}
function renderAnalysis(){
  const result=analyzeCondition(state.entries,weather,el("sky-condition").value);
  if(!result.eligible){el("sky-analysis").innerHTML=note(result.condition.type==="weather"?"Consulte o clima histórico para comparar esta condição.":"Calcule o céu do recorte para comparar esta condição.");return;}
  const ranks=el("sky-sort").value==="number"?result.ranks.slice().sort((a,b)=>a.number-b.number):result.ranks;
  const chart=result.N?'<div class="sky-rank-chart">'+result.ranks.slice(0,10).map(n=>'<div class="sky-bar-row"><strong>'+pad(n.number)+'</strong><div class="sky-bar-track"><span style="width:'+100*n.rate+'%"></span><i title="Referência uniforme: 10%" style="left:10%"></i></div><span>'+fmt(n.count)+' · '+pct(n.rate)+'</span></div>').join("")+'</div>':note("Nenhum concurso com esta condição no recorte coberto.");
  const grid='<details class="lab-method"><summary>Ver as 60 dezenas e a comparação com os demais concursos</summary><div class="sky-number-grid">'+ranks.map(n=>'<div><strong>['+pad(n.number)+']</strong><span>'+fmt(n.count)+' · '+pct(n.rate)+'</span><small>Sem condição: '+pct(n.other)+'</small></div>').join("")+'</div></details>';
  const pages=Math.max(1,Math.ceil(result.N/10));state.page=Math.min(state.page,pages-1);
  const rows=result.matched.slice(state.page*10,state.page*10+10);
  el("sky-analysis").innerHTML='<div class="pattern-metrics">'+metric("Concursos com a condição",fmt(result.N)+" / "+fmt(result.eligible))+metric("Proporção no recorte coberto",pct(result.N/result.eligible))+metric("Sem dados para classificar",fmt(result.excluded))+'</div>'+
    note("Frequência = aparições da dezena / concursos com a condição. No modelo uniforme, a referência de cada dezena é 10% por concurso. A seleção de várias condições pode produzir coincidências ao acaso."+(result.N<50?" Amostra pequena: percentuais muito instáveis.":""))+chart+grid+(rows.length?'<details class="lab-method" id="sky-matches-details"><summary>Consultar '+fmt(result.N)+' concursos correspondentes</summary><div class="table-scroll sky-results"><table><thead><tr><th>Concurso</th><th>Data</th><th>Dezenas sorteadas</th><th></th></tr></thead><tbody>'+rows.map(e=>'<tr><td>'+fmt(e.row[0])+'</td><td>'+date(e.row[1])+'</td><td>'+balls(e.row.slice(2,8))+'</td><td><button type="button" data-sky-record="'+e.row[0]+'">Ver céu</button></td></tr>').join("")+'</tbody></table></div><div class="pagination nao-imprime"><span>Página '+(state.page+1)+' / '+pages+'</span><div class="controls"><button type="button" data-sky-page="-1"'+(state.page===0?" disabled":"")+'>Anterior</button><button type="button" data-sky-page="1"'+(state.page===pages-1?" disabled":"")+'>Próxima</button></div></div></details>':"");
}
async function runSky(){
  if(state.running||!state.rows.length)return;
  state.activated=true;state.running=true;
  const owner=state,token=++state.generation,entries=state.entries,hour=state.hour;
  resetStatus();
  try{
    const A=await loadAstronomy();
    for(let i=0;i<entries.length;i++){
      if(state!==owner||token!==state.generation)return;
      const e=entries[i];if(!e.sky){e.sky=state.skyCache.get(e.row[1])||calculateSky(A,e.row[1],hour);state.skyCache.set(e.row[1],e.sky);}
      if(i%18===0){el("sky-status").textContent="Calculando posições: "+fmt(i+1)+" / "+fmt(entries.length)+" concursos…";await yieldUI();}
    }
    if(state===owner&&token===state.generation){renderSnapshot();renderAnalysis();state.running=false;resetStatus();}
  }catch(e){if(state===owner&&token===state.generation){state.running=false;resetStatus();el("sky-status").textContent="Não foi possível concluir o cálculo do céu. Tente novamente.";console.warn(e);}}
}
async function request(url,signal){
  const t=new AbortController(),timer=setTimeout(()=>t.abort(),35000);
  const stop=()=>t.abort();if(signal?.aborted)t.abort();else signal?.addEventListener("abort",stop,{once:true});
  try{const r=await fetch(url,{signal:t.signal});if(!r.ok)throw Error("HTTP "+r.status);return await r.json();}
  finally{clearTimeout(timer);signal?.removeEventListener("abort",stop);}
}
async function runWeather(){
  if(state.weatherRunning||!state.rows.length)return;
  const owner=state,token=++state.weatherGeneration,abort=new AbortController();state.abort=abort;state.weatherRunning=true;resetStatus();
  const ranges=weatherRanges(state.rows.filter(r=>!weather.has(r[1])));let failed=0;
  try{
    for(let i=0;i<ranges.length;i++){
      if(state!==owner||token!==state.weatherGeneration)return;
      const {start,end}=ranges[i];el("sky-weather-status").textContent="Consultando bloco meteorológico "+(i+1)+" / "+ranges.length+"…";
      try{const m=parseDailyWeather(await request(weatherUrl(start,end),abort.signal));if(state!==owner||token!==state.weatherGeneration)return;for(const [date,w] of m)if(Object.values(w).some(Number.isFinite))weather.set(date,w);}
      catch(e){if(state!==owner||token!==state.weatherGeneration)return;failed++;console.warn("Clima:",e);}
      renderSnapshot();renderAnalysis();
    }
  }finally{if(state===owner&&token===state.weatherGeneration){state.weatherRunning=false;resetStatus();const covered=state.rows.filter(r=>weather.has(r[1])).length;el("sky-weather-status").textContent=fmt(covered)+" / "+fmt(state.rows.length)+" concursos com dados diários. "+(failed?fmt(failed)+" bloco(s) indisponível(is); tente novamente. ":"")+(covered<state.rows.length?"Registros sem dados são excluídos da comparação.":"");}}
}
async function runHourly(){
  const e=state.entries.find(e=>e.row[0]===Number(el("sky-contest").value));if(!e)return;
  const key=utcHourKey(e.row[1],state.hour),day=key.slice(0,10);
  if(hourly.has(key)){renderClimate(e.row);return;}
  if(day>weatherCutoff())return;
  state.hourAbort?.abort();const owner=state,a=new AbortController();state.hourAbort=a;
  el("sky-hour-weather").disabled=true;el("sky-hour-status").textContent="Consultando ERA5 no horário de referência…";
  try{const m=parseHourlyWeather(await request(weatherUrl(day,day,"hourly"),a.signal));if(!m.has(key)||!Object.values(m.get(key)).some(Number.isFinite))throw Error("Sem dados");hourly.set(key,m.get(key));if(state===owner&&!a.signal.aborted&&Number(el("sky-contest").value)===e.row[0]&&key===utcHourKey(e.row[1],state.hour))renderClimate(e.row);}
  catch(err){if(state===owner&&!a.signal.aborted&&Number(el("sky-contest").value)===e.row[0]&&key===utcHourKey(e.row[1],state.hour)){el("sky-hour-status").textContent="Dados horários indisponíveis. Tente novamente.";el("sky-hour-weather").disabled=false;}}
}
function chooseContest(value){
  state.hourAbort?.abort();el("sky-contest").value=String(value);renderSnapshot();
}
export function renderCelestial(root,rows,scope){
  let hash=2166136261;for(const r of rows)for(let i=0;i<8;i++)hash=Math.imul(hash^(i===1?Number(r[i].replaceAll("-","")):r[i]),16777619);
  const key=scope+":"+rows.length+":"+hash;
  if(state?.root===root&&state.key===key)return;
  if(state?.root!==root){
    if(state){state.generation++;state.weatherGeneration++;state.abort?.abort();state.hourAbort?.abort();}
    state={root,allRows:rows,scope,key,rows:[],entries:[],page:0,skyCache:new Map(),cacheHour:null,activated:false,generation:0,weatherGeneration:0,running:false,weatherRunning:false};
    root.innerHTML=markup();
    root.onchange=e=>{
      if(e.target.id==="sky-period"||e.target.id==="sky-hour")populate();
      else if(e.target.id==="sky-contest")chooseContest(e.target.value);
      else if(e.target.id==="sky-condition"||e.target.id==="sky-sort"){state.page=0;renderAnalysis();}
    };
    root.onclick=e=>{
      if(e.target.closest("#sky-calculate")){runSky();return;}
      if(e.target.closest("#sky-weather")){runWeather();return;}
      if(e.target.closest("#sky-hour-weather")){runHourly();return;}
      const i=state.entries.findIndex(e=>e.row[0]===Number(el("sky-contest").value));
      if(e.target.closest("#sky-prev")&&i>0){chooseContest(state.entries[i-1].row[0]);return;}
      if(e.target.closest("#sky-next")&&i>=0&&i<state.entries.length-1){chooseContest(state.entries[i+1].row[0]);return;}
      const p=e.target.closest("[data-sky-page]");if(p){state.page=Math.max(0,state.page+Number(p.dataset.skyPage));renderAnalysis();const d=el("sky-matches-details");if(d)d.open=true;return;}
      const r=e.target.closest("[data-sky-record]");if(r){chooseContest(r.dataset.skyRecord);el("sky-contest").scrollIntoView?.({behavior:"smooth",block:"center"});}
    };
  }else Object.assign(state,{allRows:rows,scope,key});
  populate();
}
