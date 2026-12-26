// Calculadora de orçamento. Não registra apostas ou aconselha combinações.
import {combinations} from "./conspiracao.mjs";
export const OFFICIAL_PAGE="https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx";
export const REFERENCE_PRICE=600; // centavos, verificado em 25/12/2026
const sizeList=Array.from({length:15},(_,i)=>i+6);
const fmt=n=>Number(n).toLocaleString("pt-BR");
const currency=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const money=c=>currency.format(c/100);
const validCents=c=>Number.isSafeInteger(c)&&c>=0;
export const MAX_BUDGET_CENTS=100_000_000_000; // R$ 1 bilhão, em centavos
const MAX_ENUMERATED=1000;
const MAX_COUNT_UNITS=100000;
const PAGE_SIZE=20;
function parseNumericBRL(value){
  const s=String(value??"").trim().replace(/\s/g,"");
  if(!s)return null;
  let whole,decimal="";
  if(/^\d+$/.test(s)){whole=s;}
  else if(/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{0,2}$/.test(s)){
    [whole,decimal]=s.split(",");whole=whole.replace(/\./g,"");
  }else if(/^\d{1,3}(?:\.\d{3})+$/.test(s)){
    whole=s.replace(/\./g,"");
  }else if(/^\d+\.\d{1,2}$/.test(s)){
    [whole,decimal]=s.split(".");
  }else return null;
  const valueCents=Number(whole)*100+Number(decimal.padEnd(2,"0"));
  return validCents(valueCents)?valueCents:null;
}
export function parseBRL(value){
  const s=String(value??"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/^r\$\s*/,"").replace(/\s+(?:de\s+)?reais?$/,"").trim();
  if(s==="meio milhao")return 50_000_000;
  if(s==="meio bilhao")return 50_000_000_000;
  const suffix=s.match(/^([0-9.,]+)\s*(mil|milhao|milhoes|bilhao|bilhoes)$/);
  if(suffix){
    const base=parseNumericBRL(suffix[1]),multiplier=suffix[2]==="mil"?1000:suffix[2].startsWith("bilh")?1000000000:1000000;
    return base!==null&&validCents(base*multiplier)?base*multiplier:null;
  }
  return parseNumericBRL(s);
}
export function extractOfficialPrice(text){
  const m=String(text).normalize("NFC").replace(/\s+/g," ").match(/aposta\s+m[ií]nima\s*,?\s*de\s*6\s*n[uú]meros\s*,?\s*custa\s*R\$\s*([\d.]+,\d{2})/i);
  return m?parseBRL(m[1]):null;
}
const validPrice=p=>validCents(p)&&p>0&&Number.isSafeInteger(p*combinations(20,6));
const validFields=f=>Number.isInteger(f)&&f>=1&&f<=3;
export const FIELDS=3; // quadros por volante
// Contagem exata de composições que gastam todos os equivalentes simples.
// BigInt evita perder precisão acima de Number.MAX_SAFE_INTEGER.
// Para orçamentos muito altos, o limite protege memória e CPU do celular.
export function countCombos(units,max){
  if(!Number.isSafeInteger(units)||units<0||units>MAX_COUNT_UNITS||!sizeList.includes(max))return null;
  const ways=new Array(units+1).fill(1n);
  for(let n=7;n<=max;n++){
    const w=combinations(n,6);
    for(let u=w;u<=units;u++)ways[u]+=ways[u-w];
  }
  return ways[units];
}
// Combinações cujo maior jogo tem "max" dezenas; a sobra vira jogos simples.
export function* mixes(units,max){
  function* walk(rest,n){
    if(n<7){yield rest?[[6,rest]]:[];return;}
    const w=combinations(n,6);
    for(let q=0;q*w<=rest;q++)
      for(const tail of walk(rest-q*w,n-1))yield q?[[n,q],...tail]:tail;
  }
  if(max===6){yield [[6,units]];return;}
  const w=combinations(max,6);
  for(let q=1;q*w<=units;q++)
    for(const tail of walk(units-q*w,max-1))yield [[max,q],...tail];
}
export function budgetOptions(budget,basePrice,fields){
  if(!validCents(budget)||!validPrice(basePrice)||!validFields(fields))return [];
  return sizeList.map(n=>{
    const equivalentsPerBet=combinations(n,6),unit=equivalentsPerBet*basePrice;
    const quantity=Math.floor(budget/unit);
    const spent=quantity*unit,remaining=budget-spent;
    return {n,equivalentsPerBet,unit,quantity,equivalents:quantity*equivalentsPerBet,forms:Math.ceil(quantity/fields),spent,remaining};
  });
}
export function summarizePlan(plan,basePrice,fields){
  if(!validPrice(basePrice)||!validFields(fields))return null;
  let total=0,bets=0,equivalents=0,forms=0;
  const lines=[];
  for(const n of sizeList){
    const quantity=plan[n]||0;
    if(!Number.isSafeInteger(quantity)||quantity<0)return null;
    if(!quantity)continue;
    const eq=combinations(n,6),unit=eq*basePrice,subtotal=quantity*unit;
    if(!validCents(subtotal)||!validCents(total+subtotal))return null;
    const line={n,quantity,unit,subtotal,equivalents:quantity*eq,forms:Math.ceil(quantity/fields)};
    total+=subtotal;bets+=quantity;equivalents+=line.equivalents;forms+=line.forms;lines.push(line);
  }
  if(![bets,equivalents,forms].every(Number.isSafeInteger))return null;
  return {total,bets,equivalents,forms,lines};
}
// Opções de QUANTIDADES por tamanho, não combinações de dezenas.
export function buildBudgetScenarios(budget,price=REFERENCE_PRICE,fields=FIELDS){
  if(!validCents(budget)||budget>MAX_BUDGET_CENTS||!validPrice(price)||!validFields(fields))return null;
  const units=Math.floor(budget/price),sizes=sizeList.filter(n=>combinations(n,6)<=units);
  if(!units)return {units,sizes,total:0n,complete:true,rows:[]};
  const total=countCombos(units,sizes.at(-1)),complete=total!==null&&total<=BigInt(MAX_ENUMERATED);
  const rows=[],seen=new Set();
  function add(mix){
    const q={...mix};
    let other=0;
    for(const n of sizes.slice(1))other+=(q[n]||0)*combinations(n,6);
    if(other>units)return;
    q[6]=units-other;
    const key=sizes.map(n=>q[n]||0).join(",");
    if(seen.has(key))return;
    seen.add(key);
    const plan=summarizePlan(q,price,fields);
    if(!plan||plan.total!==units*price)return;
    const max=sizes.filter(n=>q[n]>0).at(-1)||6;
    rows.push({q,number:rows.length+1,max,bets:plan.bets,forms:plan.forms,total:plan.total,remaining:budget-plan.total});
  }
  if(complete){
    for(const n of sizes)for(const mix of mixes(units,n))add(Object.fromEntries(mix));
  }else{
    add({});
    // Em primeiro lugar: uma composição de cada tamanho acessível.
    // Não são recomendações nem estratégias: todos os cenários são exemplos.
    for(const n of sizes.slice(1))add({[n]:Math.floor(units/combinations(n,6))});
    // Outras quantidades ilustrativas, sem percorrer bilhões de composições.
    for(const n of sizes.slice(1)){
      const w=combinations(n,6),q=Math.floor(units/w);
      add({[n]:1});add({[n]:Math.max(1,Math.floor(q/2))});
      if(n>7){
        const half=Math.max(1,Math.floor(q/2)),rest=units-half*w,k=n-1,qty=Math.floor(rest/combinations(k,6));
        if(qty)add({[n]:half,[k]:qty});
      }
    }
  }
  return {units,sizes,total,complete,rows};
}
const $=id=>document.getElementById(id);
export function setupBolao(){
  const budgetInput=$("bolao-budget");
  if(!budgetInput||budgetInput.dataset.bound)return;
  budgetInput.dataset.bound="true";
  const plan={};
  const sizePick=$("plan-size"),qtyInput=$("plan-quantity"),msg=$("plan-message");
  sizePick.innerHTML=sizeList.map(n=>`<option value="${n}">${n} dezenas</option>`).join("");
  function settings(){
    const budget=parseBRL(budgetInput.value),price=REFERENCE_PRICE,fields=FIELDS;
    const valid=validCents(budget)&&budget<=MAX_BUDGET_CENTS;
    budgetInput.setAttribute("aria-invalid",String(budgetInput.value.trim()!==""&&!valid));
    return {budget,price,fields,valid};
  }
  const optionsRoot=$("bolao-options");
  let model=null,modelKey=null,page=0,sizeFilter="all",printing=false;
  function summary(budget,price,valid){
    const q=valid?Math.floor(budget/price):null;
    const metric=(label,value)=>`<div class="metric"><div class="metric-label">${label}</div><div class="metric-value">${value}</div></div>`;
    $("bolao-simple").innerHTML=metric("Jogos simples possíveis",q===null?"—":fmt(q))+
      metric("Total gasto",q===null?"—":money(q*price))+metric("Sobra",q===null?"—":money(budget-q*price))+
      metric("Volantes simples estimados",q===null?"—":fmt(Math.ceil(q/FIELDS)));
  }
  function options(budget,price,fields,valid,force=false){
    const newKey=valid?String(budget)+":"+price+":"+fields:"invalid:"+budgetInput.value.trim();
    if(modelKey===newKey&&!force)return;
    if(modelKey!==newKey){modelKey=newKey;page=0;sizeFilter="all";model=valid?buildBudgetScenarios(budget,price,fields):null;}
    if(!valid){
      const reason=budget!==null&&budget>MAX_BUDGET_CENTS?"O limite desta calculadora é "+money(MAX_BUDGET_CENTS)+".":budgetInput.value.trim()?"Valor não reconhecido. Use 500.000,00, 500 mil ou meio milhão.":"Informe o valor em caixa.";
      optionsRoot.innerHTML='<p class="empty">'+reason+'</p>';return;
    }
    if(!model.units){optionsRoot.innerHTML='<p class="empty">O orçamento é inferior ao preço de uma aposta simples ('+money(price)+').</p>';return;}
    const {units,sizes,total,complete,rows}=model;
    const selected=sizeFilter==="all"?rows:rows.filter(r=>r.max===Number(sizeFilter));
    const lastPage=Math.max(0,Math.ceil(selected.length/PAGE_SIZE)-1);page=Math.max(0,Math.min(page,lastPage));
    const start=printing?0:page*PAGE_SIZE,end=printing?selected.length:Math.min(selected.length,start+PAGE_SIZE);
    const visible=selected.slice(start,end);
    const head='<p><strong>Bolão de '+money(budget)+'</strong> | total gasto '+money(units*price)+' | sobra '+money(budget-units*price)+'</p>';
    const countLabel=total===null?"Total de composições não calculado para esse orçamento elevado.":total.toLocaleString("pt-BR")+" "+(total===1n?"composição possível":"composições possíveis")+" de quantidades de jogos.";
    const detail=complete?"Lista completa, paginada.":"Cenários ilustrativos: mostramos opções de todos os tamanhos acessíveis, sem enumerar o universo completo. Use a composição manual para outras quantidades.";
    const filters='<div class="combo-controls nao-imprime"><div class="field"><label for="combo-max-size">Maior quantidade de dezenas na opção</label><select id="combo-max-size"><option value="all"'+(sizeFilter==="all"?" selected":"")+'>Todos os tamanhos</option>'+sizes.map(n=>'<option value="'+n+'"'+(String(n)===sizeFilter?" selected":"")+'>'+n+' dezenas</option>').join("")+'</select></div></div>';
    const body=visible.map(r=>'<tr'+(r.max===6?' class="simple-row"':'')+'><td class="num">'+fmt(r.number)+'</td>'+sizes.map(n=>'<td class="num">'+(r.q[n]?fmt(r.q[n]):"–")+'</td>').join("")+'<td class="num">'+fmt(r.bets)+'</td><td class="num">'+fmt(r.forms)+'</td><td class="num">'+money(r.total)+'</td><td class="num">'+money(r.remaining)+'</td></tr>').join("");
    const table='<div class="table-scroll"><table class="combos"><thead><tr><th class="num">Opção</th>'+sizes.map(n=>'<th class="num">Jogos de '+n+'<small>'+money(combinations(n,6)*price)+'</small></th>').join("")+'<th class="num">Apostas</th><th class="num">Volantes</th><th class="num">Total</th><th class="num">Sobra</th></tr></thead><tbody>'+body+'</tbody></table></div>';
    const pagination='<div class="combo-page nao-imprime"><small>Mostrando '+fmt(selected.length?start+1:0)+'–'+fmt(end)+' de '+fmt(selected.length)+' opções</small><div><button type="button" data-combo-page="-1"'+(page===0?" disabled":"")+'>Anterior</button> <button type="button" data-combo-page="1"'+(page>=lastPage?" disabled":"")+'>Próxima</button></div></div>';
    optionsRoot.innerHTML=head+'<p class="note combo-count">'+countLabel+' '+detail+'</p>'+filters+table+pagination;
  }
  function renderPlan(budget,price,fields,valid){
    const p=summarizePlan(plan,price,fields);
    if(!p){
      $("plan-table").innerHTML='<p class="empty">Informe um preço válido para recalcular a composição.</p>';
      return;
    }
    const remaining=valid?budget-p.total:null;
    const balance=remaining===null?"—":money(remaining);
    $("plan-table").innerHTML='<table class="bolao-table plan-grid"><thead><tr><th scope="col">Dezenas</th><th scope="col" class="num">Quantidade</th><th scope="col" class="num">Equiv. simples</th><th scope="col" class="num">Volantes estimados</th><th scope="col" class="num">Preço unitário</th><th scope="col" class="num">Subtotal</th><th scope="col"><span class="visually-hidden">Ação</span></th></tr></thead><tbody>'+
      (p.lines.length?p.lines.map(d=>`<tr><th scope="row">${d.n}</th><td class="num">${fmt(d.quantity)}</td><td class="num">${fmt(d.equivalents)}</td><td class="num">${fmt(d.forms)}</td><td class="num">${money(d.unit)}</td><td class="num">${money(d.subtotal)}</td><td><button type="button" data-plan-remove="${d.n}" aria-label="Remover apostas de ${d.n} dezenas">Remover</button></td></tr>`).join(""):'<tr><td colspan="7" class="empty">Nenhuma quantidade adicionada.</td></tr>')+
      `</tbody><tfoot><tr><th scope="row">Total</th><td class="num">${fmt(p.bets)}</td><td class="num">${fmt(p.equivalents)}</td><td class="num">${fmt(p.forms)}</td><td></td><td class="num bolao-total">${money(p.total)}</td><td></td></tr><tr class="${remaining!==null&&remaining<0?"plan-over":""}"><th colspan="5" scope="row">Saldo em caixa</th><td class="num bolao-total">${balance}</td><td></td></tr></tfoot></table>`;
    if(remaining!==null&&remaining<0){
      msg.textContent="A composição ultrapassa o orçamento informado. Remova quantidades ou revise o plano.";
      msg.classList.add("plan-over");
    }else{
      if(msg.textContent.startsWith("A composição ultrapassa"))msg.textContent="Composição dentro do orçamento informado.";
      msg.classList.remove("plan-over");
    }
  }
  function render(){
    const {budget,price,fields,valid}=settings();
    summary(budget,price,valid);options(budget,price,fields,valid);renderPlan(budget,price,fields,valid);
    $("plan-add").disabled=!valid;
    if(!valid)msg.textContent="Informe o valor do bolão.";
    else if(!Object.values(plan).some(Boolean))msg.textContent="Adicione quantidades manualmente para conferir a soma do plano.";
  }
  budgetInput.addEventListener("input",render);
  function refreshOptions(){const {budget,price,fields,valid}=settings();options(budget,price,fields,valid,true);}
  optionsRoot.addEventListener("change",e=>{
    if(e.target.id!=="combo-max-size")return;
    const value=e.target.value;
    if(value!=="all"&&!model?.sizes.includes(Number(value)))return;
    sizeFilter=value;page=0;refreshOptions();
  });
  optionsRoot.addEventListener("click",e=>{
    const button=e.target.closest("[data-combo-page]");if(!button)return;
    page+=Number(button.dataset.comboPage);refreshOptions();
  });
  // Imprime a lista completa do filtro ativo, sem manter todas as linhas no DOM.
  globalThis.window?.addEventListener?.("beforeprint",()=>{printing=true;refreshOptions();});
  globalThis.window?.addEventListener?.("afterprint",()=>{printing=false;refreshOptions();});
  $("plan-table").addEventListener("click",e=>{
    const b=e.target.closest("[data-plan-remove]");if(!b)return;
    delete plan[Number(b.dataset.planRemove)];msg.textContent="Quantidade removida.";render();
  });
  $("plan-add").addEventListener("click",()=>{
    const {budget,price,fields,valid}=settings();
    const n=Number(sizePick.value),q=Number(qtyInput.value);
    if(!valid||!sizeList.includes(n)||!Number.isSafeInteger(q)||q<=0){msg.textContent="Informe uma quantidade inteira maior que zero.";return;}
    const next={...plan,[n]:(plan[n]||0)+q},p=summarizePlan(next,price,fields);
    if(!p||p.total>budget){msg.textContent="Essa quantidade excede o valor em caixa. Nenhum item foi adicionado.";msg.classList.add("plan-over");return;}
    plan[n]=next[n];qtyInput.value="";msg.textContent="Quantidade adicionada à composição.";render();
  });
  $("plan-clear").addEventListener("click",()=>{
    for(const key of Object.keys(plan))delete plan[key];
    qtyInput.value="";msg.textContent="Composição limpa.";render();
  });
  render();
}
