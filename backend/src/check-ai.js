// Usage, from the backend folder: npm run check-ai -- "C:\path\to\document.pdf"
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import { aiEnabled, extract } from './ai.js';
dotenv.config();
console.log(`AI_PROVIDER=${process.env.AI_PROVIDER} | key length ${process.env.GEMINI_API_KEY?.length || 0} | model ${process.env.GEMINI_MODEL || 'default'}`);
const file=process.argv[2];
if(!aiEnabled()) console.log('AI is OFF. In backend/.env set AI_PROVIDER=gemini and GEMINI_API_KEY.');
else if(!file) console.log('Add the path of a PDF, JPG or PNG to test.');
else{
 const type=/\.pdf$/i.test(file)?'application/pdf':/\.png$/i.test(file)?'image/png':'image/jpeg';
 try{const r=await extract(await fs.readFile(file),type);console.log('SUCCESS:',r.documentType,Object.fromEntries(Object.entries(r.fields).map(([k,f])=>[k,f.value])));console.log(r.summary);console.table(r.allFields);}
 catch(e){console.log('FAILED:',e.reason||e.message);process.exitCode=1;}
}
