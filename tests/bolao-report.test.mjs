import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parsePool,summarizePool,parseCaixa} from "../src/bolao-checker-model.mjs";
import {participantSummary,reportMarkup,outcomeTitle,reportTitle,printPoolReport} from "../src/bolao-report.mjs";
const result=parseCaixa({numero:3099,dataApuracao:"15/12/2026",listaDezenas:["28","30","33","43","51","57"],listaRateioPremio:[{faixa:1,numeroDeGanhadores:1,valorPremio:15317036.35},{faixa:2,numeroDeGanhadores:18,valorPremio:58231.21},{faixa:3,numeroDeGanhadores:1883,valorPremio:795.20}]}).result;
const parsed=parsePool("MILLENA\n040) 28 30 33 43 51 57\n041) 01 02 03 04 05 06\nMATHIAS\n091) 01 28 30 33 43 51\n092) 01 02 03 04 28 30\nANTONIA\n053) 01 02 28 30 33 43\n054) 01 02 03 04 05 06");
const summary=summarizePool(parsed.games,result);
test("mensagem acolhedora distingue derrota da premiação",()=>{
  assert.equal(outcomeTitle(0),"Infelizmente não foi dessa vez!");
  assert.equal(outcomeTitle(3),"Infelizmente não foi dessa vez!");
  for(const h of [4,5,6])assert.match(outcomeTitle(h),/Você ganhou/);
});
test("quadro individual: total, média, melhor e faixas exatas",()=>{
  const groups=participantSummary(summary.ranked);
  assert.deepEqual(groups.map(g=>[g.name,g.games,g.total,g.average,g.best]),[["MILLENA",2,6,3,6],["MATHIAS",2,7,3.5,5],["ANTONIA",2,4,2,4]]);
  assert.equal(groups[0].distribution[6],1);assert.equal(groups[1].distribution[5],1);assert.equal(groups[2].distribution[4],1);
});
test("PDF completo inclui todas as linhas, fonte e acertos; resumo mantém premiados",()=>{
  const full=reportMarkup(summary,result,{title:"Meu bolão",checkedAt:new Date("2026-12-28T10:00:00Z")});
  assert.match(full,/Meu bolão/);assert.match(full,/Concurso <strong>3099/);assert.match(full,/MILLENA/);assert.match(full,/Desempenho por participante/);
  assert.match(full,/Distribuição dos acertos/);assert.match(full,/pool-report-hit/);assert.match(full,/15\.317\.036,35/);
  assert.equal((full.match(/<td>0\d\d<\/td>/g)||[]).length,6);
  const brief=reportMarkup(summary,result,{mode:"summary"});
  assert.equal((brief.match(/<td>0\d\d<\/td>/g)||[]).length,3);
  assert.match(brief,/040/);assert.match(brief,/091/);assert.match(brief,/053/);assert.doesNotMatch(brief,/<td>092<\/td>/);
  const unsafe=reportMarkup(summary,result,{title:'<img src=x onerror="alert(1)">'});
  assert.match(unsafe,/&lt;img/);assert.doesNotMatch(unsafe,/<img src=x/);
  assert.equal(reportTitle("  "),"Resultado do bolão");
});
test("modo resumo sem premiação mostra os melhores e não presume participantes sem nome",()=>{
  const loss=summarizePool(parsePool("01 02 03 04 05 06\n01 02 03 04 28 30").games,result);
  const markup=reportMarkup(loss,result,{mode:"summary"});
  assert.match(markup,/Infelizmente não foi dessa vez!/);assert.match(markup,/Jogos com mais acertos/);assert.doesNotMatch(markup,/Desempenho por participante/);
  assert.equal((markup.match(/<td>0\d\d<\/td>/g)||[]).length,1);
});
test("impressão isolada e restauração do título e do modo depois de imprimir",()=>{
  const report={innerHTML:""},classes=new Set(),handlers=new Map();
  const doc={title:"Mega Predictor",body:{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)}},getElementById:id=>id==="pool-print-report"?report:null};
  const win={addEventListener:(event,fn)=>handlers.set(event,fn),removeEventListener:event=>handlers.delete(event),print(){assert.ok(classes.has("pool-report-print"));assert.match(report.innerHTML,/Concurso <strong>3099/);}};
  assert.equal(printPoolReport(summary,result,{title:"Bolão teste"},{doc,win}),true);
  assert.equal(doc.title,"RESULTADO - Mega Predictor - Concurso 3099");handlers.get("afterprint")();
  assert.equal(doc.title,"Mega Predictor");assert.equal(report.innerHTML,"");assert.equal(classes.size,0);
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.ok(html.indexOf("</main>")<html.indexOf('id="pool-print-report"'));
  const css=readFileSync(new URL("../src/bolao-checker.css",import.meta.url),"utf8");
  assert.match(css,/body\.pool-report-print main\.wrap/);
});

test("PDF provisório tem identificação destacada, não afirma vitória oficial nem inventa rateio",()=>{
 const provisional={...result,provisional:true,source:"Dezenas informadas manualmente",rates:[]};
 const markup=reportMarkup(summary,provisional);
 assert.match(markup,/RESULTADO PROVISÓRIO/);
 assert.match(markup,/não confirmadas pela CAIXA/);
 assert.match(markup,/Pendente de publicação oficial/);
 assert.doesNotMatch(markup,/Você ganhou!|15\.317\.036,35/);
 const target={innerHTML:""},doc={title:"Mega Predictor",body:{classList:{add(){},remove(){}}},getElementById:()=>target};
 const win={addEventListener(){},removeEventListener(){},print(){assert.match(doc.title,/RESULTADO PROVISÓRIO - Mega Predictor - Concurso 3099/);}};
 assert.equal(printPoolReport(summary,provisional,{},{doc,win}),true);
});
