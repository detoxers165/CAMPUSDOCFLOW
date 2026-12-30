import PDFDocument from 'pdfkit';
// The built-in PDF fonts cover Latin text only; other scripts are shown as "?".
const clean=v=>String(v??'').replace(/₹/g,'Rs ').replace(/[^\x20-\x7E\u00A0-\u00FF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\n]/g,'?');

export function writeReport(app,stream){
 const r=app.report, pdf=new PDFDocument({size:'A4',margin:50}); pdf.pipe(stream);
 const head=t=>pdf.moveDown().font('Helvetica-Bold').fontSize(13).fillColor('#102344').text(clean(t)).moveDown(0.3);
 const line=t=>pdf.font('Helvetica').fontSize(10).fillColor('#172033').text(clean(t));
 pdf.font('Helvetica-Bold').fontSize(18).fillColor('#102344').text('CampusDocFlow Verification Report');
 line(`Generated: ${new Date().toISOString().slice(0,16).replace('T',' ')} UTC`);
 head('Application');
 line(`Applicant: ${app.applicantName}\nEmail: ${app.email}\nInstitution: ${app.institution}\nType: ${app.workflow}\nReference: ${app.referenceNumber||app.id}`);
 head('Automated findings');
 line(`Overall: ${r.overall.toUpperCase()} (checked ${r.createdAt.slice(0,10)})\n${r.interpretation}\nAuthenticity: NOT VERIFIED\nMissing documents: ${r.missingDocuments?.join(', ')||'none'}\nEligibility: ${r.eligibility?r.eligibility.status.replaceAll('_',' '):'no criteria configured'}`);
 head('Documents and extracted information');
 for(const d of app.documents){
  line(`${d.name} — ${d.documentType||'not classified'}${d.duplicate?' (possible duplicate)':''}`);
  for(const [k,f] of Object.entries(d.extractedFields||{})) line(`    ${k}: ${f.value} (page ${f.page}, confidence ${typeof f.confidence==='number'?Math.round(f.confidence*100)+'%':f.confidence})`);
  if(!Object.keys(d.extractedFields||{}).length) line('    No information extracted.');
  for(const x of d.extraction?.allFields||[]) line(`      ${x.label}: ${x.value} (page ${x.page})`);
 }
 head('Checks and evidence');
 for(const c of r.checks){
  line(`[${c.result.toUpperCase()}] ${c.name}: ${c.detail}`);
  for(const e of c.evidence||[]) line(`    • ${e}`);
  pdf.moveDown(0.3);
 }
 head('Human reviewer decision');
 line(app.review?`Decision: ${app.review.decision.replaceAll('_',' ')}\nBy: ${app.review.reviewedBy} on ${app.review.reviewedAt.slice(0,10)}\nComments: ${app.review.comments||'none'}`:'No decision recorded yet.');
 pdf.end();
}
