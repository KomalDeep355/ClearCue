// Lightweight browser inference for the TF-IDF + logistic regression model
// trained by ml/train_privacyqa.py. Runs locally; no network request is made.
function normalize(text) {
  return String(text ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}
function terms(text) {
  return normalize(text).match(/[\p{L}\p{N}_]{2,}/gu) || [];
}
function vectorize(text, model) {
  const t = terms(text), counts = new Map();
  for (let i = 0; i < t.length; i++) {
    const uni = t[i]; counts.set(uni, (counts.get(uni) || 0) + 1);
    if (i + 1 < t.length) {
      const bi = `${t[i]} ${t[i + 1]}`;
      counts.set(bi, (counts.get(bi) || 0) + 1);
    }
  }
  const entries = [];
  let norm2 = 0;
  for (const [token, tf] of counts) {
    const idx = model.vocabulary[token];
    if (idx === undefined) continue;
    const value = (1 + Math.log(tf)) * model.idf[idx];
    entries.push([idx, value]); norm2 += value * value;
  }
  const norm = Math.sqrt(norm2) || 1;
  return entries.map(([idx, value]) => [idx, value / norm]);
}
function probability(text, model) {
  const x = vectorize(text, model);
  let z = model.intercept;
  for (const [idx, value] of x) z += model.coef[idx] * value;
  return 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, z))));
}
export function rerankClauses(question, clauses, model) {
  if (!model?.vocabulary || !Array.isArray(model.idf) || !Array.isArray(model.coef)) return clauses;
  return clauses.map((clause, index) => ({
    clause,
    pRelevant: probability(`${question} ${clause.text}`, model),
    originalRank: index
  })).sort((a, b) => b.pRelevant - a.pRelevant || a.originalRank - b.originalRank)
    .map(x => x.clause);
}
