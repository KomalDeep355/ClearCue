import "./styles.css";
import { firebaseReady, appCheckReady, runtimeConfig } from "./firebase.js";
import { runAI } from "./ai/router.js";
import { answerPrompt, translatePrompt } from "./ai/prompts.js";
import { segment } from "./core/segment.js";
import { PolicyIndex } from "./core/bm25.js";
import { verifyEvidence } from "./core/verify.js";
import { checkGaps } from "./core/gaps.js";
import { scanFlags } from "./core/redflags.js";
import { compareClauses } from "./core/diff.js";
import { rerankClauses } from "./core/learned-reranker.js";
import { buildNutritionLabel } from "./core/nutrition-label.js";
import { getLedger, recordInference, resetLedger } from "./ledger.js";

const $ = id => document.getElementById(id);
let documentText = "", clauses = [], policyIndex = null, documentName = "Document";
let relevanceModel = null, rerankerLoadPromise = null;
const LANG = {en:"English",hi:"Hindi",pa:"Punjabi"};
const VERDICT = {yes:"The document says yes",no:"The document says no",partly:"Partly addressed",not_specified:"Not specified in the document"};
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const privateMode = () => $("privateMode").checked;

function loadRelevanceModel(){
 if(!rerankerLoadPromise){
  rerankerLoadPromise=fetch("/models/privacyqa-reranker.json")
   .then(response=>{
    if(!response.ok){
     if(response.status===404)console.info("Learned reranker not installed; using BM25.");
     else console.warn(`Learned reranker unavailable (HTTP ${response.status}); using BM25.`);
     return null;
    }
    return response.json();
   })
   .then(model=>{relevanceModel=model;return model;})
   .catch(error=>{console.warn("Learned reranker unavailable; using BM25.",error);return null;});
 }
 return rerankerLoadPromise;
}

function renderSourcePreview(evidence){
 const ranges=evidence.filter(e=>e.start>=0&&e.end>e.start).map(e=>[e.start,e.end]).sort((a,b)=>a[0]-b[0]);
 if(!ranges.length){$("sourceView").hidden=true;return;}
 let html="",cursor=0;
 for(const [start,end] of ranges){if(start<cursor)continue;html+=esc(documentText.slice(cursor,start))+`<mark>${esc(documentText.slice(start,end))}</mark>`;cursor=end;}
 html+=esc(documentText.slice(cursor));$("sourcePreview").innerHTML=html;$("sourceView").hidden=false;
}

function showSourceClause(clauseId){
 const clause=clauses.find(item=>item.id===clauseId);
 if(!clause){console.warn("Could not locate the selected policy clause in the analysed document.");return;}
 renderSourcePreview([clause]);
 $("sourceView").open=true;
 $("sourceView").scrollIntoView({behavior:"smooth",block:"center"});
}

function renderLedger(){const c=getLedger();$("localCount").textContent=c.onDevice;$("cloudCount").textContent=c.cloud;$("escalationCount").textContent=c.escalated;}
window.addEventListener("clearcue-ledger",renderLedger);renderLedger();

function setRoute(source,label=""){const b=$("routeBadge");b.className=`route-badge ${source||"neutral"}`;b.textContent=label||({device:"Processed on this device",cloud:"Processed in the cloud",neutral:"Not run yet"}[source]||"Source not reported");}
function setOutput(id,html,empty=false){$(id).innerHTML=html;$(id).classList.toggle("empty",empty);}
function requireDocument(){if(!documentText||!clauses.length){$("docStatus").textContent="Add a document and select Analyse document first.";return false;}return true;}
function analyse(text,name){
 documentText=text;documentName=name||"Untitled document";clauses=segment(text,{maxLen:runtimeConfig.maxClauseChars});policyIndex=new PolicyIndex(clauses);
 $("docText").value=text;$("docTitle").value=documentName;$("docStatus").textContent="Document analysed locally.";
 $("docStats").hidden=false;$("docStats").innerHTML=`<span><b>${clauses.length}</b> clauses</span><span><b>${text.length.toLocaleString()}</b> characters</span><span>Stored in this tab only</span>`;
 setOutput("answer","Document ready. Ask a question to see evidence from the text.",true);$("sourceView").hidden=true;
}
async function loadSample(){const r=await fetch("/policies/acme-notes-sample.txt");if(!r.ok)throw new Error("Could not load the sample policy.");const t=await r.text();analyse(t,"Acme sample privacy policy");}
async function fileText(file){
 if(file.type==="application/pdf"||file.name.toLowerCase().endsWith(".pdf")){
  const pdfjs=await import("pdfjs-dist/build/pdf.mjs");pdfjs.GlobalWorkerOptions.workerSrc=new URL("pdfjs-dist/build/pdf.worker.mjs",import.meta.url).toString();
  const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;const pages=[];
  for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const content=await page.getTextContent();pages.push(content.items.map(x=>x.str).join(" "));}
  return pages.join("\n\n");
 }
 return await file.text();
}
function activateTabs(){document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b===btn));document.querySelectorAll(".tab-panel").forEach(p=>p.hidden=p.id!==`tab-${btn.dataset.tab}`);}));}

async function consentCloud(reason){
 if(privateMode())throw new Error("Private mode is on. ClearCue will not send this question or document clauses to the cloud. Turn Private mode off if you want to allow cloud processing.");
 return window.confirm(`${reason}\n\nOnly your question and the selected document clauses will be sent to the cloud model. Continue?`);
}
async function aiCall(prompt,{forceCloud=false}={}){
 // runAI rejects any cloud request while Private mode is enabled.
 return runAI(prompt,{privateMode:privateMode(),forceCloud,onProgress:p=>{$("modelStatus").textContent=`Preparing on-device model ${p}%`; }});
}
function safeAnswer(j){
 const verdict=["yes","no","partly","not_specified"].includes(j?.verdict)?j.verdict:"not_specified";
 return {verdict,explanation:String(j?.explanation||""),why_it_matters:String(j?.why_it_matters||""),evidence:Array.isArray(j?.evidence)?j.evidence:[],supported:j?.supported===true,support_note:String(j?.support_note||""),follow_ups:Array.isArray(j?.follow_ups)?j.follow_ups.slice(0,3):[]};
}
async function ask(){
 if(!requireDocument())return;
 const question=$("question").value.trim();if(!question){$("question").focus();return;}
 const answerLang=$("answerLang").value;const nonEnglish=/[^\x00-\x7F]/.test(question)||answerLang!=="en";
 $("ask").disabled=true;$("ask").textContent="Checking the document…";$("modelStatus").textContent="Preparing inference…";setOutput("answer","Retrieving relevant clauses locally…",true);
 try{
  let searchQuery=question, forceCloud=false, result, source="device";
  if(nonEnglish){
   if(!(await consentCloud("This language or answer setting requires cloud AI in this version."))){setOutput("answer","No data was sent. Choose English or turn off Private mode to continue.",true);return;}
   forceCloud=true;
   const tr=await aiCall(translatePrompt(question),{forceCloud:true});searchQuery=String(tr.data.english_query||question);
  }
  await loadRelevanceModel();
  const candidateCount=Math.max(runtimeConfig.maxClauses*4,24);
  const candidates=policyIndex.search(searchQuery,candidateCount);
  const hits=relevanceModel
   ?rerankClauses(searchQuery,candidates,relevanceModel).slice(0,runtimeConfig.maxClauses)
   :candidates.slice(0,runtimeConfig.maxClauses);
  if(!hits.length){
   setRoute("neutral");
   setOutput("answer",`<div class="answer-card"><h3>Not specified in the retrieved text</h3><p>ClearCue could not find clauses that match this question. Try using the wording from the document or a more specific question. No AI request was made.</p></div>`);
   return;
  }
  const prompt=answerPrompt({question,clauses:hits,answerLanguage:LANG[answerLang]||"English"});
  if(forceCloud){result=await aiCall(prompt,{forceCloud:true});source=result.source;}
  else{
   try{result=await aiCall(prompt);source=result.source;}
   catch(deviceError){
    if(!(await consentCloud("The on-device model is unavailable or could not complete this request. Allow a cloud fallback?"))){throw new Error("On-device processing was unavailable. No cloud request was made.");}
    result=await aiCall(prompt,{forceCloud:true});source="cloud";
   }
  }
  let raw=safeAnswer(result.data), checked=verifyEvidence(raw.evidence,hits,documentText);
  if(source==="device"&&(!checked.verified.length||!raw.supported)){
   if(await consentCloud("ClearCue could not verify the on-device answer against the source text. Allow a cloud second opinion using only the question and retrieved clauses?")){
    result=await aiCall(prompt,{forceCloud:true});source="cloud";raw=safeAnswer(result.data);checked=verifyEvidence(raw.evidence,hits,documentText);
   }
  }
  let finalVerdict=raw.verdict;
  if(!checked.verified.length||!raw.supported)finalVerdict="not_specified";
  if(source==="device"||source==="cloud")recordInference(source,{fallback:source==="cloud"&&!forceCloud});
  setRoute(source);
  const evidence=checked.verified.map(e=>`<div class="evidence"><blockquote>“${esc(e.quote)}”</blockquote><small>${esc(e.section||"Document clause")} · quotation matched in source text</small></div>`).join("");
  renderSourcePreview(checked.verified);
  const warnings=[...checked.warnings,...(!raw.supported?[`The model could not confirm that the cited text directly supports its explanation. The answer has been downgraded to "not specified".`]:[])];
  setOutput("answer",`<div class="answer-card"><span class="badge ${source}">${source==="device"?"Processed on this device":"Processed in the cloud"}</span><h3>${esc(VERDICT[finalVerdict])}</h3><p>${esc(raw.explanation||"The selected clauses do not clearly answer this question.")}</p>${raw.why_it_matters?`<p><b>Why it matters:</b> ${esc(raw.why_it_matters)}</p>`:""}${evidence||"<p>No verifiable supporting quotation was found.</p>"}${raw.support_note?`<p class="muted">Evidence check: ${esc(raw.support_note)}</p>`:""}${warnings.map(w=>`<div class="warning">${esc(w)}</div>`).join("")}${raw.follow_ups.length?`<p><b>Questions to consider</b></p><ul>${raw.follow_ups.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}</div>`);
 }catch(err){setRoute("neutral");setOutput("answer",`<div class="warning">${esc(err.message||"Something went wrong.")}</div>`);}
 finally{$("ask").disabled=false;$("ask").textContent="Ask ClearCue";$("modelStatus").textContent=!firebaseReady?"Add Firebase configuration":!appCheckReady?"App Check site key required":"Firebase AI Logic ready";}
}

function renderFlags(){
 if(!requireDocument())return;const groups=scanFlags(clauses);
 setOutput("flags",groups.length?groups.map(g=>`<div class="item"><strong>${esc(g.label)}</strong><small>${esc(g.tip)}</small>${g.clauses.map(c=>`<div class="evidence"><blockquote>${esc(c.text)}</blockquote><small>Clause ${esc(c.id)}</small></div>`).join("")}</div>`).join(""):"No keyword-matched red flags were found. This does not prove the document is risk-free.");
}
function renderGaps(){
 if(!requireDocument())return;const results=checkGaps(clauses);
 setOutput("gaps",results.map(g=>`<div class="item"><strong>${esc(g.label)} <span class="muted">— ${g.status==="mentioned"?"mentioned":"not found"}</span></strong><small>${esc(g.question)}</small>${g.evidence.map(t=>`<div class="evidence"><blockquote>${esc(t)}</blockquote><small>Keyword match; not a legal conclusion</small></div>`).join("")}</div>`).join(""));
}
function renderNutritionLabel(){
 if(!requireDocument())return;
 const labels=buildNutritionLabel(clauses);
 const explanations={
  Found:"A matching disclosure was detected. Review its scope and exceptions.",
  Unclear:"The topic is mentioned, but this scan could not identify a clear disclosure.",
  "Not found":"No matching clause was detected. This does not prove the policy excludes the practice.",
 };
 const statusClass={Found:"found",Unclear:"unclear","Not found":"not-found"};
 const html=`<p class="nutrition-note">Generated locally from policy text. Keyword matches can miss context; “Not found” is not proof of absence.</p>${labels.map(item=>`<article class="nutrition-card"><div class="nutrition-card-head"><h3>${esc(item.label)}</h3><span class="nutrition-status ${statusClass[item.status]}">${esc(item.status)}</span></div><p>${esc(explanations[item.status])}</p>${item.clauses.map(clause=>`<div class="nutrition-evidence"><blockquote>“${esc(clause.text)}”</blockquote><a href="#sourceView" data-clause-id="${esc(clause.id)}">View clause in document</a></div>`).join("")}</article>`).join("")}`;
 setOutput("nutritionLabel",html);
}
function renderDiff(){
 if(!requireDocument())return;const old=$("oldText").value.trim();if(!old){setOutput("diff","Paste the previous version first.");return;}
 const changes=compareClauses(segment(old),clauses);
 setOutput("diff",changes.length?changes.map(c=>`<div class="item"><strong>${c.type.toUpperCase()}</strong>${c.before?`<div class="evidence"><small>Before</small><blockquote>${esc(c.before.text)}</blockquote></div>`:""}${c.after?`<div class="evidence"><small>Current</small><blockquote>${esc(c.after.text)}</blockquote></div>`:""}</div>`).join(""):"No material clause-level text differences were detected.");
}
function voice(){
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){$("voiceStatus").textContent="Speech recognition is not available in this browser. Type your question instead.";return;}
 const rec=new SR();rec.lang=({en:"en-IN",hi:"hi-IN",pa:"pa-IN"})[$("answerLang").value]||"en-IN";rec.interimResults=false;rec.maxAlternatives=1;
 $("voiceStatus").textContent="Listening…";rec.onresult=e=>{$("question").value=e.results[0][0].transcript;$("voiceStatus").textContent="Transcript added. Review it before selecting Ask ClearCue.";};rec.onerror=e=>$("voiceStatus").textContent=`Speech recognition error: ${e.error}. You can type instead.`;rec.onend=()=>{};rec.start();
}
function init(){
 if("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(err=>console.warn("Offline shell unavailable:",err));
 $("modelStatus").textContent=!firebaseReady?"Firebase setup required":!appCheckReady?"App Check site key required":"Firebase AI Logic ready";
 if(!firebaseReady)$("modelStatus").title="Copy .env.example to .env.local and add your Firebase web app configuration.";
 else if(!appCheckReady)$("modelStatus").title="Add VITE_RECAPTCHA_SITE_KEY. App Check is enforced for Firebase AI Logic.";
 activateTabs();
 $("loadSample").addEventListener("click",()=>loadSample().catch(e=>$("docStatus").textContent=e.message));
 $("analyse").addEventListener("click",()=>{const t=$("docText").value.trim();if(!t){$("docStatus").textContent="Paste or upload a document first.";return;}analyse(t,$("docTitle").value);});
 $("docFile").addEventListener("change",async e=>{const f=e.target.files?.[0];if(!f)return;try{const t=await fileText(f);$("docMeta").textContent=`${f.name} · read locally`;analyse(t,$("docTitle").value||f.name);}catch(err){$("docStatus").textContent=err.message;}});
 $("ask").addEventListener("click",ask);$("scan").addEventListener("click",renderFlags);$("checkGaps").addEventListener("click",renderGaps);$("compare").addEventListener("click",renderDiff);$("mic").addEventListener("click",voice);
 $("buildNutritionLabel").addEventListener("click",renderNutritionLabel);
 $("nutritionLabel").addEventListener("click",event=>{const link=event.target.closest("a[data-clause-id]");if(!link)return;event.preventDefault();showSourceClause(link.dataset.clauseId);});
 $("resetLedger").addEventListener("click",()=>{resetLedger();renderLedger();});
 if(firebaseReady&&appCheckReady&&import.meta.env.DEV&&import.meta.env.VITE_APPCHECK_DEBUG==="true")$("modelStatus").textContent="Firebase ready · App Check debug mode";
}
init();
