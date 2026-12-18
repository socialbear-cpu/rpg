export type ProgressionRule = ({mode:'linear';cost:number}|{mode:'progressive';base:number;increment:number}|{mode:'custom';thresholds:number[];extrapolate?:boolean|undefined}) & {max_level?:number|undefined};
export interface ProgressionValues {level:number;xp_in_level:number;xp_to_next_level:number}

/** Integer arithmetic shared by the editor preview and contract tests. */
export function calculateProgression(rule:ProgressionRule,totalXp:number):ProgressionValues{
 if(!Number.isSafeInteger(totalXp)||totalXp<0||totalXp>=Number.MAX_SAFE_INTEGER)throw Error('XP fora dos limites.');
 const xp=BigInt(totalXp);
 const positive=(value:number)=>Number.isSafeInteger(value)&&value>=1&&value<=1_000_000;
 let threshold:(intervals:bigint)=>bigint;
 if(rule.mode==='linear'){
  if(!positive(rule.cost))throw Error('Custo inválido.');
  threshold=n=>n*BigInt(rule.cost);
 }else if(rule.mode==='progressive'){
  if(!positive(rule.base)||!Number.isInteger(rule.increment)||rule.increment<0||rule.increment>1_000_000)throw Error('Curva inválida.');
  threshold=n=>n*BigInt(rule.base)+n*(n-1n)*BigInt(rule.increment)/2n;
 }else{
  if(rule.thresholds.length<2||rule.thresholds.length>500||rule.thresholds[0]!==0||rule.thresholds.some((v,i)=>!Number.isSafeInteger(v)||v<0||v>1_000_000_000_000||i>0&&v<=rule.thresholds[i-1]!))throw Error('Marcos inválidos.');
  const points=rule.thresholds.map(BigInt),last=BigInt(points.length-1),interval=points.at(-1)!-points.at(-2)!;
  threshold=n=>n<=last?points[Number(n)]!:points.at(-1)!+(n-last)*interval;
 }
 if(rule.max_level!==undefined&&(!Number.isInteger(rule.max_level)||rule.max_level<1||rule.max_level>1_000_000))throw Error('Nível máximo inválido.');
 const limit=Math.min(rule.max_level??Number.MAX_SAFE_INTEGER,rule.mode==='custom'&&rule.extrapolate===false?rule.thresholds.length:Number.MAX_SAFE_INTEGER);
 let low=0n,high=xp+1n<BigInt(limit)?xp+1n:BigInt(limit);
 while(low+1n<high){const mid=(low+high)/2n;if(threshold(mid)<=xp)low=mid;else high=mid;}
 return{level:Number(low+1n),xp_in_level:Number(xp-threshold(low)),xp_to_next_level:low+1n===BigInt(limit)?0:Number(threshold(low+1n)-xp)};
}
