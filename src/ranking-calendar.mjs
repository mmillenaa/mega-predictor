import {MONTHS,calendarDays} from "./calendar-filter.mjs";

const pad=n=>String(n).padStart(2,"0");
const monthOptions=MONTHS.map((name,i)=>'<option value="'+pad(i+1)+'">'+name+'</option>').join("");
const dayOptions=month=>calendarDays(month).map(day=>'<option value="'+day+'">'+day+'</option>').join("");
const modes=["all","month","range"];

function monthDayKey(month,day){
  const m=pad(month),d=pad(day);
  if(!/^0[1-9]$|^1[0-2]$/.test(m)||!calendarDays(m).includes(d))return null;
  return m+d;
}

// Filtro recorrente sobre a data civil: não inclui nem infere anos novos.
// O intervalo inclui os limites; se o fim precede o início, cruza 31/12.
export function filterRankingCalendar(rows,{mode="all",month="",startMonth="",startDay="",endMonth="",endDay=""}={}){
  if(mode==="all")return rows;
  if(mode==="month"){
    const m=pad(month);
    return /^0[1-9]$|^1[0-2]$/.test(m)?rows.filter(row=>row[1].slice(5,7)===m):[];
  }
  if(mode!=="range")return [];
  const start=monthDayKey(startMonth,startDay),end=monthDayKey(endMonth,endDay);
  if(start===null||end===null)return [];
  return rows.filter(row=>{
    const date=row[1],key=date.slice(5,7)+date.slice(8,10);
    return start<=end?key>=start&&key<=end:key>=start||key<=end;
  });
}

export function rankingCalendarLabel(selection){
  if(selection.mode==="month")return MONTHS[Number(selection.month)-1]||"Mês inválido";
  if(selection.mode==="range"){
    const {startDay,startMonth,endDay,endMonth}=selection;
    const start=monthDayKey(startMonth,startDay),end=monthDayKey(endMonth,endDay);
    if(start===null||end===null)return "Intervalo inválido";
    return pad(startDay)+"/"+pad(startMonth)+" a "+pad(endDay)+"/"+pad(endMonth)+(start>end?" (atravessa o fim do ano)":"");
  }
  return "Ano inteiro";
}

export function initRankingCalendar(get,onChange){
  const month=get("rank-calendar-month");
  const startMonth=get("rank-start-month"),startDay=get("rank-start-day");
  const endMonth=get("rank-end-month"),endDay=get("rank-end-day");
  if(!month||!startMonth||!startDay||!endMonth||!endDay)return null;
  let mode="all";
  for(const el of [month,startMonth,endMonth])el.innerHTML=monthOptions;
  month.value="01";startMonth.value="01";endMonth.value="01";
  function updateDays(day,month,preferred=day.value){
    const valid=calendarDays(month.value);
    day.innerHTML=dayOptions(month.value);
    // Evita uma data impossível ao mudar de março (31) para abril (30).
    day.value=valid.includes(preferred)?preferred:valid[Math.max(0,Math.min(valid.length-1,(Number(preferred)||1)-1))];
  }
  updateDays(startDay,startMonth,"01");
  updateDays(endDay,endMonth,"15");

  function renderMode(){
    for(const m of modes){
      get("rank-mode-"+m)?.setAttribute("aria-pressed",String(mode===m));
      const group=get("rank-fields-"+m);
      if(group)group.hidden=mode!==m;
    }
  }
  function select(next){
    mode=next;
    renderMode();onChange();
  }
  for(const m of modes)get("rank-mode-"+m)?.addEventListener("click",()=>select(m));
  get("rank-preset-virada")?.addEventListener("click",()=>{
    startMonth.value="12";endMonth.value="01";
    updateDays(startDay,startMonth,"31");updateDays(endDay,endMonth,"01");
    select("range");
  });
  month.addEventListener("change",()=>{if(mode==="month")onChange();});
  for(const [m,d] of [[startMonth,startDay],[endMonth,endDay]]){
    m.addEventListener("change",()=>{updateDays(d,m);if(mode==="range")onChange();});
    d.addEventListener("change",()=>{if(mode==="range")onChange();});
  }
  renderMode();
  return {selection:()=>({mode,month:month.value,startMonth:startMonth.value,startDay:startDay.value,endMonth:endMonth.value,endDay:endDay.value})};
}
