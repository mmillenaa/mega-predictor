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
  const priceInput=$("bolao-price"),fieldsInput=$("bolao-fields");
  const plan={};
  const sizePick=$("plan-size"),qtyInput=$("plan-quantity"),msg=$("plan-message");
  sizePick.innerHTML=sizeList.map(n=>`<option value="${n}">${n} dezenas</option>`).join("");
  function settings(){
    const budget=parseBRL(budgetInput.value),price=parseBRL(priceInput.value),fields=Number(fieldsInput.value);
    budgetInput.setAttribute("aria-invalid",String(budgetInput.value.trim()!==""&&budget===null));
    priceInput.setAttribute("aria-invalid",String(!validPrice(price)));
    return {budget,price,fields,valid:validCents(budget)&&validPrice(price)&&validFields(fields)};
  }
  function summary(budget,price,fields,valid){
    const q=valid?Math.floor(budget/price):null;
    const spent=q===null?null:q*price;
    const metric=(label,value,note)=>`<div class="metric"><div class="metric-label">${label}</div><div class="metric-value">${value}</div><small>${note}</small></div>`;
    $("bolao-simple").innerHTML=metric("Jogos simples de 6 dezenas",q===null?"—":fmt(q),"Quantidade calculada no orçamento")+
      metric("Volantes físicos estimados",q===null?"—":fmt(Math.ceil(q/fields)),fields+" quadro(s) por folha")+
      metric("Sobra de dinheiro",spent===null?"—":money(budget-spent),"Saldo na alternativa de 6 dezenas")+
      metric("Total da alternativa simples",spent===null?"—":money(spent),validPrice(price)?money(price)+" por aposta":"Informe o preço correto");
  }
  function options(budget,price,fields,valid){
    const scenarios=valid?budgetOptions(budget,price,fields):[];
    const baseRows=validPrice(price)?budgetOptions(0,price,fields):sizeList.map(n=>({n,equivalentsPerBet:combinations(n,6),unit:null}));
    const rows=valid?scenarios:baseRows;
    $("bolao-options").innerHTML='<table class="bolao-table"><thead><tr><th scope="col">Dezenas</th><th scope="col" class="num">Jogos possíveis</th><th scope="col" class="num">Equiv. simples por aposta</th><th scope="col" class="num">Preço unitário</th><th scope="col" class="num">Jogos simples equiv. no total</th><th scope="col" class="num">Volantes estimados</th><th scope="col" class="num">Sobra</th><th scope="col" class="num">Total gasto</th></tr></thead><tbody>'+
      rows.map(d=>`<tr class="${d.n===6?"simple-row":""}${valid&&d.quantity===0?" unavailable-row":""}"><th scope="row">${d.n}${d.n===6?' <span class="simple-label">simples</span>':""}</th><td class="num">${valid?fmt(d.quantity):"—"}</td><td class="num">${fmt(d.equivalentsPerBet)}</td><td class="num">${d.unit===null?"—":money(d.unit)}</td><td class="num">${valid?fmt(d.equivalents):"—"}</td><td class="num">${valid?fmt(d.forms):"—"}</td><td class="num">${valid?money(d.remaining):"—"}</td><td class="num bolao-total">${valid?money(d.spent):"—"}</td></tr>`).join("")+"</tbody></table>";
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
    summary(budget,price,fields,valid);options(budget,price,fields,valid);renderPlan(budget,price,fields,valid);
    $("plan-add").disabled=!valid;
    if(!valid)msg.textContent="Informe um valor em caixa e um preço unitário válidos.";
    else if(!Object.values(plan).some(Boolean))msg.textContent="Adicione quantidades manualmente para conferir a soma do plano.";
  }
  budgetInput.addEventListener("input",render);
  priceInput.addEventListener("input",()=>{$("bolao-price-status").textContent="Preço editado manualmente. Confirme na fonte oficial antes de usar.";render();});
  fieldsInput.addEventListener("change",render);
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
  $("bolao-check-price").addEventListener("click",async()=>{
    const button=$("bolao-check-price"),status=$("bolao-price-status");
    button.disabled=true;status.textContent="Consultando a página pública da CAIXA…";
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(OFFICIAL_PAGE,{credentials:"omit",cache:"no-store",signal:controller.signal});
      if(!response.ok)throw new Error("Fonte indisponível");
      const doc=new DOMParser().parseFromString(await response.text(),"text/html");
      doc.querySelectorAll("script,style,noscript").forEach(e=>e.remove());
      const price=extractOfficialPrice(doc.body?.textContent||"");
      if(!validPrice(price))throw new Error("Preço não localizado");
      priceInput.value=(price/100).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
      status.textContent="Preço localizado na página oficial: "+money(price)+" · consulta em "+new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});
      render();
    }catch{status.textContent="Não foi possível confirmar automaticamente o preço na fonte (a página pode bloquear consultas entre origens). O valor do campo foi preservado; confirme-o no portal oficial.";}
    finally{clearTimeout(timer);button.disabled=false;}
  });
  render();
}
