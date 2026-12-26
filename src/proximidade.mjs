// Todos os pares não ordenados de um mesmo sorteio, sem exigir vizinhança
// na lista ordenada: 05, 06, 07 contém 05–06, 06–07 e também 05–07.
export function pairsWithGap(nums,maxGap=3){
  const sorted=[...new Set(nums)].sort((a,b)=>a-b),pairs=[];
  for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
    const gap=sorted[j]-sorted[i];
    if(gap>maxGap)break;
    pairs.push({nums:[sorted[i],sorted[j]],gap});
  }
  return pairs;
}
export function possibleNearPairs(){
  return [1,2,3].flatMap(gap=>Array.from({length:60-gap},(_,i)=>({nums:[i+1,i+1+gap],gap})));
}
