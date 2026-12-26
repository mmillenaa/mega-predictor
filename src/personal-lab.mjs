import {parseSelection,selectedHistory,filterMatches} from "./selected-numbers-model.mjs?v=personal-v3";
import {selectCalculatorRows} from "./pattern-calculator-model.mjs?v=lab-v1";
import {setScenarioFixed} from "./scenario-lab.mjs?v=forecaster-v2";

const PAGE_SIZE=20;
let state=null;
const pad=n=>String(n).padStart(2,"0");
const fmt=n=>Number(n).toLocaleString("pt-BR",{maximumFractionDigits:2});
const date=s=>s.split("-").reverse().join("/");
const pct=(a,b)=>b?fmt(100*a/b)+"%":"—";
const note=s=>'<p class="note">'+s+'</p>';
const el=id=>state.root.querySelector("#"+id);
const metric=(l,v)=>'<div class="pattern-metric"><small>'+l+'</small><strong>'+v+'</strong></div>';
const table=(headers,rows)=>'<div class="table-scroll"><table class="pattern-ranking personal-table"><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>i===0?'<th scope="row">'+x+'</th>':'<td>'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
function balls(a,hit=[]){return '<span class="pattern-balls">'+a.map(n=>'<span class="pattern-ball'+(hit.includes(n)?" is-hit":"")+'">'+pad(n)+'</span>').join("")+'</span>';}
const markup=()=>`
  <h3>Seus números na história</h3>
  <p>Digite ou marque até seis dezenas para encontrar os concursos que mais se aproximam dessa seleção. Veja ocorrências individuais, coincidências de duas a seis dezenas e semelhanças entre configurações no período escolhido no topo do site.</p>
  <div class="field personal-input"><label for="personal-numbers">Suas dezenas</label><input id="personal-numbers" type="text" maxlength="60" placeholder="Ex.: 01 09 25 37 43 58" inputmode="text" autocomplete="off"></div>
  <div class="personal-grid-actions"><span class="note" id="personal-count" aria-live="polite">0 de 6 selecionadas</span><button type="button" id="personal-clear">Limpar</button></div>
  <div class="personal-slip" role="group" aria-label="Seleção de dezenas de 01 a 60">${Array.from({length:60},(_,i)=>'<button type="button" data-personal-n="'+(i+1)+'" aria-pressed="false">['+pad(i+1)+']</button>').join("")}</div>
  <p class="note" id="personal-context" aria-live="polite"></p>
  <p class="note" id="personal-error" aria-live="polite"></p>
  <div id="personal-summary"></div>
  <div id="personal-alerts" aria-live="polite"></div>
  <div id="personal-structure"></div>
  <button type="button" id="personal-transfer" disabled>Usar como dezenas fixas no cenário experimental</button>
  <div id="personal-details"></div>
  <div id="personal-matches"></div>
  <p class="note"><strong>Consulta documental.</strong> A consulta identifica resultados sorteados, não as apostas registradas por outras pessoas. A repetição ou ausência de uma combinação no passado não aumenta nem reduz sua chance futura no modelo de sorteios uniformes e independentes. A seleção não é avaliada como boa ou ruim para apostar.</p>`;
function updateGrid(numbers){
  for(const b of state.root.querySelectorAll("[data-personal-n]"))b.setAttribute("aria-pressed",String(numbers.includes(Number(b.dataset.personalN))));
  el("personal-count").textContent=numbers.length+" de 6 selecionadas";
}
function detailHTML(m){
  const singles=m.singles.map(x=>[balls([x.number],[x.number]),fmt(x.count),pct(x.count,m.n),x.last?"#"+x.last[0]+" · "+date(x.last[1]):"—",x.absence===null?"Sem aparição":fmt(x.absence)]);
  const groups=k=>m.groups.filter(g=>g.values.length===k).map(g=>{
    const v=g.values,desc=k===2?"Distância "+(v[1]-v[0]):(v[1]-v[0]===v[2]-v[1]?"Progressão de razão "+(v[1]-v[0]):"Não é progressão");
    return [balls(v,v),desc,fmt(g.count),pct(g.count,m.n),g.last?"#"+g.last[0]+" · "+date(g.last[1]):"—",'<button type="button" data-personal-group="'+v.join(",")+'"'+(g.count?"":" disabled")+'>Consultar</button>'];
  });
  return '<details class="lab-method"><summary>Ocorrências de cada dezena selecionada</summary>'+
    table(["Dezena","Aparições","Frequência","Última aparição","Ausência (concursos elegíveis)"],singles)+'</details>'+
    (m.numbers.length>=2?'<details class="lab-method"><summary>Combinações de duas dezenas · coocorrências</summary>'+table(["Par","Diferença","Ocorrências","Frequência","Última ocorrência","Concursos"],groups(2))+'</details>':"")+
    (m.numbers.length>=3?'<details class="lab-method"><summary>Combinações de três dezenas · coocorrências</summary>'+table(["Trio","Sequência","Ocorrências","Frequência","Última ocorrência","Concursos"],groups(3))+'</details>':"");
}
const structureLabels={twins:"Gêmeos estruturais",sameSum:"Mesma soma",sameProfile:"Mesmo perfil de proximidade e soma",nearest:"Até 10 mais próximos pelos intervalos"};
const record=r=>"#"+fmt(r[0])+" · "+date(r[1]);
const datesOf=rows=>rows.slice().sort((a,b)=>a[0]-b[0]).slice(-3).map(record).join(" · ")+(rows.length>3?" · e outros "+fmt(rows.length-3):"");
const occurrence=n=>fmt(n)+(n===1?" ocorrência":" ocorrências");
function reportAlerts(m){
  if(m.numbers.length!==6)return;
  const allSix=m.matches.filter(x=>x.count===6).map(x=>x.row);
  const best=m.best>0?m.dist[m.best]:0;
  const exactText=m.complete
    ?'<strong>Combinação idêntica já sorteada '+fmt(m.complete)+(m.complete===1?' vez':' vezes')+'.</strong><p>'+datesOf(allSix)+'</p><button type="button" data-personal-overlap="6">Ver resultados idênticos</button>'
    :'<strong>Nenhum resultado idêntico encontrado.</strong><p>As seis dezenas não apareceram juntas nos '+fmt(m.n)+' concursos deste recorte.</p>';
  const closeText=best?'<p class="personal-closest"><strong>Maior coincidência:</strong> '+m.best+' de 6 dezenas · '+fmt(best)+' '+(best===1?"concurso":"concursos")+'. <button type="button" data-personal-overlap="best">Ver os mais próximos</button></p>':'';
  const groups=m.largeGroups;
  const groupHTML=groups.map(g=>{
    const repeated=g.consecutive.length;
    const consecutiveText=repeated?'<p class="personal-consecutive"><strong>Repetição em concursos consecutivos!</strong> '+g.consecutive.slice(-3).map(([a,b])=>record(a)+" e "+record(b)).join("; ")+(repeated>3?" · e outros "+fmt(repeated-3)+" pares":"")+'.</p>':"";
    return '<article class="personal-alert-group"><div class="personal-alert-group-top">'+balls(g.values,g.values)+'<strong>'+occurrence(g.count)+'</strong></div><p class="personal-alert-dates">'+datesOf(g.rows)+'</p>'+consecutiveText+'<button type="button" data-personal-group="'+g.values.join(",")+'">Ver todos os concursos deste '+(g.values.length===5?"quinteto":"quarteto")+'</button></article>';
  }).join("");
  el("personal-alerts").innerHTML='<section class="personal-alert-box'+(m.complete||groups.length?" has-match":"")+'"><h4>Alertas históricos da sua seleção</h4><div class="personal-exact">'+exactText+closeText+'</div><h5>Quartetos e quintetos encontrados</h5>'+(groups.length?groupHTML:note("Nenhum subconjunto de quatro ou cinco dezenas foi encontrado neste recorte."))+note("Os grupos são contados separadamente: um concurso pode conter mais de um deles. As coincidências são documentais, não um sinal de maior chance futura.")+'</section>';
  const shape=m.structure;
  const metrics=[
    ["twins",shape.twins.length,"Mesmos cinco intervalos, na mesma ordem, com números diferentes."],
    ["sameSum",shape.sameSum.length,"Mesmo total exato de "+fmt(shape.total)+" (inclui jogos idênticos)."],
    ["sameProfile",shape.sameProfile.length,"Mesmas distâncias 1–3 presentes entre pares e mesma faixa de soma (inclui jogos idênticos)."]
  ];
  const similarity=metrics.map(([key,n,desc])=>'<article class="personal-structure-stat"><strong>'+structureLabels[key]+'</strong><b>'+fmt(n)+'</b><p class="note">'+desc+'</p><button type="button" data-personal-structure="'+key+'"'+(n?"":" disabled")+'>Consultar concursos</button></article>').join("");
  const closest=shape.nearest[0];
  el("personal-structure").innerHTML='<section class="personal-shape"><h4>DNA numérico da combinação</h4><div class="personal-shape-points"><div><small>Soma das seis dezenas</small><strong>'+fmt(shape.total)+'</strong></div><div><small>Diferenças entre as dezenas ordenadas</small><strong>'+shape.gaps.join(" · ")+'</strong></div></div>'+note(shape.profileLabel)+'<div class="personal-structure-grid">'+similarity+'</div>'+(closest?'<div class="personal-structure-nearest"><h5>Configuração mais próxima pelos intervalos</h5><div class="personal-alert-group-top">'+balls(closest.row.slice(2,8),closest.common)+'<strong>'+record(closest.row)+'</strong></div><p>Intervalos: '+closest.gaps.join(" · ")+' · soma '+fmt(closest.sum)+' · diferença total dos intervalos '+fmt(closest.gapDistance)+' · diferença da soma '+fmt(closest.sumDistance)+'.</p><button type="button" data-personal-structure="nearest">Ver até 10 configurações semelhantes</button></div>':"")+note("Método: ordenamos as seis dezenas e somamos as diferenças absolutas entre os cinco intervalos correspondentes. Menor valor significa maior semelhança geométrica. Empates são ordenados pela diferença absoluta das somas e depois pelo concurso mais recente. Não é uma medida de probabilidade.")+'</section>';
}
function drawMatches(){
  const m=state.model;if(!m)return;
  const all=filterMatches(m,{overlap:state.overlap,group:state.group,structure:state.structure});
  const pages=Math.max(1,Math.ceil(all.length/PAGE_SIZE));state.page=Math.min(state.page,pages-1);
  const current=all.slice(state.page*PAGE_SIZE,(state.page+1)*PAGE_SIZE);
  const filterLabel=state.structure?structureLabels[state.structure]:state.group?"Contêm "+state.group.map(pad).join(" – "):state.overlap==="best"?"Maior coincidência observada":state.overlap==="all"?"Todos com ao menos uma dezena":state.overlap+" de "+m.numbers.length+" em comum";
  const options='<div class="personal-match-controls nao-imprime"><div class="field"><label for="personal-overlap">Mostrar concursos</label><select id="personal-overlap"><option value="best"'+(!state.group&&!state.structure&&state.overlap==="best"?" selected":"")+'>Mais próximos</option><option value="all"'+(!state.group&&!state.structure&&state.overlap==="all"?" selected":"")+'>Todos com coincidência</option>'+Array.from({length:m.numbers.length+1},(_,i)=>m.numbers.length-i).map(i=>'<option value="'+i+'"'+(!state.group&&!state.structure&&String(i)===state.overlap?" selected":"")+'>'+i+' de '+m.numbers.length+' em comum</option>').join("")+(state.group?'<option value="group" selected>Grupo consultado</option>':"")+(state.structure?'<option value="structure" selected>'+structureLabels[state.structure]+'</option>':"")+'</select></div></div>';
  const rows=current.map(x=>{
    const base=[String(x.row[0]),date(x.row[1]),balls(x.row.slice(2,8),x.common),x.count+" / "+m.numbers.length];
    return state.structure?[...base,fmt(x.sum),x.gaps.join(" · "),fmt(x.gapDistance),fmt(x.sumDistance)]:base;
  });
  const headers=["Concurso","Data","Dezenas sorteadas","Em comum"];
  if(state.structure)headers.push("Soma","Intervalos","Dif. intervalos","Dif. soma");
  el("personal-matches").innerHTML='<h4>Concursos correspondentes</h4>'+options+note(filterLabel+" · "+fmt(all.length)+" registro(s). As dezenas de sua seleção estão destacadas.")+
    (current.length?table(headers,rows):note("Nenhum concurso corresponde a essa seleção no recorte. "))+
    (pages>1?'<div class="pattern-page nao-imprime"><small>Página '+(state.page+1)+' / '+pages+'</small><div><button type="button" data-personal-page="-1"'+(state.page===0?" disabled":"")+'>Anterior</button><button type="button" data-personal-page="1"'+(state.page>=pages-1?" disabled":"")+'>Próxima</button></div></div>':"");
}
function renderResult(){
  const parsed=parseSelection(el("personal-numbers").value,{min:0,max:6});
  el("personal-numbers").setAttribute("aria-invalid",String(Boolean(parsed.error)));
  el("personal-error").textContent=parsed.error||"";
  state.model=null;
  el("personal-details").innerHTML="";el("personal-matches").innerHTML="";el("personal-alerts").innerHTML="";el("personal-structure").innerHTML="";
  el("personal-transfer").disabled=Boolean(parsed.error)||!parsed.numbers.length;
  if(parsed.error){updateGrid([]);el("personal-summary").innerHTML="";return;}
  state.selected=parsed.numbers;
  updateGrid(state.selected);
  if(!state.selected.length){el("personal-summary").innerHTML=note("Selecione dezenas para consultar a história.");return;}
  const m=selectedHistory(state.rows,state.selected);state.model=m;
  if(!m.n){el("personal-summary").innerHTML=note("Nenhum concurso no recorte selecionado.");return;}
  const exact=m.numbers.length===6?"Combinações idênticas":"Concursos com todas as selecionadas";
  el("personal-summary").innerHTML='<div class="pattern-metrics">'+metric("Concursos consultados",fmt(m.n))+metric("Maior coincidência",m.best+" / "+m.numbers.length)+metric(exact,fmt(m.complete))+'</div>'+
    '<div class="personal-overlap-grid">'+m.dist.map((n,i)=>'<button type="button" data-personal-overlap="'+i+'"><strong>'+i+' em comum</strong><span>'+fmt(n)+' · '+pct(n,m.n)+'</span></button>').join("")+'</div>'+
    note("Clique numa quantidade de coincidências para consultar os concursos correspondentes.");
  reportAlerts(m);
  el("personal-details").innerHTML=detailHTML(m);
  drawMatches();
}
function newSelection(){
  state.overlap="best";state.group=null;state.structure=null;state.page=0;
  renderResult();
}
function setSelection(numbers){el("personal-numbers").value=numbers.map(pad).join(" ");newSelection();}
export function renderPersonalHistory(root,rows,scope){
  let hash=2166136261;
  for(const r of rows)for(let j=0;j<8;j++)hash=Math.imul(hash^(j===1?Number(r[j].replaceAll("-","")):r[j]),16777619);
  const key=scope+":"+rows.length+":"+hash;
  if(state?.root===root&&state.key===key)return;
  if(state?.root!==root){
    state={root,rows:[],scope,model:null,selected:[],overlap:"best",group:null,structure:null,page:0};
    root.innerHTML=markup();
    root.oninput=e=>{if(e.target.id==="personal-numbers")newSelection();};
    root.onchange=e=>{if(e.target.id==="personal-overlap"){state.group=null;state.structure=null;state.overlap=["group","structure"].includes(e.target.value)?"best":e.target.value;state.page=0;drawMatches();}};
    root.onclick=e=>{
      const cell=e.target.closest("[data-personal-n]");
      if(cell){
        const p=parseSelection(el("personal-numbers").value,{min:0,max:6});
        if(p.error){el("personal-error").textContent="Corrija as dezenas digitadas antes de usar a grade.";return;}
        const n=Number(cell.dataset.personalN),a=p.numbers.slice();
        if(a.includes(n))a.splice(a.indexOf(n),1);
        else if(a.length<6)a.push(n);
        else{el("personal-error").textContent="Você selecionou seis dezenas. Desmarque uma para escolher outra.";return;}
        setSelection(a.sort((x,y)=>x-y));return;
      }
      if(e.target.closest("#personal-clear")){setSelection([]);return;}
      if(e.target.closest("#personal-transfer")){
        if(state.selected.length&&setScenarioFixed(state.selected))return;
        el("personal-error").textContent="Abra a calculadora de padrões para explorar a seleção.";return;
      }
      const overlap=e.target.closest("[data-personal-overlap]");
      if(overlap){state.overlap=overlap.dataset.personalOverlap;state.group=null;state.structure=null;state.page=0;drawMatches();el("personal-matches").scrollIntoView?.({block:"start",behavior:"smooth"});return;}
      const group=e.target.closest("[data-personal-group]");
      if(group){state.group=group.dataset.personalGroup.split(",").map(Number);state.structure=null;state.page=0;drawMatches();el("personal-matches").scrollIntoView?.({block:"start",behavior:"smooth"});return;}
      const structure=e.target.closest("[data-personal-structure]");
      if(structure){state.structure=structure.dataset.personalStructure;state.group=null;state.page=0;drawMatches();el("personal-matches").scrollIntoView?.({block:"start",behavior:"smooth"});return;}
      const page=e.target.closest("[data-personal-page]");
      if(page){state.page=Math.max(0,state.page+Number(page.dataset.personalPage));drawMatches();}
    };
  }
  state.rows=selectCalculatorRows(rows,scope,"all");state.scope=scope;state.key=key;
  const a=state.rows;
  const label={all:"Todos os concursos",regular:"Mega-Sena comum",virada:"Mega da Virada"}[scope];
  el("personal-context").textContent=label+" · "+fmt(a.length)+(a.length===1?" concurso":" concursos")+" no recorte global"+(a.length?" · "+date(a[0][1])+" – "+date(a.at(-1)[1]):"")+".";
  state.overlap="best";state.group=null;state.structure=null;state.page=0;
  renderResult();
}
