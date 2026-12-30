import test from 'node:test';
import assert from 'node:assert/strict';
import { extract, similarNames, compareFields } from './ai.js';
import { ruleChecks, eligibility } from './rules.js';
const f=value=>({value,page:1,quote:'q',confidence:0.95});
const doc=(type,fields,extra={})=>({name:type,sha256:type,documentType:type,extraction:{documentType:type,typeConfidence:0.9,legible:true,anomalies:[],subjects:[],fields,...extra}});
test('name variants and conflicts',()=>{
 assert.ok(similarNames('R. Sharma','Rahul Sharma')); assert.ok(similarNames('Rahul Sharmaa','Rahul Sharma')); assert.ok(!similarNames('Priya Verma','Rahul Sharma'));
 assert.equal(compareFields('A B',[doc('x',{dateOfBirth:f('2005-01-01')}),doc('y',{dateOfBirth:f('2006-01-01')})],['dateOfBirth'])[0].result,'fail');
});
test('expiry, marks, anomaly and content duplicate',()=>{
 const d=doc('income certificate',{validUntil:f('2020-01-01'),certificateNumber:f('AB-1')},{anomalies:[{note:'font',page:1}]});
 const m=doc('12th marksheet',{marksObtained:f('400'),marksMaximum:f('500'),percentage:f('90')});
 const checks=ruleChecks([d,m],[{...d,name:'other',sha256:'z'}],'2026-12-30');
 const got=n=>checks.find(c=>c.name.startsWith(n))?.result;
 assert.equal(got('Date check'),'fail'); assert.equal(got('Marks'),'uncertain'); assert.equal(got('Alteration'),'uncertain'); assert.equal(got('Potential content'),'uncertain');
});
test('eligibility uses only configured criteria',()=>{
 const docs=[doc('12th marksheet',{percentage:f('72')}),doc('income certificate',{annualIncome:f('300,000')})];
 assert.equal(eligibility(undefined,docs,[]),null);
 assert.equal(eligibility({minPercentage:60,maxFamilyIncome:500000},docs,[]).status,'eligible');
 assert.equal(eligibility({minPercentage:80},docs,[]).status,'not_eligible');
 assert.equal(eligibility({maxFamilyIncome:1},[],[]).status,'insufficient_information');
});
test('Gemini answers are validated and errors are explained',async t=>{
 process.env.GEMINI_API_KEY='test'; const real=globalThis.fetch; t.after(()=>{globalThis.fetch=real;});
 const reply=text=>async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text}]}}]}));
 globalThis.fetch=reply(JSON.stringify({documentType:'pan card',typeConfidence:0.9,legible:true,fields:[{key:'name',...f('A')}],subjects:[],anomalies:[]}));
 assert.equal((await extract(Buffer.from('x'),'image/png')).fields.name.value,'A');
 globalThis.fetch=async()=>new Response('no',{status:404});
 await assert.rejects(extract(Buffer.from('x'),'image/png'),/model is not available/);
 globalThis.fetch=reply('not json');
 await assert.rejects(extract(Buffer.from('x'),'image/png'),/unusable/);
});
test('a badly formed item does not discard the document',async t=>{
 process.env.GEMINI_API_KEY='test'; const real=globalThis.fetch; t.after(()=>{globalThis.fetch=real;});
 const answer={documentType:'identity proof',typeConfidence:95,legible:true,allFields:[{label:'Aadhaar',value:'1234 5678 9012',page:0},{label:'Address',value:'x'.repeat(500),page:1},null],fields:[{key:'unknownKey',value:'z'},{key:'name',value:'A',confidence:90}]};
 globalThis.fetch=async()=>new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify(answer)}]}}]}));
 const r=await extract(Buffer.from('x'),'image/png');
 assert.equal(r.allFields[0].value,'XXXX XXXX 9012'); assert.equal(r.allFields.length,2); assert.equal(r.fields.name.confidence,0.9); assert.equal(r.typeConfidence,0.95);
});
