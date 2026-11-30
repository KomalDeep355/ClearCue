import fs from "node:fs";
import { segment } from "../src/core/segment.js";
import { PolicyIndex } from "../src/core/bm25.js";

const file=process.argv[2]||"benchmark/questions.example.jsonl";
const rows=fs.readFileSync(file,"utf8").split(/\r?\n/).filter(Boolean).map(x=>JSON.parse(x));
let hits=0,totalGold=0,answered=0;
for(const row of rows){
 const text=fs.readFileSync(row.policy_file,"utf8");
 const clauses=segment(text),index=new PolicyIndex(clauses);
 const retrieved=index.search(row.question,6).map(c=>c.id);
 const gold=row.gold_clause_ids||[];
 const found=gold.filter(id=>retrieved.includes(id)).length;
 hits+=found;totalGold+=gold.length;if(found===gold.length&&gold.length)answered++;
 process.stdout.write(`${row.id}: recall@6 ${(found/Math.max(1,gold.length)).toFixed(2)} | retrieved ${retrieved.join(", ")} | gold ${gold.join(", ")}\n`);
}
console.log(`\nRecall@6: ${(hits/Math.max(1,totalGold)).toFixed(3)} (${hits}/${totalGold} gold clauses)`);
console.log(`All-gold-hit questions: ${answered}/${rows.length}`);
console.log("This measures retrieval only, not answer correctness or legal interpretation.");
