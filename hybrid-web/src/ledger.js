const KEY="clearcue.privacy-ledger.v1";
const empty=()=>({onDevice:0,cloud:0,escalated:0});
let counts=empty();try{counts={...empty(),...JSON.parse(localStorage.getItem(KEY)||"{}")};}catch{}
export function getLedger(){return {...counts};}
export function recordInference(source,{fallback=false}={}){if(source==="device")counts.onDevice++;if(source==="cloud")counts.cloud++;if(fallback)counts.escalated++;save();}
export function resetLedger(){counts=empty();save();}
function save(){try{localStorage.setItem(KEY,JSON.stringify(counts));}catch{};window.dispatchEvent(new CustomEvent("clearcue-ledger",{detail:getLedger()}));}
