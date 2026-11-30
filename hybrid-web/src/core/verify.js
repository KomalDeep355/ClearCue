const MAP={"“":'"',"”":'"',"‘":"'","’":"'","–":"-","—":"-","\u00a0":" "};
export function normalize(s){let x=String(s||"").normalize("NFKC");for(const [a,b] of Object.entries(MAP))x=x.split(a).join(b);return x.replace(/\s+/g," ").trim().toLowerCase();}
export function locateRange(quote,text){const n=normalize(text),q=normalize(quote).replace(/^[ .…]+|[ .…]+$/g,"");if(!q||q.length<8)return null;const i=n.indexOf(q);if(i<0)return null;
  // Exact raw match first; normalized offsets are not safe for Unicode transformations.
  const raw=String(text).indexOf(String(quote).trim());return raw>=0?[raw,raw+String(quote).trim().length]:null;
}
export function verifyEvidence(evidence,clauses,fullText){
  const verified=[],warnings=[];
  for(const ev of Array.isArray(evidence)?evidence:[]){
    const quote=String(ev?.quote||"").trim();if(!quote)continue;
    let clause=clauses.find(c=>c.id===ev.clause_id&&normalize(c.text).includes(normalize(quote)));
    if(!clause)clause=clauses.find(c=>normalize(c.text).includes(normalize(quote)));
    if(!clause){warnings.push("A model-provided quotation could not be matched to a retrieved clause and was removed.");continue;}
    const range=locateRange(quote,fullText);
    verified.push({clause_id:clause.id,section:clause.section||"",quote,clause_text:clause.text,start:range?.[0]??-1,end:range?.[1]??-1,verified:true});
  }
  return {verified,warnings};
}
