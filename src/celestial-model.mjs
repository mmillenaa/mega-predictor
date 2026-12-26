// Reconstrução astronômica e clima regional; não há localização/horário
// individual na fonte de resultados. Nenhuma inferência de causalidade.
import {edition} from "./data.mjs";
import {TRANSITION_CONTEST,HISTORICAL_ERAS} from "./periods.mjs?v=fases-20261225";
export const SITE={lat:-23.5654,lon:-46.6518};
export const PAULISTA=HISTORICAL_ERAS.find(e=>e.id==="espaco-da-sorte").start;
export const BODIES=[
  ["Sun","Sol","#dc9b45"],["Moon","Lua","#b7c1bc"],["Mercury","Mercúrio","#b6a69b"],
  ["Venus","Vênus","#e2ccb1"],["Mars","Marte","#c77964"],["Jupiter","Júpiter","#d8b17a"],
  ["Saturn","Saturno","#c3b293"],["Uranus","Urano","#82beb9"],["Neptune","Netuno","#819bd5"]
];
// Coordenadas J2000 e distâncias aproximadas do catálogo Hipparcos compilado
// em The 50 Brightest Stars (link na interface). Sem movimento próprio.
const h=(a,b,c)=>a+b/60+c/3600;
const d=(sg,a,b,c)=>sg*(a+b/60+c/3600);
export const STARS=[
  ["Star1","Sirius",h(6,45,8.9),d(-1,16,42,58),8.6],
  ["Star2","Canopus",h(6,23,57.1),d(-1,52,41,45),312.6],
  ["Star3","Rigil Kentaurus",h(14,39,35.9),d(-1,60,50,7),4.4],
  ["Star4","Achernar",h(1,37,42.9),d(-1,57,14,12),143.7],
  ["Star5","Betelgeuse",h(5,55,10.3),d(1,7,24,25),427.3],
  ["Star6","Antares",h(16,29,24.4),d(-1,26,25,55),603.7],
  ["Star7","Acrux",h(12,26,35.9),d(-1,63,5,57),320.6],
  ["Star8","Vega",h(18,36,56.3),d(1,38,47,1),25.3]
];
const init=new WeakSet();
const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI;
export function selectSkyRows(rows,scope="all",mode="2009"){
  return rows.filter(r=>r[0]>=TRANSITION_CONTEST&&(mode!=="paulista"||r[1]>=PAULISTA)&&
    (scope==="all"||(scope==="virada"?edition(r)!==null:edition(r)===null))).slice().sort((a,b)=>a[0]-b[0]);
}
export function referenceInstant(date,hour=20){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isInteger(hour)||hour<0||hour>23)throw Error("Data ou hora de referência inválida.");
  const t=new Date(date+"T"+String(hour).padStart(2,"0")+":00:00-03:00");
  if(!Number.isFinite(+t))throw Error("Data inválida.");
  return t;
}
export function separation(a,b){
  const x=rad(a.alt),y=rad(b.alt),z=rad(a.az-b.az);
  return deg(Math.acos(Math.max(-1,Math.min(1,Math.sin(x)*Math.sin(y)+Math.cos(x)*Math.cos(y)*Math.cos(z)))));
}
export function calculateSky(A,date,hour=20){
  if(!init.has(A)){for(const [id,_,ra,dec,dist] of STARS)A.DefineStar(id,ra,dec,dist);init.add(A);}
  const t=referenceInstant(date,hour),o=new A.Observer(SITE.lat,SITE.lon,0);
  const bodies=[...BODIES.map(x=>[...x,false]),...STARS.map(([id,name])=>[id,name,"#a7b7d0",true])].map(([id,name,color,star])=>{
    const e=A.Equator(id,t,o,true,true),h=A.Horizon(t,o,e.ra,e.dec,"");
    return {id,name,color,star,alt:h.altitude,az:h.azimuth};
  });
  const moon=bodies.find(b=>b.id==="Moon"),sun=bodies.find(b=>b.id==="Sun"),planets=bodies.filter(b=>!b.star&&b.id!=="Moon"&&b.id!=="Sun");
  const moonNear=planets.map(p=>({id:p.id,name:p.name,angle:separation(moon,p),above:moon.alt>=0&&p.alt>=0})).sort((a,b)=>a.angle-b.angle);
  return {bodies,moonPhase:A.MoonPhase(t),illumination:A.Illumination("Moon",t).phase_fraction,planetCount:planets.filter(p=>p.alt>=0).length,sunAltitude:sun.alt,moonNear};
}
export const WEATHER_FIELDS=["temperature_2m_mean","precipitation_sum","wind_speed_10m_max","wind_direction_10m_dominant"];
export const HOURLY_FIELDS=["temperature_2m","relative_humidity_2m","cloud_cover","surface_pressure","wind_speed_10m","wind_direction_10m","precipitation"];
const iso=t=>new Date(t).toISOString().slice(0,10);
export const weatherCutoff=(now=Date.now())=>iso(now-6*86400000);
// Agrupa pedidos em blocos de até três anos de calendário. Recentes demais
// para ERA5 não são solicitados; cobertura é calculada sobre valores válidos.
export function weatherRanges(rows,now=Date.now()){
  const cutoff=weatherCutoff(now),m=new Map();
  for(const date of [...new Set(rows.map(r=>r[1]))].sort()){
    if(date>cutoff)continue;
    const k=Math.floor((Number(date.slice(0,4))-2009)/3);
    const range=m.get(k)||{start:date,end:date};range.end=date;m.set(k,range);
  }
  return [...m.values()];
}
export function weatherUrl(start,end,mode="daily"){
  const q=new URLSearchParams({latitude:String(SITE.lat),longitude:String(SITE.lon),start_date:start,end_date:end,models:"era5",temperature_unit:"celsius",wind_speed_unit:"kmh",precipitation_unit:"mm",timezone:mode==="daily"?"America/Sao_Paulo":"GMT"});
  q.set(mode==="daily"?"daily":"hourly",(mode==="daily"?WEATHER_FIELDS:HOURLY_FIELDS).join(","));
  return "https://archive-api.open-meteo.com/v1/archive?"+q.toString();
}
function parseWeather(data,mode,fields){
  const series=data?.[mode];
  if(!Array.isArray(series?.time)||fields.some(k=>!Array.isArray(series[k])||series[k].length!==series.time.length))throw Error("Resposta meteorológica incompleta.");
  const out=new Map();
  for(let i=0;i<series.time.length;i++){
    const key=series.time[i];
    if(typeof key!=="string"||!(mode==="daily"?/^\d{4}-\d{2}-\d{2}$/:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).test(key))continue;
    out.set(key,Object.fromEntries(fields.map(k=>[k,Number.isFinite(series[k][i])?series[k][i]:null])));
  }
  return out;
}
export const parseDailyWeather=data=>parseWeather(data,"daily",WEATHER_FIELDS);
export const parseHourlyWeather=data=>parseWeather(data,"hourly",HOURLY_FIELDS);
export const utcHourKey=(date,hour)=>referenceInstant(date,hour).toISOString().slice(0,16);
export function conditions(){
  const above=[...BODIES,...STARS].map(([id,name])=>({id:"above-"+id,label:name+" acima do horizonte",type:"sky",test:s=>s.bodies.find(b=>b.id===id).alt>=0}));
  const met=(id,label,key,test)=>({id,label,type:"weather",test:w=>Number.isFinite(w?.[key])?test(w[key]):null});
  return [
    ...above,
    {id:"three-planets",label:"Três ou mais planetas acima do horizonte",type:"sky",test:s=>s.planetCount>=3},
    {id:"moon-near",label:"Lua a até 10° de um planeta, ambos acima do horizonte",type:"sky",test:s=>s.moonNear.some(p=>p.above&&p.angle<=10)},
    {id:"night",label:"Noite astronômica (Sol a −18° ou menos)",type:"sky",test:s=>s.sunAltitude<=-18},
    met("rain","Chuva diária ≥ 1 mm","precipitation_sum",v=>v>=1),
    met("dry","Chuva diária < 1 mm","precipitation_sum",v=>v<1),
    met("cold","Temperatura média diária < 18 °C","temperature_2m_mean",v=>v<18),
    met("mild","Temperatura média diária de 18 a < 24 °C","temperature_2m_mean",v=>v>=18&&v<24),
    met("warm","Temperatura média diária ≥ 24 °C","temperature_2m_mean",v=>v>=24),
    met("wind","Vento máximo diário ≥ 25 km/h","wind_speed_10m_max",v=>v>=25),
    met("calm","Vento máximo diário < 25 km/h","wind_speed_10m_max",v=>v<25)
  ];
}
export function analyzeCondition(entries,weather,key){
  const c=conditions().find(x=>x.id===key);if(!c)throw Error("Condição desconhecida.");
  const counts=Array(61).fill(0),other=Array(61).fill(0),matched=[];
  let eligible=0;
  for(const e of entries){
    const value=c.type==="weather"?weather.get(e.row[1]):e.sky;
    if(!value)continue;
    const fit=c.test(value);if(fit===null)continue;
    eligible++;
    for(const n of e.row.slice(2,8))(fit?counts:other)[n]++;
    if(fit)matched.push(e);
  }
  const N=matched.length,rest=eligible-N;
  return {condition:c,N,eligible,excluded:entries.length-eligible,matched:matched.slice().sort((a,b)=>b.row[0]-a.row[0]),
    ranks:counts.slice(1).map((n,i)=>({number:i+1,count:n,rate:N?n/N:null,other:rest?other[i+1]/rest:null})).sort((a,b)=>b.count-a.count||a.number-b.number)};
}

// Comparação conjunta: mesmo referencial topocêntrico e mesma hora de
// referência para todas as datas. O vetor usa Sol, Lua e os sete planetas.
// Estrelas são contexto do mapa, não votos adicionais para a rotação do céu.
export function skyDistance(a,b){
  const deltas=BODIES.map(([id,name])=>{
    const x=a.bodies.find(p=>p.id===id),y=b.bodies.find(p=>p.id===id);
    return {id,name,angle:separation(x,y)};
  });
  return {distance:Math.sqrt(deltas.reduce((s,d)=>s+d.angle**2,0)/deltas.length),deltas};
}
// O ângulo lunar é orientado (0° nova, 90° quarto crescente,
// 180° cheia, 270° quarto minguante). Evita a ambiguidade de
// comparar somente a iluminação, que é semelhante nos dois sentidos.
export const circularDifference=(a,b)=>Math.abs(((a-b+540)%360+360)%360-180);
const normalAngle=x=>((x%360)+360)%360;
export function lunarStage(angle){
  const key=Math.floor(normalAngle(angle)/90);
  return [
    {key:0,label:"Crescente inicial",detail:"entre a Lua nova e o quarto crescente",image:"crescente-inicial"},
    {key:1,label:"Crescente gibosa",detail:"entre o quarto crescente e a Lua cheia",image:"crescente-gibosa"},
    {key:2,label:"Minguante gibosa",detail:"entre a Lua cheia e o quarto minguante",image:"minguante-gibosa"},
    {key:3,label:"Minguante final",detail:"após o quarto minguante e antes da Lua nova",image:"minguante-final"}
  ][key];
}
export function lunarSector(angle){
  const idx=Math.round(normalAngle(angle)/45)%8;
  return {idx,label:["Lua nova","Crescente inicial","Quarto crescente","Crescente gibosa","Lua cheia","Minguante gibosa","Quarto minguante","Minguante final"][idx]};
}
export function pairAngles(sky){
  const byId=new Map(sky.bodies.map(b=>[b.id,b]));
  const pairs=[];
  for(let i=0;i<BODIES.length;i++)for(let j=i+1;j<BODIES.length;j++){
    const [a,an]=BODIES[i],[b,bn]=BODIES[j];
    pairs.push({a,b,name:an+" – "+bn,angle:separation(byId.get(a),byId.get(b))});
  }
  return pairs;
}
export function geometricAspect(angle,tolerance=5){
  const types=[[0,"Conjunção"],[60,"Sextil"],[90,"Quadratura"],[120,"Trígono"],[180,"Oposição"]];
  return types.map(([ideal,label])=>({ideal,label,error:Math.abs(angle-ideal)})).filter(x=>x.error<=tolerance).sort((a,b)=>a.error-b.error)[0]||null;
}
export const SKY_WEIGHTS=Object.freeze({position:.30,alignment:.50,moon:.20});
export const LUNAR_MODES=["near","stage","all"];
export function lunarMatch(sky,target,mode="near"){
  if(mode==="all")return true;
  const same=lunarStage(sky.moonPhase).key===lunarStage(target.moonPhase).key;
  return same&&(mode==="stage"||circularDifference(sky.moonPhase,target.moonPhase)<=15);
}
// Escore em graus equivalentes, não uma probabilidade. Os três componentes
// são médias/ângulos em graus; 36 pares não recebem 36 vezes o peso dos astros.
export function skySimilarity(a,b){
  const p=skyDistance(a,b),aa=pairAngles(a),bb=pairAngles(b);
  const pairs=aa.map((x,i)=>({...x,reference:x.angle,historical:bb[i].angle,delta:Math.abs(x.angle-bb[i].angle)}));
  const alignment=Math.sqrt(pairs.reduce((s,x)=>s+x.delta*x.delta,0)/pairs.length);
  const moon=circularDifference(a.moonPhase,b.moonPhase);
  const position=p.distance;
  const distance=Math.sqrt(SKY_WEIGHTS.position*position**2+SKY_WEIGHTS.alignment*alignment**2+SKY_WEIGHTS.moon*moon**2);
  return {distance,position,alignment,moon,deltas:p.deltas,pairs};
}
export function eclipticChart(A,date,hour){
  const t=referenceInstant(date,hour);
  const signs=["Áries","Touro","Gêmeos","Câncer","Leão","Virgem","Libra","Escorpião","Sagitário","Capricórnio","Aquário","Peixes"];
  return BODIES.map(([id,name,color])=>{
    const e=A.Ecliptic(A.GeoVector(id,t,true)),lon=((e.elon%360)+360)%360;
    return {id,name,color,lon,lat:e.elat,sign:signs[Math.floor(lon/30)],within:lon%30};
  });
}
export const SKY_SAMPLE_SIZES=[25,50,100,200];
export function compareSkies(entries,target,size=50,selection=[],options={}){
  const lunarMode=LUNAR_MODES.includes(options.lunarMode)?options.lunarMode:"near";
  const base=entries.filter(e=>e.sky);
  const eligible=base.filter(e=>lunarMatch(e.sky,target,lunarMode));
  const n=eligible.length;
  const all=eligible.map(e=>{
    const d=skySimilarity(target,e.sky),common=selection.filter(x=>e.row.slice(2,8).includes(x));
    return {...e,...d,common};
  }).sort((a,b)=>a.distance-b.distance||b.row[0]-a.row[0]);
  const K=Math.min(n,SKY_SAMPLE_SIZES.includes(Number(size))?Number(size):50),nearest=all.slice(0,K);
  const near=Array(61).fill(0),other=Array(61).fill(0),overlap=Array(selection.length+1).fill(0);
  const historical=Array(61).fill(0);
  all.forEach((e,i)=>{
    for(const x of e.row.slice(2,8)){(i<K?near:other)[x]++;historical[x]++;}
    if(i<K)overlap[e.common.length]++;
  });
  const ranks=near.slice(1).map((count,i)=>({number:i+1,count,rate:K?count/K:null,other:n>K?other[i+1]/(n-K):null,overall:n?historical[i+1]/n:null})).sort((a,b)=>b.count-a.count||a.number-b.number);
  return {n,baseN:base.length,lunarMode,K,nearest,ranks,overlap,selection:selection.slice(),selected:ranks.filter(r=>selection.includes(r.number)).sort((a,b)=>a.number-b.number)};
}
export function targetWeatherRequest(date,hour,now=Date.now()){
  const key=utcHourKey(date,hour),day=key.slice(0,10);
  if(day<=weatherCutoff(now))return {url:weatherUrl(day,day,"hourly"),key,kind:"archive"};
  const today=iso(now),max=iso(now+15*86400000);
  if(day>max)return {url:null,key,kind:"unavailable"};
  const q=new URLSearchParams({latitude:String(SITE.lat),longitude:String(SITE.lon),start_date:day,end_date:day,hourly:HOURLY_FIELDS.join(","),timezone:"GMT",temperature_unit:"celsius",wind_speed_unit:"kmh",precipitation_unit:"mm"});
  return {url:"https://api.open-meteo.com/v1/forecast?"+q.toString(),key,kind:day<today?"recent":"forecast"};
}
