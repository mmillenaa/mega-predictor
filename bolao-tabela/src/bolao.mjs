// Calculadora de orçamento. Não registra apostas ou aconselha combinações.
import {combinations} from "./conspiracao.mjs";
export const OFFICIAL_PAGE="https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx";
export const REFERENCE_PRICE=600; // centavos, verificado em 25/12/2026
const sizeList=Array.from({length:15},(_,i)=>i+6);
const fmt=n=>Number(n).toLocaleString("pt-BR");
const currency=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const money=c=>currency.format(c/100);
const validCents=c=>Number.isSafeInteger(c)&&c>=0;
export function parseBRL(value){
  let s=String(value??"").trim().replace(/^R\$\s*/i,"").replace(/\s/g,"");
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
export function extractOfficialPrice(text){
  const m=String(text).normalize("NFC").replace(/\s+/g," ").match(/aposta\s+m[ií]nima\s*,?\s*de\s*6\s*n[uú]meros\s*,?\s*custa\s*R\$\s*([\d.]+,\d{2})/i);
  return m?parseBRL(m[1]):null;
}
const validPrice=p=>validCents(p)&&p>0&&Number.isSafeInteger(p*combinations(20,6));
const validFields=f=>Number.isInteger(f)&&f>=1&&f<=3;
export const FIELDS=3; // quadros por volante
// Quantas combinações de jogos até "max" dezenas cabem em "units" apostas simples.
export function countCombos(units,max){
  const ways=new Array(units+1).fill(1); // só jogos simples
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
    budgetInput.setAttribute("aria-invalid",String(budgetInput.value.trim()!==""&&budget===null));
    return {budget,price,fields,valid:validCents(budget)};
  }
  const LIMIT=1000;
  function summary(budget,price,valid){
    const q=valid?Math.floor(budget/price):null;
    const metric=(label,value)=>`<div class="metric"><div class="metric-label">${label}</div><div class="metric-value">${value}</div></div>`;
    $("bolao-simple").innerHTML=metric("Jogos simples possíveis",q===null?"—":fmt(q))+
      metric("Total gasto",q===null?"—":money(q*price))+metric("Sobra",q===null?"—":money(budget-q*price));
  }
  function options(budget,price,fields,valid){
    const units=valid?Math.floor(budget/price):0;
    if(!units){$("bolao-options").innerHTML='<p class="empty">Digite a partir de R$ 6,00 para ver as combinações.</p>';return;}
    if(units>100000){$("bolao-options").innerHTML='<p class="empty">Digite um valor de até R$ 600.000,00.</p>';return;}
    const sizes=sizeList.filter(n=>combinations(n,6)<=units);
    const total=countCombos(units,sizes.at(-1));
    const rows=[];
    all:for(const max of sizes){
      for(const mix of mixes(units,max)){
        const q=Object.fromEntries(mix);
        const bets=mix.reduce((t,[,v])=>t+v,0),forms=mix.reduce((t,[,v])=>t+Math.ceil(v/fields),0);
        rows.push(`<tr><td class="num">${rows.length+1}</td>${sizes.map(n=>`<td class="num">${q[n]?fmt(q[n]):"–"}</td>`).join("")}<td class="num">${fmt(bets)}</td><td class="num">${fmt(forms)}</td></tr>`);
        if(rows.length===LIMIT)break all;
      }
    }
    const head=`<p><strong>Bolão de ${money(budget)}</strong> | total gasto ${money(units*price)} | sobra ${money(budget-units*price)} | ${fmt(total)} ${total===1?"combinação":"combinações"}</p>`;
    const more=total>rows.length?`<p class="note">Valor alto: mostrando as primeiras ${fmt(rows.length)} combinações.</p>`:"";
    $("bolao-options").innerHTML=head+more+`<div class="table-scroll"><table class="combos"><thead><tr><th class="num">Opção</th>${sizes.map(n=>`<th class="num">Jogos de ${n}</th>`).join("")}<th class="num">Apostas</th><th class="num">Volantes</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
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
