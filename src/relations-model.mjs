import {edition} from "./data.mjs";
import {HISTORICAL_ERAS} from "./periods.mjs";
export const N=60,K=6,PAIR_P=1/118,TRIPLE_P=20/34220,BASE=.1;
const seq=()=>Array.from({length:N},(_,i)=>i);
const nums=r=>r.slice(2,8).map(x=>x-1).sort((a,b)=>a-b);
const phase=r=>HISTORICAL_ERAS.filter(e=>e.start<=r[1]).at(-1)?.id;
export function scoped(input,scope="all"){return input.filter(r=>scope==="all"||(scope==="virada"?edition(r)!==null:edition(r)===null)).slice().sort((a,b)=>a[0]-b[0]);}
export function adjacent(a,b,scope){return !!a&&!!b&&phase(a)===phase(b)&&(scope==="virada"?edition(b)===edition(a)+1:b[0]===a[0]+1);}
export function choose(n,k){if(k<0||k>n)return 0;let v=1;for(let i=1;i<=Math.min(k,n-k);i++)v=v*(n-i+1)/i;return Math.round(v);}
export const TOTAL=choose(60,6);
export function overlapReference(size,h){return choose(size,h)*choose(60-size,6-h)/TOTAL;}
export function seedRandom(seed=20261227){let x=seed>>>0;return()=>{x=(x+0x6D2B79F5)>>>0;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
export function randomDraw(rng){const a=[];while(a.length<6){const n=Math.floor(rng()*60);if(!a.includes(n))a.push(n);}return a.sort((x,y)=>x-y);}
const z=(count,n,p)=>n?(count-n*p)/Math.sqrt(n*p*(1-p)):0;
const pairs=(a,fn)=>{for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)fn(a[i],a[j]);};
const triples=(a,fn)=>{for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)for(let k=j+1;k<a.length;k++)fn(a[i],a[j],a[k]);};
function groups(a,k,fn,start=0,acc=[]){if(acc.length===k){fn(acc);return;}for(let i=start;i<=a.length-(k-acc.length);i++)groups(a,k,fn,i+1,[...acc,a[i]]);}
export function network(rows,scope="all"){
 const a=rows.map(nums),n=a.length,counts=new Uint32Array(60),co=new Uint32Array(3600),trans=new Uint32Array(3600),den=new Uint32Array(60),halves=[new Uint32Array(3600),new Uint32Array(3600)],transHalves=[new Uint32Array(3600),new Uint32Array(3600)],denHalves=[new Uint32Array(60),new Uint32Array(60)];let transitions=0;
 for(let i=0;i<n;i++){
  const h=+(i>=Math.floor(n/2));for(const x of a[i])counts[x]++;
  pairs(a[i],(x,y)=>{co[x*60+y]++;co[y*60+x]++;halves[h][x*60+y]++;halves[h][y*60+x]++;});
  if(i&&adjacent(rows[i-1],rows[i],scope)){transitions++;for(const x of a[i-1]){den[x]++;denHalves[h][x]++;for(const y of a[i]){trans[x*60+y]++;transHalves[h][x*60+y]++;}}}
 }
 const edges=[];for(let x=0;x<60;x++)for(let y=x+1;y<60;y++)edges.push({x:x+1,y:y+1,count:co[x*60+y],z:z(co[x*60+y],n,PAIR_P)});
 edges.sort((x,y)=>y.count-x.count||x.x-y.x||x.y-y.y);
 // Weighted deterministic label propagation on positive standardized excess.
 const labels=seq(),weights=edges.filter(e=>e.z>=2),neighbors=seq().map(()=>[]);
 for(const e of weights){neighbors[e.x-1].push([e.y-1,e.z]);neighbors[e.y-1].push([e.x-1,e.z]);}
 for(let iteration=0;iteration<15;iteration++){let changed=false;for(let x=0;x<60;x++){if(!neighbors[x].length)continue;const score=new Map();for(const [y,w] of neighbors[x])score.set(labels[y],(score.get(labels[y])||0)+w);const next=[...score].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0];if(next!==labels[x]){labels[x]=next;changed=true;}}if(!changed)break;}
 const communityMap=new Map();for(let x=0;x<60;x++){if(!communityMap.has(labels[x]))communityMap.set(labels[x],[]);communityMap.get(labels[x]).push(x+1);}
 const communities=[...communityMap.values()].sort((a,b)=>b.length-a.length||a[0]-b[0]);
 let triangles=0;const links=new Set(weights.map(e=>(e.x-1)*60+e.y-1));for(let x=0;x<60;x++)for(let y=x+1;y<60;y++)if(links.has(x*60+y))for(let k=y+1;k<60;k++)if(links.has(x*60+k)&&links.has(y*60+k))triangles++;
 // Brandes betweenness on the thresholded, unweighted graph; weighted strength is sum of positive z.
 const btw=new Float64Array(60);
 for(let source=0;source<60;source++){const order=[],pred=seq().map(()=>[]),distance=new Int16Array(60).fill(-1),sigma=new Float64Array(60),delta=new Float64Array(60),queue=[source];distance[source]=0;sigma[source]=1;
 for(let u=0;u<queue.length;u++){const v=queue[u];order.push(v);for(const [w] of neighbors[v]){if(distance[w]<0){distance[w]=distance[v]+1;queue.push(w);}if(distance[w]===distance[v]+1){sigma[w]+=sigma[v];pred[w].push(v);}}}
 while(order.length){const w=order.pop();for(const v of pred[w])delta[v]+=sigma[v]/sigma[w]*(1+delta[w]);if(w!==source)btw[w]+=delta[w]/2;}}
 const centrality=seq().map(i=>({num:i+1,degree:neighbors[i].length,strength:neighbors[i].reduce((s,v)=>s+v[1],0),between:btw[i]/choose(59,2)})).sort((a,b)=>b.degree-a.degree||b.strength-a.strength||a.num-b.num);
 const bridges=weights.filter(e=>labels[e.x-1]!==labels[e.y-1]).sort((a,b)=>b.z-a.z);
 return {rows,a,n,counts,co,trans,den,halves,transHalves,denHalves,transitions,edges,communities,centrality,triangles,bridges,thresholdEdges:weights.length};
}
export function focalEdges(net,number,mode="co",sort="excess"){
 const x=number-1,den=mode==="co"?net.n:net.den[x],p=mode==="co"?PAIR_P:BASE;
 return seq().filter(y=>mode==="trans"||y!==x).map(y=>{const idx=x*60+y,count=(mode==="co"?net.co:net.trans)[idx],hs=mode==="co"?net.halves:net.transHalves,ds=mode==="co"?[Math.floor(net.n/2),Math.ceil(net.n/2)]:net.denHalves.map(h=>h[x]);return {x:number,y:y+1,count,den,expected:den*p,z:z(count,den,p),first:ds[0]?hs[0][idx]/ds[0]:null,last:ds[1]?hs[1][idx]/ds[1]:null};}).sort((a,b)=> (sort==="deficit"?a.z-b.z:sort==="frequency"?b.count-a.count:b.z-a.z)||a.y-b.y);
}
export function hypergroups(net,k,focal=0){
 const map=new Map();for(let i=0;i<net.a.length;i++)groups(net.a[i],k,g=>{if(focal&&!g.includes(focal-1))return;const key=g.join(",");let entry=map.get(key);if(!entry){entry={nums:g.map(n=>n+1),contests:[]};map.set(key,entry);}entry.contests.push(net.rows[i]);});
 const p=choose(6,k)/choose(60,k);return [...map.values()].map(g=>({...g,count:g.contests.length,expected:net.n*p,z:z(g.contests.length,net.n,p)})).sort((a,b)=>b.count-a.count||a.nums.join(",").localeCompare(b.nums.join(",")));
}
export function johnson(rows,anchor){
 const reference=new Set(anchor);if(anchor.length!==6||reference.size!==6||anchor.some(x=>!Number.isInteger(x)||x<1||x>60))return null;
 const bins=Array.from({length:7},(_,d)=>({distance:d,overlap:6-d,possible:choose(6,d)*choose(54,d),count:0,rows:[]}));
 for(const r of rows){const d=6-r.slice(2,8).filter(x=>reference.has(x)).length;bins[d].count++;bins[d].rows.push(r);}
 return bins.map(b=>({...b,expected:rows.length*b.possible/TOTAL,rows:b.rows.slice().reverse()}));
}
export function maxima(draws){
 const p=new Uint32Array(3600),t=new Uint32Array(216000);let pair=0,trio=0;
 for(const a of draws){pairs(a,(x,y)=>{pair=Math.max(pair,++p[x*60+y]);});triples(a,(x,y,k)=>{trio=Math.max(trio,++t[x*3600+y*60+k]);});}
 return {pair,trio};
}
export function nullExperiment(n,reps=100,seed=20261227){const rng=seedRandom(seed),values=[];for(let i=0;i<reps;i++)values.push(maxima(Array.from({length:n},()=>randomDraw(rng))));return values;}
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const variance=a=>{const m=avg(a);return avg(a.map(x=>(x-m)**2));};
export function segments(rows,scope){const s=[];for(const r of rows){if(!s.length||!adjacent(s.at(-1).at(-1),r,scope))s.push([]);s.at(-1).push(r);}return s;}
export function dominantEigen(cov){let vec=Float64Array.from(seq(),i=>Math.sin(i+1)),eigen=0;for(let it=0;it<45;it++){const w=new Float64Array(60);for(let i=0;i<60;i++)for(let j=0;j<60;j++)w[i]+=cov[i*60+j]*vec[j];const norm=Math.hypot(...w);if(!norm)return 0;vec=Float64Array.from(w,v=>v/norm);eigen=norm;}return eigen;}
export function covarianceEigen(draws){const n=draws.length;if(!n)return 0;const f=new Uint32Array(60),pairsCount=new Uint32Array(3600);for(const a of draws){for(const i of a)f[i]++;pairs(a,(x,y)=>{pairsCount[x*60+y]++;pairsCount[y*60+x]++;});}const cov=new Float64Array(3600);for(let i=0;i<60;i++)for(let j=0;j<60;j++)cov[i*60+j]=(i===j?f[i]:pairsCount[i*60+j])/n-f[i]*f[j]/(n*n);return dominantEigen(cov);}
export function diagnostics(net,scope="all",number=1){
 const n=net.n,entropy=n?-seq().reduce((s,i)=>{const p=net.counts[i]/(6*n);return s+(p?p*Math.log2(p):0);},0):0;
 const cont=segments(net.rows,scope).sort((a,b)=>b.length-a.length)[0]||[],x=number-1,series=cont.map(r=>r.slice(2,8).includes(number)?1:0),m=avg(series),v=variance(series),lags=[];
 for(let lag=1;lag<=Math.min(30,series.length-2);lag++){let sum=0;for(let i=lag;i<series.length;i++)sum+=(series[i]-m)*(series[i-lag]-m);lags.push({lag,r:v?sum/((series.length-lag)*v):null});}
 const spectrum=[];if(series.length>=20&&v){for(let k=1;k<=Math.floor(series.length/2);k++){let re=0,im=0;for(let i=0;i<series.length;i++){const a=2*Math.PI*k*i/series.length;re+=(series[i]-m)*Math.cos(a);im+=(series[i]-m)*Math.sin(a);}spectrum.push({period:series.length/k,power:(re*re+im*im)/series.length});}spectrum.sort((a,b)=>b.power-a.power);}
 const change=[];let seen=0;const total=net.counts[x],min=Math.max(30,Math.ceil(n*.1));for(let i=1;i<n;i++){seen+=+net.a[i-1].includes(x);if(i<min||n-i<min)continue;const d=seen/i-(total-seen)/(n-i),pooled=total/n,se=Math.sqrt(pooled*(1-pooled)*(1/i+1/(n-i)));change.push({at:net.rows[i][0],date:net.rows[i][1],first:seen/i,last:(total-seen)/(n-i),z:se?d/se:0});}change.sort((a,b)=>Math.abs(b.z)-Math.abs(a.z));
 // Empirical binary covariance matrix and dominant eigenvalue; finite-sample reference is descriptive.
 const cov=new Float64Array(3600);if(n)for(let i=0;i<60;i++)for(let j=0;j<60;j++)cov[i*60+j]=(i===j?net.counts[i]:net.co[i*60+j])/n-net.counts[i]*net.counts[j]/(n*n);
 const eigen=dominantEigen(cov);
 const risk=Array.from({length:31},(_,age)=>({age,atRisk:0,events:0}));let windows=0;for(const seg of segments(net.rows,scope)){let age=null;for(const r of seg){const hit=r.slice(2,8).includes(number);if(age!==null){const j=Math.min(age,30);risk[j].atRisk++;risk[j].events+=+hit;windows++;}age=hit?0:age===null?null:age+1;}}
 const temporalMI=(()=>{let a=[0,0,0,0];for(let i=1;i<series.length;i++)a[2*series[i-1]+series[i]]++;let t=a.reduce((s,v)=>s+v,0),mi=0;if(!t)return 0;for(let i=0;i<2;i++)for(let j=0;j<2;j++){let p=a[i*2+j]/t;if(p)mi+=p*Math.log2(p/((a[i*2]+a[i*2+1])/t*(a[j]+a[j+2])/t));}return mi;})();
 // Predictive code length: train and test halves, binary log loss averaged per number.
 let coded=null;if(n>=60){const a=net.a.slice(0,Math.floor(n/2)),b=net.a.slice(a.length),f=new Uint32Array(60);for(const g of a)for(const i of g)f[i]++;let loss=0;for(const g of b)for(let i=0;i<60;i++){const p=(f[i]+1)/(a.length+10);loss-=Math.log2(g.includes(i)?p:1-p);}coded=loss/(60*b.length);}
 let survival=1;for(const r of risk){if(r.age===30){r.survival=null;continue;}if(r.atRisk){survival*=1-r.events/r.atRisk;r.survival=survival;}else r.survival=null;}
 return {entropy,uniformEntropy:Math.log2(60),spaceEntropy:Math.log2(TOTAL),coded,uniformCode:-(.1*Math.log2(.1)+.9*Math.log2(.9)),segment:series.length,lags,spectrum,change:change.slice(0,5),cov,eigen,idealEigen:.09*60/59,risk,windows,temporalMI};
}
