// Consulta da data civil do sorteio. Modos são mutuamente exclusivos e
// sempre se intersectam com o recorte histórico global e o tipo de concurso.
export const MONTHS=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
export const CALENDAR_MODES=["all","day-month","date","year","range"];
const pad=n=>String(n).padStart(2,"0");
export function matchesCalendarDate(row,{mode="day-month",day="",month="",date="",year="",from="",to=""}={}){
  const civil=row[1];
  if(mode==="all")return true;
  if(mode==="date")return !date||civil===date;
  if(mode==="year")return !year||year==="all"||civil.slice(0,4)===String(year);
  if(mode==="range")return (!from||civil>=from)&&(!to||civil<=to);
  if(mode!=="day-month")return false;
  const d=String(day),m=String(month);
  return (!d||civil.slice(8,10)===pad(d))&&(!m||civil.slice(5,7)===pad(m));
}
export function calendarDays(month){
  const m=Number(month);
  return Array.from({length:m>=1&&m<=12?new Date(Date.UTC(2024,m,0)).getUTCDate():31},(_,i)=>pad(i+1));
}
// Continua separado para testar a consulta recorrente, incluindo 29/02.
export function initCalendarFilter(day,month,onChange){
  if(!day||!month)return;
  month.innerHTML='<option value="">Todos os meses</option>'+MONTHS.map((name,i)=>'<option value="'+pad(i+1)+'">'+name+'</option>').join("");
  function syncDays(){
    const previous=day.value,days=calendarDays(month.value);
    day.innerHTML='<option value="">Todos os dias</option>'+days.map(d=>'<option value="'+d+'">'+d+'</option>').join("");
    day.value=days.includes(previous)?previous:"";
  }
  syncDays();
  month.addEventListener("change",()=>{syncDays();onChange();});
  day.addEventListener("change",onChange);
  return {reset(){month.value="";day.value="";syncDays();},selection:()=>({day:day.value,month:month.value})};
}
// Cada aba conserva suas escolhas. Alterar o modo não combina filtros
// ocultos; o botão Limpar filtros volta ao modo sem filtro temporal.
export function initTemporalFilter(prefix,get,onChange){
  const day=get(prefix+"-day"),month=get(prefix+"-month"),
    date=get(prefix+"-date"),year=get(prefix==="result"?"year":prefix+"-year"),
    from=get(prefix+"-from"),to=get(prefix+"-to");
  if(!day||!month||!date||!year||!from||!to)return;
  let mode="all";
  const recurring=initCalendarFilter(day,month,()=>{if(mode==="day-month")onChange();});
  function renderMode(){
    for(const key of CALENDAR_MODES){
      get(prefix+"-mode-"+key)?.setAttribute("aria-pressed",String(key===mode));
      const group=get(prefix+"-fields-"+key);
      if(group)group.hidden=key!==mode;
    }
  }
  function selectMode(next,notify=true){
    if(!CALENDAR_MODES.includes(next))return;
    mode=next;renderMode();if(notify)onChange();
  }
  for(const key of CALENDAR_MODES)get(prefix+"-mode-"+key)?.addEventListener("click",()=>selectMode(key));
  date.addEventListener("change",()=>{if(mode==="date")onChange();});
  year.addEventListener("change",()=>{if(mode==="year")onChange();});
  from.addEventListener("change",()=>{if(from.value&&to.value&&from.value>to.value)to.value=from.value;if(mode==="range")onChange();});
  to.addEventListener("change",()=>{if(from.value&&to.value&&from.value>to.value)from.value=to.value;if(mode==="range")onChange();});
  selectMode("all",false);
  return {
    selection:()=>({mode,...recurring.selection(),date:date.value,year:year.value,from:from.value,to:to.value}),
    reset(){recurring.reset();date.value="";year.value="all";from.value="";to.value="";selectMode("all",false);},
    syncYears(years){
      const old=year.value;
      year.innerHTML='<option value="all">Todos os anos do recorte</option>'+years.map(y=>'<option value="'+y+'">'+y+'</option>').join("");
      year.value=years.includes(old)?old:"all";
    }
  };
}
