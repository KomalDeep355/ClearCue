const TOKEN = /[\p{L}\p{N}]+/gu;
const STOP = new Set(["the","a","an","of","to","and","or","is","are","we","you","your","our","in","on","for","that","this","with","may","can","be","my","me","i","it","do","does","how","what","which"]);
export const tokenize = s => (s.toLowerCase().match(TOKEN)||[]).filter(t=>!STOP.has(t));
export class PolicyIndex {
  constructor(clauses,{k1=1.5,b=.75}={}) {
    this.clauses=clauses; this.k1=k1; this.b=b;
    this.docs=clauses.map(c=>tokenize(`${c.text} ${c.section||""}`));
    this.lengths=this.docs.map(d=>d.length);
    this.avg=this.lengths.reduce((a,n)=>a+n,0)/Math.max(1,this.lengths.length);
    this.df=new Map();
    this.tf=this.docs.map(d=>{const m=new Map(); for(const t of d)m.set(t,(m.get(t)||0)+1); for(const t of m.keys())this.df.set(t,(this.df.get(t)||0)+1); return m;});
  }
  search(query,k=6) {
    const terms=tokenize(query); if(!terms.length)return [];
    return this.clauses.map((clause,i)=>{
      let score=0;
      for(const term of terms){const f=this.tf[i].get(term)||0;if(!f)continue;const df=this.df.get(term)||0;const idf=Math.log(1+(this.clauses.length-df+.5)/(df+.5));score+=idf*(f*(this.k1+1))/(f+this.k1*(1-this.b+this.b*this.lengths[i]/(this.avg||1)));}
      return {clause,score};
    }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,k).map(x=>x.clause);
  }
}
