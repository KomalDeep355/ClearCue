const CATEGORIES = [
  {
    id: "data_collected",
    label: "Data collected",
    found: [
      /\b(?:we|our service|the service)\s+(?:may\s+)?(?:collect|gather|obtain|receive)\b.{0,100}\b(?:data|information|details|personal|usage|location|device|contact|account|payment|health)\b/i,
      /\b(?:collect|gather|obtain|receive)\b.{0,100}\b(?:your|personal|usage|location|device|contact|account|payment|health)\b/i,
      /\b(?:data|information|details)\b.{0,80}\b(?:we|that we)\s+(?:collect|gather|obtain|receive)\b/i,
    ],
    unclear: [/\bpersonal data\b|\bpersonal information\b|\binformation about you\b|\buser data\b/i],
  },
  {
    id: "purpose",
    label: "Purpose of collection",
    found: [
      /\b(?:use|process|collect)\b.{0,100}\b(?:to|for)\b.{0,80}\b(?:provide|deliver|operate|improve|personaliz|communicat|advertis|market|protect|support|analy[sz]|secure|research|billing|fraud)\w*/i,
      /\bfor (?:the )?purposes? of\b.{0,80}\b(?:service|support|analytics|marketing|advertising|security|billing|fraud|research|improvement|personalization)\b/i,
    ],
    unclear: [/\bpurposes?\b|\buse your (?:data|information|content)\b|\bprocess your (?:data|information|content)\b/i],
  },
  {
    id: "third_party_sharing",
    label: "Third-party sharing",
    found: [
      /\b(?:share|disclose|sell|provide|transfer)\b.{0,100}\b(?:third[- ]part|partner|affiliate|service provider|vendor|advertis|processor)\w*/i,
      /\b(?:third[- ]part|partner|affiliate|service provider|vendor|advertis|processor)\w*.{0,100}\b(?:receive|access|collect|process|share|disclose|sell|transfer)\b/i,
    ],
    unclear: [/\bthird[- ]part(?:y|ies)\b|\bpartners?\b|\baffiliates?\b|\bservice providers?\b|\bvendors?\b/i],
  },
  {
    id: "retention",
    label: "Data retention",
    found: [
      /\b(?:retain|keep|store|preserve)\w*.{0,100}\b(?:data|information|records|content|account|personal)\b/i,
      /\b(?:data|information|records|content)\b.{0,80}\b(?:retain|keep|store|preserve)\w*/i,
      /\bretention period\b/i,
    ],
    unclear: [/\bretention\b|\bretained\b|\bstored\b|\bkept\b/i],
  },
  {
    id: "deletion_rights",
    label: "User deletion rights",
    found: [
      /\b(?:you|users?|customers?|account holders?)\b.{0,80}\b(?:can|may|cannot|can't|right to|request|ask us to)\b.{0,60}\b(?:delete|erase|remove|destroy)\w*/i,
      /\b(?:right to be forgotten|data erasure)\b/i,
    ],
    unclear: [/\bdelet(?:e|ion|ing)\b|\beras(?:e|ure)\b|\bremove your data\b|\bclose your account\b/i],
  },
  {
    id: "ai_training",
    label: "AI training disclosures",
    found: [
      /\b(?:train|training|fine[- ]?tun\w*|improv\w*)\b.{0,80}\b(?:ai|artificial intelligence|machine learning|models?|large language|llm|generative)\b.{0,80}\b(?:data|information|content|prompts?|inputs?)\b/i,
      /\b(?:data|information|content|prompts?|inputs?)\b.{0,80}\b(?:train|training|fine[- ]?tun\w*)\b.{0,80}\b(?:ai|artificial intelligence|machine learning|models?|large language|llm|generative)\b/i,
      /\b(?:ai|artificial intelligence|machine learning|models?|large language|llm|generative)\b.{0,80}\b(?:train|training|fine[- ]?tun\w*)\b.{0,80}\b(?:data|information|content|prompts?|inputs?)\b/i,
      /\b(?:data|information|content|prompts?|inputs?)\b.{0,80}\b(?:ai|artificial intelligence|machine learning|models?|large language|llm|generative)\b.{0,80}\b(?:train|training|fine[- ]?tun\w*)\b/i,
    ],
    unclear: [/\b(?:ai|artificial intelligence|machine learning|large language model|llm|generative ai)\b/i],
  },
];

function matchesAny(text, patterns) {
  return patterns.some((pattern) => pattern.test(text));
}

export function buildNutritionLabel(clauses) {
  return CATEGORIES.map(({ id, label, found, unclear }) => {
    const explicit = clauses.filter((clause) => matchesAny(clause.text, found));
    const possible = clauses.filter((clause) => matchesAny(clause.text, unclear));
    const evidence = explicit.length ? explicit : possible;

    return {
      id,
      label,
      status: explicit.length ? "Found" : possible.length ? "Unclear" : "Not found",
      clauses: evidence.slice(0, 2),
    };
  });
}
