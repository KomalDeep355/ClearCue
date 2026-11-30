import schema from "../disclosure_schema.json";
export function checkGaps(clauses){
 return schema.topics.map(topic=>{
  const patterns=topic.patterns.map(p=>new RegExp(p,"i"));
  const hits=clauses.filter(c=>patterns.some(p=>p.test(c.text)));
  return {id:topic.id,label:topic.label,question:topic.question,status:hits.length?"mentioned":"not_found",evidence:hits.slice(0,2).map(c=>c.text),clause_ids:hits.slice(0,3).map(c=>c.id)};
 });
}
