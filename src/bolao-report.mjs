/* Relatório documental de conferência; não inclui valores de cotas nem presume bilhetes registrados. */
import {formatDate,PRIZE_NAMES} from "./bolao-checker-model.mjs?v=conferencia-ao-vivo-v1";

const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const int=n=>Number(n).toLocaleString("pt-BR");
const decimal=n=>Number(n).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=n=>n===null||n===undefined?"—":n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const label=g=>g.id!==null&&g.id!==undefined?String(g.id).padStart(3,"0"):String(g.index+1).padStart(3,"0");
export function outcomeTitle(max){
  return max===6?"Você ganhou! Sena!":max===5?"Você ganhou! Quina!":max===4?"Você ganhou! Quadra!":"Infelizmente não foi dessa vez!";
}
export function participantSummary(games){
  const groupMap=new Map();
  for(const g of games){
    const name=g.group||"";
    if(!groupMap.has(name))groupMap.set(name,{name:name||"Sem identificação",anonymous:!name,games:0,total:0,best:0,distribution:Array(7).fill(0)});
    const row=groupMap.get(name);
    row.games++;row.total+=g.hits;row.best=Math.max(row.best,g.hits);row.distribution[g.hits]++;
  }
  return [...groupMap.values()].map(x=>({...x,average:x.total/x.games})).sort((a,b)=>b.best-a.best||b.average-a.average||a.name.localeCompare(b.name,"pt-BR"));
}
export function reportTitle(value){
  const title=String(value??"").replace(/\s+/g," ").trim().slice(0,100);
  return title||"Resultado do bolão";
}
function distributionChart(d){
  const largest=Math.max(1,...d),total=d.reduce((a,b)=>a+b,0);
  // As sete faixas são sempre apresentadas. As barras têm escalas comuns e valores explícitos.
  return '<figure class="pool-report-figure"><figcaption>Distribuição dos acertos</figcaption><div class="pool-report-chart" role="img" aria-label="'+esc(d.map((n,h)=>h+' acertos: '+n+' jogos').join("; "))+'">'+d.map((n,h)=>'<div class="pool-report-chart-col'+(h>=4?' prize':'')+'"><strong>'+int(n)+'</strong><div class="pool-report-chart-track"><div class="pool-report-chart-bar" style="height:'+Math.round(n/largest*10000)/100+'%"></div></div><span>'+h+' ac.</span><small>'+decimal(total?n/total*100:0)+'%</small></div>').join("")+'</div></figure>';
}
function participantTable(games){
  if(!games.some(g=>g.group))return "";
  const rows=participantSummary(games);
  return '<section class="pool-report-keep"><h3>Desempenho por participante</h3><table class="pool-report-participants"><thead><tr><th scope="col">Participante</th><th scope="col">Jogos</th><th scope="col">Acertos<br>totais</th><th scope="col">Média</th><th scope="col">Melhor</th><th scope="col">Sena</th><th scope="col">Quina</th><th scope="col">Quadra</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><th scope="row">'+esc(r.name)+'</th><td>'+int(r.games)+'</td><td>'+int(r.total)+'</td><td>'+decimal(r.average)+'</td><td>'+r.best+'/6</td>'+[6,5,4].map(h=>'<td'+(r.distribution[h]?' class="pool-report-prize-count"':'')+'>'+int(r.distribution[h])+'</td>').join("")+'</tr>').join("")+
    '</tbody></table><p class="pool-report-note">Ordem: melhor jogo, depois média de acertos por jogo. A média considera as diferentes quantidades de apostas.</p></section>';
}
function gamesTable(games,heading,hasGroups){
  return '<section class="pool-report-games"><h3>'+esc(heading)+'</h3><table class="pool-report-game-table'+(hasGroups?'':' no-groups')+'"><thead><tr><th scope="col">Jogo</th>'+(hasGroups?'<th scope="col">Participante</th>':'')+'<th scope="col">Dezenas</th><th scope="col">Acertos</th><th scope="col">Faixa</th></tr></thead><tbody>'+
  games.map(g=>'<tr class="'+(g.hits>=4?'pool-report-winner':'')+'"><td>'+esc(label(g))+'</td>'+(hasGroups?'<td>'+esc(g.group||"—")+'</td>':'')+'<td><span class="pool-report-game-numbers">'+g.nums.map(n=>'<span class="'+(g.matched.includes(n)?'pool-report-hit':'')+'">'+pad(n)+'</span>').join("")+'</span></td><td>'+g.hits+'/6</td><td>'+esc(PRIZE_NAMES[g.hits]||"—")+'</td></tr>').join("")+'</tbody></table></section>';
}
function rateio(result){
  const rates=result.rates||[];
  if(result.provisional)return '<section class="pool-report-keep"><h3>Rateio nacional</h3><p class="pool-report-note">Pendente de publicação oficial da CAIXA.</p></section>';
  if(!rates.length)return "";
  return '<section class="pool-report-keep"><h3>Rateio nacional oficial</h3><table class="pool-report-rateio"><thead><tr><th scope="col">Faixa</th><th scope="col">Ganhadores</th><th scope="col">Valor por aposta</th></tr></thead><tbody>'+rates.map(r=>'<tr><th scope="row">'+esc(PRIZE_NAMES[r.hits])+'</th><td>'+(r.winners===null||r.winners===undefined?"—":int(r.winners))+'</td><td>'+money(r.prize)+'</td></tr>').join("")+'</tbody></table><p class="pool-report-note">— = informação indisponível na fonte consultada. Não é uma divisão de cotas do bolão.</p></section>';
}
export function reportMarkup(summary,result,{title="",mode="full",duplicates=0,checkedAt=new Date()}={}){
  const {ranked,distribution,max,won,average,best}=summary,hasGroups=ranked.some(g=>g.group);
  const generated=new Date(checkedAt).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"});
  const full=mode!=="summary";
  const selected=won?ranked.filter(g=>g.hits>=4):best.slice(0,8);
  // Mesmo o resumo preserva todos os jogos com premiação; nenhum ganhador é omitido.
  const visible=full?ranked:selected;
  const heading=full?"Conferência detalhada de todos os jogos":won?(result.provisional?"Jogos com acertos de premiação provisórios":"Jogos premiados"):"Jogos com mais acertos";
  const neutral=won?int(won)+" jogo(s) com pelo menos quatro acertos.":"Nenhum jogo atingiu quatro ou mais acertos.";
  return '<div class="pool-report-heading"><h2>'+esc(reportTitle(title))+'</h2><p>Concurso <strong>'+result.contest+'</strong> · '+formatDate(result.date)+'</p><div class="pool-report-drawn" aria-label="Dezenas sorteadas">'+result.nums.map(n=>'<span>'+pad(n)+'</span>').join("")+'</div></div>'+
    (result.provisional?'<p class="pool-provisional"><strong>RESULTADO PROVISÓRIO</strong> · Dezenas informadas manualmente, não confirmadas pela CAIXA. Confira o resultado oficial antes de considerar qualquer premiação.</p>':"")+
    '<div class="pool-report-notification '+(won?"win":"loss")+'"><strong>'+esc(result.provisional?(won?"Acertos provisórios · "+PRIZE_NAMES[max]:"Resultado provisório · sem premiação nesta conferência"):outcomeTitle(max))+'</strong><span>'+neutral+'</span></div>'+
    '<div class="pool-report-metrics">'+[[int(ranked.length),"Jogos conferidos"],[int(won),result.provisional?"Jogos com acertos de premiação":"Jogos premiados"],[max+"/6","Melhor resultado"],[decimal(average),"Média de acertos"]].map(([v,l])=>'<div><strong>'+v+'</strong><span>'+l+'</span></div>').join("")+'</div>'+
    '<div class="pool-report-overview">'+distributionChart(distribution)+rateio(result)+'</div>'+
    participantTable(ranked)+
    (duplicates?'<p class="pool-report-note">'+int(duplicates)+' ocorrência(s) de combinações repetidas; cada linha conta separadamente.</p>':"")+
    (ranked.some(g=>g.nums.length>6)?'<p class="pool-report-note">Apostas múltiplas: a faixa é a maior atingida por jogo; não são calculados os prêmios das combinações internas.</p>':"")+
    '<p class="pool-report-note pool-report-legend"><span class="pool-report-hit">00</span> Acerto destacado em verde. Jogos ordenados pela quantidade de acertos.</p>'+
    gamesTable(visible,heading,hasGroups)+
    (!full&&!won&&best.length>visible.length?'<p class="pool-report-note">Resumo: exibidos '+int(visible.length)+' de '+int(best.length)+' jogos empatados na melhor faixa. Escolha o relatório completo para todos.</p>':"")+
    '<div class="pool-report-footer"><p><strong>Fonte:</strong> '+esc(result.source)+' · Consulta: '+esc(generated)+' (Brasília).</p><p>Conferência das combinações informadas; eventual prêmio depende do bilhete registrado e do rateio oficial. <a href="https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx">Consultar Loterias CAIXA</a>.</p><p>Mega Predictor · <a href="https://mmillenaa.github.io/mega-predictor/">mmillenaa.github.io/mega-predictor/</a> · Projeto independente.</p></div>';
}
export function printPoolReport(summary,result,options,{doc=document,win=window}={}){
  const target=doc.getElementById("pool-print-report");
  if(!target||!doc.body||typeof win.print!=="function")return false;
  const previousTitle=doc.title;
  const clean=()=>{
    doc.body.classList.remove("pool-report-print");
    target.innerHTML="";
    doc.title=previousTitle;
    win.removeEventListener("afterprint",clean);
  };
  target.innerHTML=reportMarkup(summary,result,options);
  doc.title=(result.provisional?"RESULTADO PROVISÓRIO":"RESULTADO")+" - Mega Predictor - Concurso "+result.contest;
  doc.body.classList.add("pool-report-print");
  win.addEventListener("afterprint",clean,{once:true});
  try{win.print();}catch(err){clean();throw err;}
  return true;
}
