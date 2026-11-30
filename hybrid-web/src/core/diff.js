const words=s=>new Set((s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]));
const similarity=(a,b)=>{const A=words(a),B=words(b);if(!A.size&&!B.size)return 1;let n=0;for(const w of A)if(B.has(w))n++;return n/(A.size+B.size-n);};
export function compareClauses(oldClauses,newClauses){
 const used=new Set(),out=[];
 for(const newer of newClauses){let best=-1,score=0;oldClauses.forEach((old,i)=>{if(used.has(i))return;const s=similarity(old.text,newer.text);if(s>score){score=s;best=i;}});
  if(best>=0&&score>=.94){used.add(best);continue;}
  if(best>=0&&score>=.42){used.add(best);out.push({type:"changed",before:oldClauses[best],after:newer,similarity:score});}
  else out.push({type:"added",before:null,after:newer,similarity:score});
 }
 oldClauses.forEach((old,i)=>{if(!used.has(i))out.push({type:"removed",before:old,after:null,similarity:0});});
 return out;
}
