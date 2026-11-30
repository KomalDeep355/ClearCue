export const RED_FLAGS=[
 ["auto_renewal","Automatic renewal",/auto(?:matic(?:ally)?)?[- ]?renew|renew(?:s|ed)? automatically/i,"Check how and when you can cancel."],
 ["arbitration","Mandatory arbitration",/arbitrat|class action waiver/i,"This may limit how disputes can be resolved."],
 ["data_sharing","Third-party data sharing",/share.{0,80}(third part|advertis|partner)|advertising partners/i,"Check who receives the data and for what purpose."],
 ["ai_training","AI or model training",/train.{0,50}(ai|model|machine learning)|machine learning/i,"Check whether your content may be used to improve AI systems."],
 ["unilateral_change","Unilateral changes",/sole discretion|change.{0,60}(terms|agreement|policy)/i,"Check whether changes can take effect without your agreement."],
 ["liability","Liability limitation",/limitation of liability|not liable|disclaim/i,"Check which losses or responsibilities are excluded."],
 ["fees","Fees or penalties",/late fee|penalt|non-refundable|forfeit|deposit/i,"Check when charges apply and whether they can be refunded."],
 ["retention","Data retention",/retain|retention|months|years/i,"Check the retention period and deletion process."]
];
export function scanFlags(clauses){return RED_FLAGS.flatMap(([id,label,re,tip])=>{const hits=clauses.filter(c=>re.test(c.text));return hits.length?[{id,label,tip,clauses:hits.slice(0,3)}]:[];});}
