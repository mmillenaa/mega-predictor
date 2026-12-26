import {pairsWithGap} from "./proximidade.mjs?v=fases-20261225";
// Periodização documental: datas reais de concursos, anúncios, publicações e
// mudanças de calendário. Uma publicação não prova a data da adoção da tecnologia.
export const TRANSITION_CONTEST=1140;
export const HISTORICAL_ERAS=Object.freeze([
 {id:"origem",start:"1996-03-11",contest:1,title:"Início da Mega-Sena",kind:"Início da série",
  description:"A modalidade começou em 11 de março de 1996. A documentação técnica dos primeiros anos é incompleta: não há, nas fontes consultadas, comprovação do equipamento, peso e diâmetro das bolas de todos os concursos.",
  sources:[["CAIXA · 30 anos da Mega-Sena","https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2026/03-MAR%C3%87O/Em-30-anos%2C-Mega-Sena-movimentou-R%24-115-bilh%C3%B5es.aspx"],["Folha de S.Paulo · 11/03/1996","https://www1.folha.uol.com.br/fsp/1996/3/11/cotidiano/22.html"]]},
 {id:"dois-globos",start:"1999-10-24",contest:190,title:"Dois globos documentados",kind:"Registro documental",
  description:"No concurso 190, uma notícia contemporânea registrou o uso de dois globos no Caminhão da Sorte e a atuação humana no acionamento do equipamento. Descrições secundárias relatam a combinação dos algarismos da dezena e da unidade, tornando 00 equivalente a 60 e rejeitando repetições. O registro atesta o uso nessa data; não comprova que o sistema tenha começado naquele dia. Acionar o globo não é escolher livremente uma bola à mão.",
  sources:[["Diário do Grande ABC · 24/10/1999","https://www.dgabc.com.br/Noticia/252822/premio-da-mega-sena-fica-acumulado"],["Descrição secundária do mecanismo antigo","https://pt.wikipedia.org/wiki/Mega-Sena"]]},
 {id:"dois-semanais",start:"2001-08-01",contest:283,title:"Dois sorteios semanais",kind:"Mudança de calendário",
  description:"A partir de agosto de 2001, a frequência regular passou de uma para duas extrações semanais. O dia 1º de agosto é confirmado pela imprensa e pela pesquisa acadêmica baseada em dados da CAIXA. Isso aumenta o número de observações anuais, sem indicar uma alteração da seleção física das bolas.",
  sources:[["Folha de S.Paulo · 27/07/2001","https://www1.folha.uol.com.br/fsp/cotidian/ff2707200124.htm"],["Estudo acadêmico · dados da CAIXA","https://revistas.usp.br/ecoa/en/article/download/902/914/1741#page=6"]]},
 {id:"globo-unico",start:"2009-12-31",contest:TRANSITION_CONTEST,title:"Estreia anunciada do globo com 60 bolas",kind:"Mudança mecânica documentada",
  description:"O novo equipamento anunciado para o concurso 1.140 reunia 60 bolas numeradas em um reservatório transparente. As seis dezenas eram liberadas para outro compartimento, sem manuseio das bolas durante a extração; o mecanismo havia passado por testes do Inmetro. É o marco mecânico mais bem delimitado nesta pesquisa, mas não identifica individualmente a máquina de cada concurso posterior.",
  sources:[["Terra · anúncio de 28/12/2009","https://www.terra.com.br/economia/loterias/mega-da-virada-tem-horario-de-encerramento-alterado%2C322888055d08e310VgnCLD200000bbcceb0aRCRD.html"],["Agência Estado · resultado do concurso 1.140","https://atarde.com.br/brasil/caixa-sorteia-numeros-da-mega-sena-da-virada-183995"]]},
 {id:"metrologia",start:"2019-05-14",title:"Pás de mistura e controle metrológico",kind:"Registro técnico oficial",
  description:"Uma nota publicada pela CAIXA descreve o globo de acrílico com pás, bolas com massa e diâmetro padronizados, aferições periódicas, lacres e auditores populares. É a data dessa descrição pública, não a data de início de tais procedimentos. Uma nota anterior também menciona bolas de borracha maciça e verificações metrológicas, mas não permite fixar com segurança o início desses controles.",
  sources:[["CAIXA · nota de 14/05/2019","https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2019/05-MAIO/nota-da-caixa-esclarecimentos-sobre-a-apuracao-da-mega-sena.aspx"],["Nota anterior da CAIXA (reprodução)","https://veja.abril.com.br/wp-content/uploads/2017/12/nota_esclarecimento.pdf#page=5"]]},
 {id:"espaco-da-sorte",start:"2021-12-09",contest:2436,title:"Novo Espaço da Sorte",kind:"Mudança de local documentada",
  description:"O relatório institucional situa a inauguração em dezembro de 2021. A imprensa já documenta o concurso 2.436 no novo espaço da Avenida Paulista em 9 de dezembro; usamos essa data de observação, sem afirmar que foi o primeiro sorteio no local. Em 31 de dezembro de 2021, uma reportagem descreveu bolas de 66 g e 50 mm. A mudança de local não comprova a troca do globo.",
  sources:[["CAIXA · A Sorte em Números 2020–2021","https://www.caixa.gov.br/Downloads/caixa-loterias/A_Sorte_em_Numeros_2020_2021.pdf#page=47"],["Exame · concurso 2.436","https://exame.com/invest/minhas-financas/mega-sena-confira-os-numeros-do-concurso-2436-premio-e-de-r-40-milhoes/"],["UOL · 31/12/2021, características das bolas","https://tab.uol.com.br/noticias/redacao/2021/12/31/mega-reune-gala-bolas-francesas-globo-de-brasilia-e-auditores-populares.htm"]]},
 {id:"tres-semanais",start:"2023-08-22",contest:2623,title:"Três sorteios semanais",kind:"Mudança de calendário",
  description:"O concurso 2.623 iniciou o regime regular de três sorteios por semana, às terças, quintas e sábados. A CAIXA esclareceu que as probabilidades e as demais regras não mudaram. Em 2023 e novamente em 2025, a instituição informa que as bolas de borracha maciça têm massa nominal de 66 g e diâmetro de 50 mm; são confirmações de características já noticiadas em 2021, não um novo marco de adoção.",
  sources:[["CAIXA · 22/08/2023","https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2023/08-Agosto/mega-sena-pode-pagar-r-3-milhoes-nesta-terca-feira-22.aspx"],["CAIXA · características das bolas (2023)","https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2023/12-Dezembro/mega-da-virada-2023-nao-caia-em-fake-news-e-veja-cinco-verdades-sobre-as-loterias-caixa.aspx"],["CAIXA · confirmação em 2025","https://caixanoticias.caixa.gov.br/Paginas/Not%C3%ADcias/2025/12-DEZEMBRO/Mega-da-Virada-2025-conhe%C3%A7a-5-verdades-para-n%C3%A3o-cair-em-fake-news.aspx"]]}
]);
export const PERIOD_LABELS=Object.freeze({all:"Toda a série",before:"Antes da estreia do globo único",after:"Desde a estreia do globo único",...Object.fromEntries(HISTORICAL_ERAS.map(e=>[e.id,e.title]))});
const date=s=>s.split("-").reverse().join("/");
function dayBefore(s){return new Date(Date.parse(s+"T00:00:00Z")-86400000).toISOString().slice(0,10);}
export function eraRange(era){
  const i=HISTORICAL_ERAS.findIndex(e=>e.id===era);
  if(i<0)return null;
  const item=HISTORICAL_ERAS[i],next=HISTORICAL_ERAS[i+1];
  return {start:item.start,end:next?dayBefore(next.start):null};
}
export function eraRangeLabel(era){
  const r=eraRange(era);
  return r?date(r.start)+" – "+(r.end?date(r.end):"último concurso disponível"):"Toda a série";
}
export function periodLabel({era="all",mode="only"}={}){
  const r=eraRange(era);
  if(!r)return PERIOD_LABELS[era]??PERIOD_LABELS.all;
  return mode==="from"?"Desde "+date(r.start)+" · "+PERIOD_LABELS[era]:PERIOD_LABELS[era]+" · "+eraRangeLabel(era);
}
export function yearsInArchive(rows){
  return [...new Set(rows.map(r=>r[1].slice(0,4)))].sort();
}
// Cada fase é inclusiva no início e exclusiva no início da fase seguinte,
// portanto a partição não perde nem duplica concursos. Datas são civis,
// não horários de sorteio; os números oficiais conhecidos constam da cronologia.
export function filterHistoricalPeriod(rows,{start="",end="",era="all",mode="only"}={}){
  const range=eraRange(era);
  return rows.filter(row=>{
    const year=row[1].slice(0,4);
    if((start&&year<String(start))||(end&&year>String(end)))return false;
    if(era==="all")return true;
    if(era==="before")return row[0]<TRANSITION_CONTEST; // compatibilidade
    if(era==="after")return row[0]>=TRANSITION_CONTEST;
    return !!range&&row[1]>=range.start&&(mode==="from"||!range.end||row[1]<=range.end);
  });
}
// Comparação sempre usa a base selecionada: não atravessa marcos nem lacunas.
export function compareEras(rows){
  return HISTORICAL_ERAS.map(item=>{
    const selected=filterHistoricalPeriod(rows,{era:item.id}).sort((a,b)=>a[0]-b[0]);
    let adjacent=0,comparisons=0,repeated=0;const gapDraws=[0,0,0,0];
    for(let i=0;i<selected.length;i++){
      const row=selected[i],nums=new Set(row.slice(2,8));
      const gaps=new Set(pairsWithGap(nums).map(p=>p.gap));
      for(const gap of gaps)gapDraws[gap]++;
      if(gaps.has(1))adjacent++;
      if(i>0&&selected[i-1][0]+1===row[0]){
        comparisons++;
        if(selected[i-1].slice(2,8).some(n=>nums.has(n)))repeated++;
      }
    }
    return {era:item.id,count:selected.length,first:selected[0]??null,last:selected.at(-1)??null,adjacent,gapDraws,comparisons,repeated};
  });
}
export function timelineMarkup(){
  return HISTORICAL_ERAS.map(e=>'<li class="'+(e.id==="globo-unico"?"draw-milestone":"")+'" data-historical-era="'+e.id+'"><time datetime="'+e.start+'">'+date(e.start)+'</time><div><div class="era-kicker">'+e.kind+(e.contest?" · Concurso "+e.contest.toLocaleString("pt-BR"):"")+'</div><h4>'+e.title+'</h4><p>'+e.description+'</p><p class="era-sources">'+e.sources.map(([label,url])=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>').join(' · ')+'</p><div class="era-actions"><button type="button" data-era-apply="'+e.id+'" aria-pressed="false">Analisar esta faixa</button><span class="era-range">'+eraRangeLabel(e.id)+'</span></div></div></li>').join("");
}
