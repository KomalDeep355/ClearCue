export function parseJSON(raw){
 if(!raw)return null;const s=String(raw).trim().replace(/^```(?:json)?\s*/i,"").replace(/```$/,"").trim();
 try{return JSON.parse(s);}catch{const a=s.indexOf("{"),b=s.lastIndexOf("}");if(a>=0&&b>a){try{return JSON.parse(s.slice(a,b+1));}catch{}}return null;}
}
