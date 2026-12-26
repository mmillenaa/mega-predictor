// "Magnetismo" é somente uma metáfora para coocorrência histórica.
import {edition} from "./data.mjs";
export function affinityRows(rows,scope){
  return rows.filter(r=>scope==="all"||(scope==="virada"?edition(r)!==null:edition(r)===null)).slice().sort((a,b)=>b[0]-a[0]);
}
export function numericMagnetism(rows,selection){
  const selected=[...selection];
  if(selected.length>6||new Set(selected).size!==selected.length||selected.some(n=>!Number.isInteger(n)||n<1||n>60))throw Error("Seleção inválida.");
  const supporting=rows.filter(r=>selected.every(n=>r.slice(2,8).includes(n)));
  const counts=Array(61).fill(0);
  for(const r of supporting)for(const n of r.slice(2,8))counts[n]++;
  const reference=selected.length<6?(6-selected.length)/(60-selected.length):null;
  const candidates=selected.length<6?counts.slice(1).map((count,i)=>({number:i+1,count,rate:supporting.length?count/supporting.length:null,reference})).filter(c=>!selected.includes(c.number)).sort((a,b)=>b.count-a.count||a.number-b.number):[];
  return {selected,supporting,n:rows.length,candidates,reference};
}
const fmt=n=>n.toLocaleString("pt-BR");
const pct=n=>n==null?"—":(100*n).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
const pad=n=>String(n).padStart(2,"0");
const date=s=>s.split("-").reverse().join("/");
const balls=a=>'<span class="pattern-balls">'+a.map(n=>'<span class="pattern-ball">'+pad(n)+'</span>').join("")+'</span>';
const note=s=>'<p class="note">'+s+'</p>';
let state=null;
const el=id=>state.root.querySelector("#"+id);
const markup=()=>`
  <h3>Magnetismo numérico</h3>
  <p>Escolha uma dezena e explore quais outras apareceram juntas no mesmo concurso. Cada novo número restringe a consulta a sorteios que contêm <strong>todo o conjunto</strong> escolhido.</p>
  <div class="magnet-controls nao-imprime"><div class="field"><label for="magnet-number">Adicionar uma dezena</label><select id="magnet-number"></select></div><button type="button" id="magnet-add">Adicionar</button><button type="button" id="magnet-clear">Recomeçar</button></div>
  <div id="magnet-result"></div>
  <p class="note"><strong>Magnetismo é uma metáfora.</strong> As associações são contagens retrospectivas, não forças físicas, recomendações ou probabilidades superiores. Ao completar seis dezenas com suporte positivo, o conjunto corresponde a um resultado já sorteado.</p>
`;
function table(candidates,allow){
  return '<div class="table-scroll"><table class="magnet-table"><thead><tr><th>Dezena</th><th>Concursos juntos</th><th>Frequência condicional</th><th></th></tr></thead><tbody>'+candidates.map(c=>'<tr><td>'+balls([c.number])+'</td><td>'+fmt(c.count)+'</td><td>'+pct(c.rate)+'</td><td><button type="button" data-magnet-add="'+c.number+'"'+(!allow?" disabled":"")+'>Adicionar</button></td></tr>').join("")+'</tbody></table></div>';
}
function render(){
  const m=numericMagnetism(state.rows,state.selection),N=m.supporting.length;
  el("magnet-number").innerHTML=Array.from({length:60},(_,i)=>i+1).filter(n=>!m.selected.includes(n)).map(n=>'<option value="'+n+'">'+pad(n)+'</option>').join("");
  el("magnet-add").disabled=m.selected.length===6||!state.rows.length;el("magnet-number").disabled=el("magnet-add").disabled;
  const chain=m.selected.length?'<div class="magnet-chain">'+m.selected.map((n,i)=>(i?'<span class="magnet-arrow" aria-hidden="true">→</span>':"")+'<button type="button" class="magnet-chip" data-magnet-remove="'+n+'" aria-label="Remover '+pad(n)+'">'+pad(n)+' ×</button>').join("")+'</div>':note("Escolha sua primeira dezena.");
  let content=chain+'<div class="pattern-metrics"><div class="pattern-metric"><small>Dezenas selecionadas</small><strong>'+m.selected.length+' / 6</strong></div><div class="pattern-metric"><small>Concursos com todo o conjunto</small><strong>'+fmt(N)+' / '+fmt(m.n)+'</strong></div></div>';
  if(m.selected.length&&m.selected.length<6&&N){
    const top=m.candidates.slice(0,10);
    content+='<h4>Dezenas que mais apareceram com o conjunto</h4>'+note("Na referência uniforme, dada a presença das "+m.selected.length+" selecionadas, cada outra dezena teria "+pct(m.reference)+" de chance de aparecer. A coluna histórica usa "+fmt(N)+" concursos como denominador."+(N<50?" Atenção: amostra pequena.":""))+table(top,true)+'<details class="lab-method"><summary>Ver demais '+fmt(m.candidates.length-top.length)+' dezenas</summary>'+table(m.candidates.slice(10),true)+'</details>';
  }else if(m.selected.length&&!N)content+=note("Nenhum concurso contém todo o conjunto. Não há suporte histórico para continuar a cadeia; isso não torna a combinação impossível.");
  else if(m.selected.length===6)content+=note("Cadeia completa: "+fmt(N)+" resultado(s) idêntico(s) na base.");
  if(m.selected.length&&N){
    const pages=Math.max(1,Math.ceil(N/10));state.page=Math.min(state.page,pages-1);const rows=m.supporting.slice(state.page*10,state.page*10+10);
    content+='<details class="lab-method" id="magnet-history"><summary>Consultar os '+fmt(N)+' concursos com este conjunto</summary><div class="table-scroll"><table class="magnet-table"><thead><tr><th>Concurso</th><th>Data</th><th>Resultado</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+fmt(r[0])+'</td><td>'+date(r[1])+'</td><td>'+balls(r.slice(2,8))+'</td></tr>').join("")+'</tbody></table></div><div class="pagination"><span>Página '+(state.page+1)+' / '+pages+'</span><div class="controls"><button type="button" data-magnet-page="-1"'+(state.page===0?" disabled":"")+'>Anterior</button><button type="button" data-magnet-page="1"'+(state.page===pages-1?" disabled":"")+'>Próxima</button></div></div></details>';
  }
  el("magnet-result").innerHTML=content;
}
function choose(n){
  if(Number.isInteger(n)&&n>=1&&n<=60&&state.selection.length<6&&!state.selection.includes(n)){state.selection.push(n);state.page=0;render();}
}
export function renderMagnetism(root,rows,scope){
  let hash=2166136261;for(const r of rows)for(let i=0;i<8;i++)hash=Math.imul(hash^(i===1?Number(r[i].replaceAll("-","")):r[i]),16777619);
  const key=scope+":"+rows.length+":"+hash;
  if(state?.root===root&&state.key===key)return;
  if(state?.root!==root){
    state={root,rows:[],selection:[],page:0,key};root.innerHTML=markup();
    root.onclick=e=>{
      const add=e.target.closest("[data-magnet-add]");if(add){choose(Number(add.dataset.magnetAdd));return;}
      const remove=e.target.closest("[data-magnet-remove]");if(remove){state.selection=state.selection.filter(n=>n!==Number(remove.dataset.magnetRemove));state.page=0;render();return;}
      if(e.target.closest("#magnet-add")){choose(Number(el("magnet-number").value));return;}
      if(e.target.closest("#magnet-clear")){state.selection=[];state.page=0;render();return;}
      const p=e.target.closest("[data-magnet-page]");if(p){state.page=Math.max(0,state.page+Number(p.dataset.magnetPage));render();const d=el("magnet-history");if(d)d.open=true;}
    };
  }
  state.rows=affinityRows(rows,scope);state.key=key;state.page=0;render();
}
