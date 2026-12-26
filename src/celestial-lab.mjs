import {SITE,PAULISTA,selectSkyRows,calculateSky,eclipticChart,compareSkies,SKY_SAMPLE_SIZES,targetWeatherRequest,parseHourlyWeather,lunarStage,lunarSector,pairAngles,geometricAspect} from "./celestial-model.mjs?v=persistencia-alinhamento-v1";
import {parseSelection} from "./selected-numbers-model.mjs?v=holistic-v1";

const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString("pt-BR",{maximumFractionDigits:d,minimumFractionDigits:d}):"—";
const pct=n=>n==null?"—":fmt(n*100,1)+"%";
const date=s=>s.split("-").reverse().join("/");
const pad=n=>String(n).padStart(2,"0");
const balls=(a,sel=[])=>'<span class="pattern-balls">'+a.map(n=>'<span class="pattern-ball'+(sel.includes(n)?" is-hit":"")+'">'+pad(n)+'</span>').join("")+'</span>';
const metric=(l,v)=>'<div class="pattern-metric"><small>'+l+'</small><strong>'+v+'</strong></div>';
const note=s=>'<p class="note">'+s+'</p>';
const el=id=>state.root.querySelector("#"+id);
const pause=()=>new Promise(r=>setTimeout(r,0));
let state=null,enginePromise=null,pendingSelection=null;
const weatherCache=new Map();
export function loadAstronomy(){
  if(globalThis.Astronomy?.Equator)return Promise.resolve(globalThis.Astronomy);
  if(!enginePromise)enginePromise=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src=new URL("./vendor/astronomy.browser.min.js?v=2.1.19",import.meta.url).href;
    script.onload=()=>globalThis.Astronomy?.Equator?resolve(globalThis.Astronomy):reject(Error("Motor astronômico indisponível."));
    script.onerror=()=>{script.remove();reject(Error("Motor astronômico não carregado."));};
    document.head.append(script);
  }).catch(e=>{enginePromise=null;throw e;});
  return enginePromise;
}
const markup=()=>`
  <h3>Observatório celeste e meteorológico</h3>
  <p>Escolha uma data e compare a posição e a geometria dos astros no céu de São Paulo com os concursos anteriores. A fase da Lua também entra na comparação. O clima da data é consultado automaticamente, quando disponível.</p>
  <div class="sky-fields nao-imprime">
    <div class="field"><label for="sky-date">Data de referência</label><input id="sky-date" type="date" value="2027-01-01" min="1996-03-11" max="2100-12-31"></div>
    <div class="field"><label for="sky-hour">Hora (UTC−03 fixa)</label><select id="sky-hour">${Array.from({length:24},(_,i)=>'<option value="'+i+'"'+(i===11?" selected":"")+'>'+pad(i)+':00</option>').join("")}</select></div>
  </div>
  <p class="note" id="sky-context"></p>
  <div id="sky-target"></div>
  <div id="sky-climate"></div>
  <details class="lab-method"><summary>Configurações da comparação e dezenas pessoais</summary>
    <div class="sky-fields nao-imprime">
      <div class="field"><label for="sky-period">Base histórica</label><select id="sky-period"><option value="2009">Desde o concurso 1.140 (2009)</option><option value="paulista">Desde 09/12/2021 (Paulista)</option></select></div>
      <div class="field"><label for="sky-size">Céus semelhantes na amostra</label><select id="sky-size">${SKY_SAMPLE_SIZES.map(n=>'<option value="'+n+'"'+(n===50?" selected":"")+'>'+n+' concursos</option>').join("")}</select></div>
      <div class="field"><label for="sky-lunar-mode">Correspondência da Lua</label><select id="sky-lunar-mode"><option value="near">Mesma etapa lunar e diferença até 15°</option><option value="stage">Mesma etapa lunar (intervalo entre fases principais)</option><option value="all">Todas as fases (sem filtro)</option></select></div>
      <div class="field"><label for="sky-personal">Dezenas pessoais (até seis, opcional)</label><input id="sky-personal" type="text" inputmode="text" placeholder="Ex.: 05 15 24 25 33 55"></div>
    </div>
    <p class="note" id="sky-personal-error" aria-live="polite"></p>
    <p class="note">Comparamos os nove astros móveis, os 36 ângulos entre pares e a fase lunar, na mesma hora de referência; apenas concursos anteriores à data-alvo entram no ranking. O recorte global e o tipo de concurso continuam válidos.</p>
  </details>
  <h4>Céus historicamente mais semelhantes</h4>
  <p class="note" id="sky-status" role="status">O cálculo começa quando você chega a esta seção.</p>
  <div id="sky-analysis"></div>
  <details class="lab-method"><summary>Método, fontes e limites</summary>
    <p>Ponto de referência: São Paulo, Avenida Paulista, 750 (−23,5654; −46,6518). A sede é documentada a partir de dezembro de 2021; datas anteriores representam o céu de São Paulo, não necessariamente o local da extração. Não há horários de sorteio na base; a hora escolhida é UTC−03 fixa em todas as datas, sem incluir horário de verão.</p>
    <p>O escore conjunto é a raiz da soma dos quadrados de três componentes em graus, ponderados por 30% para a posição absoluta dos nove astros (RMS das separações correspondentes), 50% para o alinhamento relativo (RMS das diferenças dos 36 ângulos topocêntricos entre pares) e 20% para a diferença circular da fase lunar geocêntrica. São pesos de uma métrica exploratória, não estimados dos resultados da loteria. Menor escore indica maior semelhança geométrica; não é uma probabilidade. Por padrão, exigimos a mesma etapa lunar entre fases principais e diferença de fase de até 15°; isso é ajustável. As proporções usam como comparação os demais concursos que passaram pelo filtro. A Lua é identificada pela etapa contínua entre fases principais; o setor de oito fases do painel lunar usa limites de 45° centrados em cada fase e pode ter outro rótulo. As oito estrelas são referências no mapa, não pesos extras. O zodíaco tropical representa 12 setores geométricos de 30° de longitude eclíptica; não é uma divisão das constelações nem um mapa de casas astrológicas. Motor: <a href="https://github.com/cosinekitty/astronomy/tree/v2.1.19" target="_blank" rel="noopener noreferrer">Astronomy Engine 2.1.19</a>; estrelas <a href="https://rwoconne.github.io/rwoclass/astr1230/table-of-brightest-stars-Cosmobrain.html" target="_blank" rel="noopener noreferrer">catálogo Hipparcos/J2000</a>, sem movimento próprio.</p>
    <p>O ranking é descritivo: número de aparições nos céus selecionados / quantidade de concursos selecionados. Compara com os demais concursos elegíveis. A semelhança não estabelece correlação causal, atração nem vantagem de previsão; a amostra é exploratória.</p>
    <p>Clima da hora: <a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noopener noreferrer">Copernicus ERA5 via Open-Meteo</a> (reconstrução regional, atraso de vários dias) ou <a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener noreferrer">Open-Meteo Forecast API</a> (modelo recente/previsão, sujeito a revisões e horizonte limitado). <a href="https://open-meteo.com/en/license" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Não mede o ambiente interno do globo. O clima não entra na métrica de semelhança celeste. Satélites artificiais não incluídos por falta de acervo orbital histórico validado.</p>
  </details>`;
const lunarModeLabels={near:"mesma etapa lunar e diferença ≤ 15°",stage:"mesma etapa lunar",all:"todas as fases"};
function moonHeader(s){
  const stage=lunarStage(s.moonPhase),sector=lunarSector(s.moonPhase);
  return '<div class="sky-moon"><img src="./assets/moon/'+stage.image+'.svg" width="52" height="52" alt=""><div><strong>'+stage.label+'</strong> · '+pct(s.illumination)+' iluminada<small>'+stage.detail+' · ângulo lunar '+fmt(s.moonPhase,1)+'°</small><small>Classificação em 8 setores de 45°: '+sector.label+' · ícone esquemático</small></div></div>';
}
function aspectList(s){
  return pairAngles(s).map(p=>({...p,aspect:geometricAspect(p.angle)})).filter(p=>p.aspect);
}
function wheel(ecliptic,sky){
  const polar=(lon,r)=>{const a=(lon-90)*Math.PI/180;return [150+r*Math.cos(a),150+r*Math.sin(a)];};
  const sectors=Array.from({length:12},(_,i)=>{
    const [x,y]=polar(i*30,117),[lx,ly]=polar(i*30+15,132);
    return '<path d="M150 150 L'+x.toFixed(2)+' '+y.toFixed(2)+'" stroke="#91a99b" stroke-opacity=".45"/><text x="'+lx.toFixed(2)+'" y="'+ly.toFixed(2)+'" font-size="10" fill="currentColor" text-anchor="middle" dominant-baseline="middle">'+(i*30)+'°</text>';
  }).join("");
  // Two nearby planets may overlap in angle: alternate marker radii while
  // retaining their true angles. The exact degrees are in the table.
  const points=new Map(ecliptic.slice().sort((a,b)=>a.lon-b.lon).map((b,i)=>[b.id,polar(b.lon,88+(i%3)*9)]));
  const aspects=sky?aspectList(sky):[];
  const lines=aspects.map(p=>{const a=points.get(p.a),b=points.get(p.b);return '<line x1="'+a[0].toFixed(2)+'" y1="'+a[1].toFixed(2)+'" x2="'+b[0].toFixed(2)+'" y2="'+b[1].toFixed(2)+'" stroke="#b5d7ad" stroke-opacity=".65" stroke-dasharray="3 2"><title>'+p.name+' · '+p.aspect.label+' · '+fmt(p.angle,1)+'°</title></line>';}).join("");
  const dots=ecliptic.map(b=>{
    const [x,y]=points.get(b.id);
    return '<g><title>'+b.name+' '+fmt(b.lon,1)+'°</title><circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="6" fill="'+b.color+'" stroke="#fffef6" stroke-width=".8"/></g>';
  }).join("");
  return '<svg class="sky-chart" viewBox="0 0 300 300" role="img" aria-label="Roda eclíptica com as longitudes do Sol, Lua e dos sete planetas e ligações de alinhamento"><circle cx="150" cy="150" r="117" fill="#263b37" stroke="#709084"/><circle cx="150" cy="150" r="79" fill="none" stroke="#91a99b" stroke-opacity=".5"/>'+sectors+lines+dots+'</svg>';
}
function horizon(s){
  const dots=s.bodies.filter(b=>b.alt>=0).map(b=>{const r=116*(90-b.alt)/90,a=b.az*Math.PI/180,x=150+r*Math.sin(a),y=150-r*Math.cos(a);return '<g><title>'+b.name+' · '+fmt(b.alt,1)+'°</title><circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(b.star?3:6)+'" fill="'+b.color+'" stroke="#fff" stroke-width=".6"/></g>';}).join("");
  return '<svg class="sky-chart" viewBox="0 0 300 300" role="img" aria-label="Mapa polar: zênite no centro, horizonte na borda"><circle cx="150" cy="150" r="116" fill="#263b37" stroke="#709084"/><g fill="none" stroke="#91a99b" stroke-opacity=".5"><circle cx="150" cy="150" r="77"/><circle cx="150" cy="150" r="39"/><path d="M34 150 H266 M150 34 V266"/></g><g font-size="12" fill="currentColor" text-anchor="middle"><text x="150" y="25">N</text><text x="279" y="154">L</text><text x="150" y="283">S</text><text x="20" y="154">O</text></g>'+dots+'</svg>';
}
function fullMap(s,z){
  const legend=z.map(p=>'<div class="sky-zodiac-item"><i class="sky-dot" style="background:'+p.color+'"></i><strong>'+p.name+'</strong><span>'+p.sign+' '+fmt(p.within,1)+'°</span></div>').join("");
  return '<div class="sky-atlas sky-primary-map"><div>'+wheel(z,s)+note("Roda eclíptica · traços ligam pares próximos de 0°, 60°, 90°, 120° ou 180° no céu (tolerância de 5°). Os ângulos dos traços desenhados são apenas esquemáticos.")+'</div><div class="sky-zodiac-legend">'+legend+'</div></div><details class="lab-method"><summary>Horizonte e coordenadas completas dos 17 astros</summary><div class="sky-atlas"><div>'+horizon(s)+note("Pontos acima do horizonte; não implica visibilidade real.")+'</div><div class="table-scroll sky-table"><table><thead><tr><th>Astro</th><th>Longitude</th><th>Altura</th><th>Azimute</th></tr></thead><tbody>'+s.bodies.map(b=>{const p=z.find(x=>x.id===b.id);return '<tr><td><i class="sky-dot" style="background:'+b.color+'"></i> '+b.name+'</td><td>'+(p?fmt(p.lon,1)+"°":"—")+'</td><td>'+fmt(b.alt,1)+'°</td><td>'+fmt(b.az,1)+'°</td></tr>';}).join("")+'</tbody></table></div></div></details><details class="lab-method"><summary>Alinhamentos do céu · '+aspectList(s).length+' aspectos próximos</summary>'+note("Ângulos de separação topocêntrica entre os astros: conjunção (0°), sextil (60°), quadratura (90°), trígono (120°) e oposição (180°), com tolerância de 5°. Todos os 36 pares entram no escore, inclusive os que não formam esses aspectos.")+'<div class="table-scroll"><table><thead><tr><th>Par de astros</th><th>Separação</th><th>Aspecto geométrico</th></tr></thead><tbody>'+pairAngles(s).sort((a,b)=>Number(!!geometricAspect(b.angle))-Number(!!geometricAspect(a.angle))).map(p=>'<tr><td>'+p.name+'</td><td>'+fmt(p.angle,1)+'°</td><td>'+(geometricAspect(p.angle)?.label||"—")+'</td></tr>').join("")+'</tbody></table></div></details>';
}
const weatherMetric=(label,v,unit,d=1)=>metric(label,Number.isFinite(v)?fmt(v,d)+unit:"—");
function showClimate(data,kind){
  const labels={archive:"Reanálise histórica ERA5",recent:"Modelo meteorológico recente (não ERA5 final)",forecast:"Previsão meteorológica, sujeita a alterações"};
  el("sky-climate").innerHTML='<details class="lab-method sky-climate"><summary>Clima · '+labels[kind]+' · '+fmt(data.temperature_2m,1)+' °C · vento '+fmt(data.wind_speed_10m,1)+' km/h</summary><div class="pattern-metrics">'+weatherMetric("Temperatura",data.temperature_2m," °C")+weatherMetric("Umidade",data.relative_humidity_2m,"%",0)+weatherMetric("Nuvens",data.cloud_cover,"%",0)+weatherMetric("Vento (10 m)",data.wind_speed_10m," km/h")+weatherMetric("Direção do vento",data.wind_direction_10m,"°",0)+weatherMetric("Pressão superficial",data.surface_pressure," hPa")+weatherMetric("Precipitação na hora anterior",data.precipitation," mm")+'</div>'+note("Dados regionais para a hora selecionada. Não são condições medidas dentro do edifício.")+'</details>';
}
async function requestWeather(owner,token,day,hour){
  const req=targetWeatherRequest(day,hour);
  owner.weatherAbort?.abort();
  if(!req.url){el("sky-climate").innerHTML=note("Clima: a data está além do horizonte da previsão disponível. O mapa astronômico continua calculável.");return;}
  const key=req.kind+":"+req.key,cached=weatherCache.get(key);
  // A previsão muda: reutilizamos por no máximo dez minutos na sessão.
  if(cached&&(req.kind==="archive"||Date.now()-cached.at<600000)){showClimate(cached.data,req.kind);return;}
  const abort=new AbortController();owner.weatherAbort=abort;const timer=setTimeout(()=>abort.abort(),25000);
  el("sky-climate").innerHTML=note("Consultando clima da data…");
  try{
    const res=await fetch(req.url,{signal:abort.signal});if(!res.ok)throw Error("HTTP "+res.status);
    const data=parseHourlyWeather(await res.json()).get(req.key);
    if(!data||!Object.values(data).some(Number.isFinite))throw Error("Sem dados horários.");
    weatherCache.set(key,{data,at:Date.now()});
    if(state===owner&&owner.token===token)showClimate(data,req.kind);
  }catch(e){if(state===owner&&owner.token===token)el("sky-climate").innerHTML=note("Clima indisponível para esta data/hora. O cálculo celeste não depende dessa fonte.");}
  finally{clearTimeout(timer);}
}
function renderAnalysis(){
  const s=state;if(!s.target||s.calculating)return;
  const parsed=parseSelection(el("sky-personal").value,{min:0,max:6});
  el("sky-personal-error").textContent=parsed.error||"";
  const sel=parsed.error?[]:parsed.numbers;
  const lunarMode=el("sky-lunar-mode").value||"near";
  const r=compareSkies(s.entries.filter(e=>e.row[1]<s.day),s.target,Number(el("sky-size").value),sel,{lunarMode});s.result=r;
  if(!r.K){el("sky-analysis").innerHTML=note(r.baseN?"Nenhum dos "+fmt(r.baseN)+" concursos anteriores atende ao filtro lunar. Altere a correspondência da Lua nas configurações.":"Não há concursos anteriores à data escolhida dentro deste recorte.");return;}
  const first=r.nearest[0];
  const ranked=r.ranks.slice(0,10).map(x=>'<div class="sky-bar-row"><strong>'+pad(x.number)+'</strong><div class="sky-bar-track"><span style="width:'+100*x.rate+'%"></span><i style="left:10%" title="Referência uniforme: 10%"></i></div><span>'+fmt(x.count)+' · '+pct(x.rate)+'<small>Demais: '+pct(x.other)+'</small></span></div>').join("");
  const grid='<details class="lab-method"><summary>Ranking completo das 60 dezenas</summary><div class="sky-number-grid">'+r.ranks.map(x=>'<div'+(sel.includes(x.number)?' class="sky-selected"':"")+'><strong>['+pad(x.number)+']</strong><span>'+fmt(x.count)+' · '+pct(x.rate)+'</span><small>Demais: '+pct(x.other)+'</small></div>').join("")+'</div></details>';
  const selected=sel.length?'<h5>Suas dezenas nos '+fmt(r.K)+' céus semelhantes</h5><div class="sky-number-grid">'+r.selected.map(x=>'<div class="sky-selected"><strong>['+pad(x.number)+']</strong><span>'+fmt(x.count)+' · '+pct(x.rate)+'</span><small>Demais: '+pct(x.other)+'</small></div>').join("")+'</div>'+note("Concursos que contêm todas as "+sel.length+" dezenas: "+fmt(r.overlap[sel.length])+" de "+fmt(r.K)+"."):"";
  const pages=Math.max(1,Math.ceil(r.K/10));s.page=Math.max(0,Math.min(s.page,pages-1));
  const rows=r.nearest.slice(s.page*10,s.page*10+10).map((e,i)=>'<tr><td>'+(s.page*10+i+1)+'</td><td>'+fmt(e.row[0])+' · '+date(e.row[1])+'</td><td>'+fmt(e.distance,1)+'°</td><td>'+fmt(e.alignment,1)+'°</td><td>'+fmt(e.moon,1)+'°</td><td>'+balls(e.row.slice(2,8),sel)+'</td>'+(sel.length?'<td>'+e.common.length+' / '+sel.length+'</td>':"")+'<td><button type="button" data-sky-compare="'+e.row[0]+'">Comparar</button></td></tr>').join("");
  el("sky-analysis").innerHTML='<div class="pattern-metrics">'+metric("Base histórica",fmt(r.baseN))+metric("Após filtro lunar",fmt(r.n))+metric("Amostra de céus próximos",fmt(r.K))+metric("Menor escore conjunto",fmt(first.distance,1)+"°")+'</div>'+note("Filtro: "+lunarModeLabels[r.lunarMode]+". Escore: 50% alinhamento · 30% posições · 20% fase lunar (pesos da métrica).")+'<div class="sky-nearest"><strong>Mais semelhante: #'+fmt(first.row[0])+' · '+date(first.row[1])+'</strong><span>'+lunarStage(first.sky.moonPhase).label+' · '+pct(first.sky.illumination)+' iluminada · diferença lunar '+fmt(first.moon,1)+'°</span>'+balls(first.row.slice(2,8),sel)+' <button type="button" data-sky-compare="'+first.row[0]+'">Comparar mapa completo</button></div><div id="sky-comparison"></div><h5>Dezenas mais recorrentes nos céus próximos</h5>'+note("Frequências observadas, não previsões. 10% é a referência uniforme por dezena. Demais = os outros concursos que passaram pelo mesmo filtro lunar."+(r.K<50?" Amostra pequena.":""))+'<div class="sky-rank-chart">'+ranked+'</div>'+selected+grid+'<details class="lab-method" id="sky-neighbors"><summary>Consultar os '+fmt(r.K)+' concursos com céu mais próximo</summary><div class="table-scroll sky-results"><table><thead><tr><th>Posição</th><th>Concurso</th><th>Escore</th><th>Alinhamento</th><th>Fase lunar Δ</th><th>Resultado</th>'+(sel.length?"<th>Em comum</th>":"")+'<th></th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="pagination"><span>Página '+(s.page+1)+' / '+pages+'</span><div class="controls"><button type="button" data-sky-page="-1"'+(s.page===0?" disabled":"")+'>Anterior</button><button type="button" data-sky-page="1"'+(s.page===pages-1?" disabled":"")+'>Próxima</button></div></div></details>';
}
function showComparison(id){
  const e=state.result?.nearest.find(x=>x.row[0]===id);if(!e||!state.engine)return;
  const z=eclipticChart(state.engine,e.row[1],state.hour);
  const components='<div class="pattern-metrics">'+metric("Escore conjunto",fmt(e.distance,1)+"°")+metric("Posições (9 astros)",fmt(e.position,1)+"°")+metric("Alinhamento (36 pares)",fmt(e.alignment,1)+"°")+metric("Diferença lunar",fmt(e.moon,1)+"°")+'</div>';
  const pairs='<details class="lab-method"><summary>Comparar os 36 ângulos entre pares de astros</summary><div class="table-scroll"><table><thead><tr><th>Par de astros</th><th>Referência</th><th>Histórico</th><th>Diferença</th></tr></thead><tbody>'+e.pairs.slice().sort((a,b)=>b.delta-a.delta).map(p=>'<tr><td>'+p.name+'</td><td>'+fmt(p.reference,1)+'°</td><td>'+fmt(p.historical,1)+'°</td><td>'+fmt(p.delta,1)+'°</td></tr>').join("")+'</tbody></table></div></details>';
  const positions='<details class="lab-method"><summary>Diferença de posição dos 9 astros</summary><div class="table-scroll"><table><thead><tr><th>Astro</th><th>Diferença angular</th></tr></thead><tbody>'+e.deltas.map(d=>'<tr><td>'+d.name+'</td><td>'+fmt(d.angle,1)+'°</td></tr>').join("")+'</tbody></table></div></details>';
  el("sky-comparison").innerHTML='<div class="sky-climate"><h5>Comparação · '+date(state.day)+' e '+date(e.row[1])+'</h5>'+note("Concurso "+fmt(e.row[0])+" · menor escore significa maior semelhança geométrica, não probabilidade.")+components+'<div class="sky-atlas sky-comparison-maps"><div><strong>Data de referência</strong>'+wheel(state.zodiac,state.target)+moonHeader(state.target)+'</div><div><strong>Concurso histórico</strong>'+wheel(z,e.sky)+moonHeader(e.sky)+'</div></div>'+pairs+positions+'<button type="button" data-sky-reference="'+e.row[1]+'">Usar esta data como referência</button> <button type="button" id="sky-close-comparison">Fechar</button></div>';
  el("sky-comparison").scrollIntoView?.({block:"nearest",behavior:"smooth"});
}
async function recalculate(){
  const owner=state,day=el("sky-date").value,hour=Number(el("sky-hour").value);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||day<"1996-03-11"||day>"2100-12-31"){
    owner.token++;owner.weatherAbort?.abort();owner.calculating=false;owner.target=null;el("sky-target").innerHTML="";el("sky-climate").innerHTML="";el("sky-analysis").innerHTML="";el("sky-status").textContent="Escolha uma data válida entre 1996 e 2100.";return;
  }
  owner.activated=true;const token=++owner.token;owner.calculating=true;owner.day=day;owner.hour=hour;owner.page=0;
  if(owner.cacheHour!==hour){owner.cache.clear();owner.cacheHour=hour;}
  owner.entries=selectSkyRows(owner.allRows,owner.scope,el("sky-period").value).map(row=>({row,sky:owner.cache.get(row[1])||null}));
  const entries=owner.entries.filter(e=>e.row[1]<day);
  el("sky-context").textContent=fmt(entries.length)+" concursos anteriores à data-alvo no recorte · São Paulo · "+pad(hour)+":00 UTC−03 (hora de referência).";
  el("sky-analysis").innerHTML="";el("sky-target").innerHTML=note("Calculando mapa astronômico…");el("sky-status").textContent="Reconstruindo as configurações celestes…";
  requestWeather(owner,token,day,hour);
  try{
    const A=await loadAstronomy();if(state!==owner||token!==owner.token)return;
    owner.engine=A;owner.target=calculateSky(A,day,hour);owner.zodiac=eclipticChart(A,day,hour);
    el("sky-target").innerHTML='<div class="sky-reference-head"><strong>'+date(day)+' · '+pad(hour)+':00</strong><span>'+owner.target.planetCount+' de 7 planetas acima do horizonte</span></div>'+moonHeader(owner.target)+fullMap(owner.target,owner.zodiac)+(day<PAULISTA?note("Data anterior ao marco da sede: reconstrução para São Paulo, sem identificação do local efetivo do sorteio."):"");
    for(let i=0;i<entries.length;i++){
      if(state!==owner||token!==owner.token)return;
      const e=entries[i];if(!e.sky){e.sky=owner.cache.get(e.row[1])||calculateSky(A,e.row[1],hour);owner.cache.set(e.row[1],e.sky);}
      if(i%25===0){el("sky-status").textContent="Calculando "+fmt(i+1)+" / "+fmt(entries.length)+" céus históricos…";await pause();}
    }
    if(state===owner&&token===owner.token){owner.calculating=false;el("sky-status").textContent=fmt(entries.length)+" configurações comparadas conjuntamente.";renderAnalysis();}
  }catch(err){if(state===owner&&token===owner.token){owner.calculating=false;el("sky-status").textContent="Não foi possível calcular o céu.";el("sky-target").innerHTML=note("Tente escolher novamente a data ou recarregar a página.");console.warn(err);}}
}
export function setSkySelection(numbers){
  if(!numbers.length)return false;
  pendingSelection=numbers.slice();
  if(!state?.root)return false;
  el("sky-personal").value=numbers.map(pad).join(" ");pendingSelection=null;
  if(!state.activated)recalculate();else renderAnalysis();
  state.root.scrollIntoView?.({block:"start",behavior:"smooth"});return true;
}
export function renderCelestial(root,rows,scope){
  let hash=2166136261;for(const r of rows)for(let i=0;i<8;i++)hash=Math.imul(hash^(i===1?Number(r[i].replaceAll("-","")):r[i]),16777619);
  const key=scope+":"+rows.length+":"+hash;
  if(state?.root===root&&state.key===key)return;
  if(state?.root!==root){
    if(state){state.token++;state.weatherAbort?.abort();state.observer?.disconnect();}
    state={root,key,allRows:rows,scope,token:0,cache:new Map(),cacheHour:null,activated:false,calculating:false,page:0};
    root.innerHTML=markup();
    if(pendingSelection){el("sky-personal").value=pendingSelection.map(pad).join(" ");pendingSelection=null;}
    root.onchange=e=>{
      if(["sky-date","sky-hour","sky-period"].includes(e.target.id))recalculate();
      else if(["sky-size","sky-lunar-mode"].includes(e.target.id)){state.page=0;renderAnalysis();}
    };
    root.oninput=e=>{if(e.target.id==="sky-personal"){state.page=0;renderAnalysis();}};
    root.onclick=e=>{
      const cmp=e.target.closest("[data-sky-compare]");if(cmp){showComparison(Number(cmp.dataset.skyCompare));return;}
      const ref=e.target.closest("[data-sky-reference]");if(ref){el("sky-date").value=ref.dataset.skyReference;recalculate();state.root.scrollIntoView?.({behavior:"smooth",block:"start"});return;}
      if(e.target.closest("#sky-close-comparison")){el("sky-comparison").innerHTML="";return;}
      const p=e.target.closest("[data-sky-page]");if(p){state.page+=Number(p.dataset.skyPage);renderAnalysis();const d=el("sky-neighbors");if(d)d.open=true;}
    };
    if(typeof IntersectionObserver==="function"){
      const own=state;own.observer=new IntersectionObserver(v=>{if(v.some(x=>x.isIntersecting)&&state===own){own.observer.disconnect();if(!own.activated)recalculate();}},{rootMargin:"180px"});
      own.observer.observe(root);
    }else recalculate();
  }else{Object.assign(state,{allRows:rows,scope,key});if(state.activated)recalculate();}
}
