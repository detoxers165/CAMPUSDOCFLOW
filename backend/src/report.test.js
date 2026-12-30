import test from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { writeReport } from './report.js';
test('builds a PDF with non-Latin input',async()=>{
 const out=new PassThrough(), chunks=[]; out.on('data',c=>chunks.push(c)); const done=new Promise(r=>out.on('end',r));
 writeReport({id:'1',applicantName:'राहुल',email:'a@b.test',institution:'Demo',workflow:'admission',documents:[{name:'a.pdf',extractedFields:{name:{value:'A',page:1,confidence:0.9}}}],
  report:{overall:'uncertain',createdAt:'2026-12-30T00:00:00Z',interpretation:'x',missingDocuments:[],checks:[{name:'n',result:'pass',detail:'₹ d'}]}},out);
 await done; assert.equal(Buffer.concat(chunks).subarray(0,5).toString(),'%PDF-');
});
