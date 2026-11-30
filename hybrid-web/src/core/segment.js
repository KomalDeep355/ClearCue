const SENTENCE = /(?<=[.!?;])\s+(?=[A-Z0-9"“(•\-])/g;
function splitLong(piece,maxLen){
 const parts=[];let start=0,at=0;
 while(at<piece.length){
  let end=Math.min(at+maxLen,piece.length);
  if(end<piece.length){let cut=Math.max(piece.lastIndexOf(", ",end),piece.lastIndexOf(": ",end),piece.lastIndexOf(" ",end));if(cut>at+maxLen*.55)end=cut+1;}
  parts.push([start,end]);start=end;while(start<piece.length&&piece[start]===" ")start++;at=start;
 }
 return parts;
}
export function segment(text,{minLen=15,maxLen=450}={}){
 const out=[];let section="";const blocks=/\S[\s\S]*?(?=\n\s*\n|$)/g;
 for(const m of text.matchAll(blocks)){
  const block=m[0],base=m.index,trimmed=block.trim();if(!trimmed)continue;
  if(!trimmed.includes("\n")&&(trimmed.startsWith("#")||(trimmed.length<80&&!/[.:;,?]$/.test(trimmed)))){section=trimmed.replace(/^#+/,"").trim();continue;}
  let start=0;const spans=[];for(const s of block.matchAll(SENTENCE)){spans.push([start,s.index]);start=s.index+s[0].length;}spans.push([start,block.length]);
  for(const [a,b] of spans){const raw=block.slice(a,b),lead=raw.length-raw.trimStart().length,piece=raw.trim();if(piece.length<minLen)continue;
   for(const [x,y] of (piece.length>maxLen?splitLong(piece,maxLen):[[0,piece.length]])){const part=piece.slice(x,y).trim();if(part.length<minLen)continue;const pos=base+a+lead+x;out.push({id:`c${out.length}`,text:part,section,start:pos,end:pos+part.length});}
  }
 }
 return out;
}
