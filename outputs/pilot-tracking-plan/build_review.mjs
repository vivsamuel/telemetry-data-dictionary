import fs from 'node:fs/promises';
import { Workbook, SpreadsheetFile } from '@oai/artifact-tool';

const dir='/Users/vivsamuel/telemetry-data-dictionary/outputs/pilot-tracking-plan';
const src=JSON.parse(await fs.readFile(`${dir}/review_source.json`,'utf8'));
const wb=Workbook.create();
const navy='#17365D', pale='#EAF1F8', amber='#FFF1C2', ink='#10213B';

function sheet(name, headers, rows, widths) {
  const s=wb.worksheets.add(name); s.showGridLines=false;
  const n=headers.length, data=[headers,...rows];
  s.getRangeByIndexes(0,0,data.length,n).values=data;
  const all=s.getRangeByIndexes(0,0,data.length,n);
  all.format.font={name:'Arial',size:10,color:ink};
  all.format.verticalAlignment='center';
  s.getRangeByIndexes(0,0,1,n).format={fill:navy,font:{name:'Arial',size:10,bold:true,color:'#FFFFFF'},rowHeight:32,wrapText:true,verticalAlignment:'center'};
  for(let i=0;i<n;i++) s.getRangeByIndexes(0,i,data.length,1).format.columnWidth=widths[i];
  for(let i=1;i<data.length;i++){
    const r=s.getRangeByIndexes(i,0,1,n);
    r.format.rowHeight= Math.min(76, Math.max(28, 20+Math.ceil(Math.max(...rows[i-1].map(v=>String(v??'').length/34)))*12));
    r.format.wrapText=true;
    if(i%2===0) r.format.fill='#F7F9FC';
  }
  s.freezePanes.freezeRows(1);
  s.tabColor=name==='Plan'?'#17365D':name==='Open Questions'?'#B45309':'#6A8BAE';
  return s;
}

const planEntries=src.tables[0].slice(1);
const plan=sheet('Plan',['Field','Reviewed document entry','Review note'],planEntries.map(([k,v])=>[k,v,
  k==='Plan ID and version'?'Version is draft unless a signed approval is recorded.':
  k==='KPIs'?'Definitions, denominators and event mappings to confirm before reporting.':
  k==='Telemetry Review'?'Named reviewer; approval date and evidence still to record.':'']),[26,88,58]);
plan.getRange('A10:C10').values=[['Source document',src.source,'User completed pilot tracking plan']];

const eventRows=src.tables[1].slice(1).map(row=>{
  const [id,key,trigger,classification,ids,props,state,engineering]=row;
  const cp=(ids.match(/cp\s+(\d+)/i)||[])[1]||'';
  const sid=(ids.match(/sid\s+(p\d+\.m\d+\.l\d+)/i)||[])[1]||'';
  const module=(ids.match(/Moduledtl\s+([^;]+)/i)||[])[1]||'';
  const normalized=engineering.trim()||'Not recorded';
  return [id,key,trigger,classification,cp,sid,module,props,state,normalized,'Evidence pending',
    key==='seller_event_card_click'?'Changed from not instrumented in source proposal; verify observed trace.':
    key==='seller_story_click'||key==='seller_story_page_view'?'sellerName decision remains in event row despite plan-level decision marked Done.':
    key==='seller_faq_expand'?'faqId pending.':
    key==='seller_waitlist_click'||key==='seller_get_started_click'?'Confirm version property on clicks.':''];
});
const events=sheet('Events',['ID','Event key (proposed)','Trigger','Family / action / kind','cp','sid in document','Moduledtl in document','Properties in document','Validation claim','Engineering state','Evidence state','Review note'],eventRows,[8,30,37,25,13,34,31,39,19,20,20,55]);
events.getRange('K2:K10').format.fill=amber;
events.getRange('B2:B10').format.fill='#E9F4FF';

const propertyRows=src.tables[3].slice(1).map(([name,type,required])=>[name,type,required,
  name.toLowerCase()==='sellername'?'Needs explicit regex pattern and privacy decision.':
  /PENDING|CONFIRM|DECIDE/i.test(type+' '+required)?'Review required':'Document supplied']);
const properties=sheet('Properties',['Property','Type and allowed values','Required and decision','Review state'],propertyRows,[25,52,62,42]);

const eventProps=[
  ['E01','version','Required','Audience version is an event property; confirm exact payload key.'],
  ['E01','Moduledtl','Required','Registered module IDs listed on Plan and Placements.'],
  ['E02','sid','Required','One row per placement should be verified.'],
  ['E03','sid','Required','Document has exact sid.'],
  ['E04','sid','Required','Document has exact sid.'],
  ['E04','position','To confirm','Document says position; definition still needed.'],
  ['E04','sellername','To decide','Document retains this event-level decision.'],
  ['E05','Moduledtl','Required','Story page module IDs listed.'],
  ['E05','sellername','To decide','Document retains this event-level decision.'],
  ['E06','eventId','Required','Observed value pending.'],
  ['E06','eventCardPosition','Required','Observed value pending.'],
  ['E06','sid','Required','Document has exact sid.'],
  ['E07','faqId','To confirm','Document marks value pending.'],
  ['E07','sid','Required','Document has exact sid.'],
  ['E08','sid','Required','Placement rows below.'],
  ['E08','version','To confirm','Audience version may need event property.'],
  ['E09','sid','Required','Placement rows below.'],
  ['E09','version','To confirm','Audience version may need event property.'],
];
sheet('Event Properties',['Event ID','Property','Required state','Review note'],eventProps,[12,27,20,75]);

const placements=[];
for(const [group,known,mapping] of src.tables[2].slice(1)){
  if(group.includes('page')){
    for(const item of mapping.split(';').map(x=>x.trim()).filter(Boolean)){
      const m=item.match(/(\d+):\s*(.+)/);
      if(m) placements.push([group,'Moduledtl',m[1],m[2].trim(),'Registered in Braavos per user document',known]);
    }
  }else{
    const audience=(mapping.match(/Version:\s*([^;]+)/i)||[])[1]?.trim()||'';
    for(const item of mapping.split(';').map(x=>x.trim()).filter(Boolean)){
      const m=item.match(/(p\d+\.m\d+\.l\d+):\s*(.+)/);
      if(m) placements.push([group,'sid',m[1],m[2].trim(),audience,known]);
    }
  }
}
sheet('Placements',['Placement group','ID source','ID','Module name','Audience or source note','Document entry'],placements,[31,19,33,33,39,70]);

const validation=src.tables[4].slice(1);
sheet('Validation',['Field','Document entry','Review gap'],validation.map(([k,v])=>[k,v,
  k==='Observed payload or trace'?'Observed trace unavailable; retain as evidence gap.':
  k==='Expected versus observed result'?'Field comparison is incomplete.':
  k==='Event key and platform'?'No event key given; this validation block cannot verify every event.':
  k==='Validator and engineering POC'?'Document names a person but does not separate validator from POC.':'']),[35,65,75]);

const questions=src.tables[5].slice(1).map(([q,owner,res])=>[q,owner,res,
  res.toLowerCase()==='done'?'Record approval or registration evidence.':
  res.toLowerCase().includes('not available')?'Blocking evidence for validated publication.':'Open']);
questions.push(
 ['Confirm each proposed event key and CJS registration','Analytics and tracking platform','To be confirmed','Do not treat proposed keys as approved.'],
 ['Attach an observed payload to each validated event and platform','Engineering and validator','Not available','Validation claim exists but cannot be audited yet.'],
 ['Resolve sellername type, regex, need, and privacy classification','Analytics and product','Event rows still say DECIDE','Plan decision says Done; reconcile the two entries.'],
 ['Confirm faqId and audience version on click events','Analytics and engineering','Pending in event rows','Resolve at event level.'],
 ['Confirm engineering state for events with blank status','Engineering','Not recorded','E02, E05 and E07 have no engineering state in event registry.']
);
const q=sheet('Open Questions',['Decision or gap','Owner','Document state','Next review action'],questions,[60,40,33,73]);
q.getRange('C2:C14').format.fill=amber;

wb.recalculate();
for(const name of ['Plan','Events','Properties','Event Properties','Placements','Validation','Open Questions']){
  const s=wb.worksheets.getItem(name);
  const maxRows=Math.min(s.getUsedRange().values.length,12);
  const preview=await wb.render({sheetName:name,range:`A1:${name==='Events'?'F':name==='Placements'?'F':'D'}${maxRows}`,scale:1.3,format:'png'});
  await fs.writeFile(`${dir}/preview-review-${name.toLowerCase().replace(/ /g,'-')}.png`,new Uint8Array(await preview.arrayBuffer()));
}
const chk=await wb.inspect({kind:'table',range:'Events!A1:L10',include:'values,formulas',tableMaxRows:10,tableMaxCols:12,maxChars:3500});
console.log(chk.ndjson);
const errors=await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:100},summary:'review workbook formula error scan'});
console.log(errors.ndjson);
const output=await SpreadsheetFile.exportXlsx(wb);
await output.save(`${dir}/seller-landing-page-review-import.xlsx`);
console.log(`${dir}/seller-landing-page-review-import.xlsx`);
