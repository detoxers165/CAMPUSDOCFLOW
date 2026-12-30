// Deterministic checks on extracted values. No AI is called here.
import { isLow } from './ai.js';
const NEEDED={'identity proof':['name','dateOfBirth'],'pan card':['name'],'10th marksheet':['name','rollNumber','board','passingYear'],
 '12th marksheet':['name','rollNumber','board','passingYear'],'graduation marksheet':['name','passingYear'],'income certificate':['name','annualIncome','issueDate','issuingAuthority'],
 'bank proof':['name','bankName','ifsc'],'caste certificate':['name','certificateNumber'],'domicile certificate':['name','certificateNumber']};
const MARKS=['graduation marksheet','12th marksheet','academic marksheet','10th marksheet'];
const val=(d,k)=>d.extraction?.fields?.[k];
const num=f=>{const n=Number(String(f?.value??'').replace(/[,%₹\s]/g,''));return f&&Number.isFinite(n)?n:null;};
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
const cite=(d,k)=>`${k}: ${val(d,k).value} — ${d.name}, page ${val(d,k).page}`;

export function ruleChecks(docs,others,today=new Date().toISOString().slice(0,10)){
 const out=[]; const add=(name,result,detail,evidence=[])=>out.push({name,result,detail,evidence});
 for(const d of docs){
  const x=d.extraction; if(!x?.fields) continue;
  if(!x.legible||x.documentType==='unknown'||x.typeConfidence<0.7) add(`Readability and type: ${d.name}`,'uncertain',!x.legible?'Parts of the document are unreadable.':'Document type could not be identified reliably.');
  const missing=(NEEDED[x.documentType]||[]).filter(k=>!x.fields[k]);
  if(missing.length) add(`Missing information: ${d.name}`,'uncertain',`Not found: ${missing.join(', ')}.`);
  for(const k of ['dateOfBirth','issueDate','validUntil']){
   const f=x.fields[k]; if(!f) continue;
   const bad=!validDate(f.value)?'is not a valid date':k==='validUntil'&&f.value<today?'has expired':k!=='validUntil'&&f.value>today?'is in the future':'';
   if(bad) add(`Date check: ${d.name}`,isLow(f.confidence)||!validDate(f.value)?'uncertain':'fail',`${k} ${bad}.`,[cite(d,k)]);
  }
  const got=num(x.fields.marksObtained),max=num(x.fields.marksMaximum),pct=num(x.fields.percentage);
  const problems=[];
  if(got!==null&&max>0){ if(got>max)problems.push('Marks obtained exceed the maximum.'); if(pct!==null&&Math.abs(got/max*100-pct)>1)problems.push(`Printed ${pct}% but ${got}/${max} is ${(got/max*100).toFixed(2)}%.`); }
  if(x.subjects?.some(s=>s.obtained>s.maximum))problems.push('A subject score exceeds its maximum.');
  const sum=x.subjects?.reduce((a,s)=>a+s.obtained,0);
  if(got!==null&&sum&&Math.abs(sum-got)>0.5)problems.push(`Subjects add to ${sum}, total says ${got} (some boards count only selected subjects).`);
  if(problems.length) add(`Marks calculation: ${d.name}`,'uncertain',problems.join(' '));
  add(`Alteration indicators: ${d.name}`,x.anomalies?.length?'uncertain':'pass',x.anomalies?.length?'Potential anomaly detected. Verify authenticity manually.':'No obvious anomaly detected. This does not prove authenticity.',(x.anomalies||[]).map(a=>`page ${a.page}: ${a.note}`));
 }
 for(const k of ['motherName','gender']){
  const found=docs.filter(d=>val(d,k));
  if(new Set(found.map(d=>val(d,k).value.toLowerCase().replace(/[^\p{L}\p{M}]/gu,''))).size>1) add(`${k==='gender'?'Gender':"Mother's name"} consistency`,'uncertain','Values differ between documents.',found.map(d=>cite(d,k)));
 }
 const year=t=>num(val(docs.find(d=>d.documentType===t)||{},'passingYear'));
 const ten=year('10th marksheet'),twelve=year('12th marksheet');
 if(ten&&twelve&&twelve-ten<2) add('Academic year consistency','uncertain',`12th passing year ${twelve} is less than two years after 10th (${ten}).`);
 // Same certificate or roll number in a different file.
 const id=d=>{const c=val(d,'certificateNumber')?.value,r=val(d,'rollNumber')?.value,y=val(d,'passingYear')?.value;const k=c||(r&&y&&`${r}/${y}`);return k&&`${d.documentType}:${String(k).toLowerCase().replace(/\W/g,'')}`;};
 const pool=[...docs,...others];
 for(const d of docs){const match=id(d)&&pool.find(o=>o!==d&&o.sha256!==d.sha256&&id(o)===id(d));
  if(match) add('Potential content duplicate','uncertain',`${d.name} has the same certificate or roll number as another uploaded file.`,[d.name,match.name]);}
 return out;
}
// Only criteria an administrator configured are applied.
export function eligibility(criteria,docs,missing){
 const tests=[];
 const test=(label,d,key,ok)=>{const n=d&&num(val(d,key));
  tests.push(n===null||n===undefined?{label,status:'insufficient_information'}:{label,status:isLow(val(d,key).confidence)?'needs_manual_review':ok(n)?'met':'not_met',evidence:cite(d,key)});};
 if(criteria?.minPercentage!=null){const d=MARKS.map(t=>docs.find(d=>d.documentType===t&&val(d,'percentage'))).find(Boolean);test(`Percentage at least ${criteria.minPercentage}`,d,'percentage',n=>n>=criteria.minPercentage);}
 if(criteria?.maxFamilyIncome!=null){test(`Family income at most ${criteria.maxFamilyIncome}`,docs.find(d=>d.documentType==='income certificate'),'annualIncome',n=>n<=criteria.maxFamilyIncome);}
 if(!tests.length) return null;
 if(missing.length) tests.push({label:`Required documents (missing: ${missing.join(', ')})`,status:'insufficient_information'});
 const has=s=>tests.some(t=>t.status===s);
 return {status:has('not_met')?'not_eligible':has('insufficient_information')?'insufficient_information':has('needs_manual_review')?'needs_manual_review':'eligible',tests};
}
export const eligibilityCheck=e=>({name:'Eligibility',result:e.status==='eligible'?'pass':e.status==='not_eligible'?'fail':'uncertain',detail:e.status.replaceAll('_',' '),
 evidence:e.tests.map(t=>`${t.label}: ${t.status.replaceAll('_',' ')}${t.evidence?` [${t.evidence}]`:''}`)});
