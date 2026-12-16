import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { FileBlob, SpreadsheetFile, Workbook } from '@oai/artifact-tool';

if (process.argv.length !== 5) {
  throw new Error('Usage: build-tracking-plan-xlsx.mjs <plan-data.json> <output-dir> <filename-stem>');
}

const [, , source, outputDir, stem] = process.argv;
const data = JSON.parse(await fs.readFile(source, 'utf8'));
const planName = data.plan?.['Product and URL']?.split('|')[0]?.trim() ?? path.basename(source, '.json');
const wb = Workbook.create();
const navy = '#17365D';
const gray = '#D9E2F0';

function colName(index) {
  let value = index + 1;
  let result = '';
  while (value) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function addSheet(name, title, note, headers, rows, tableName, widths) {
  if (!rows.length) return;
  const sheet = wb.worksheets.add(name);
  sheet.showGridLines = false;
  const lastCol = colName(headers.length - 1);
  const lastRow = 5 + rows.length;
  sheet.getRange('A2').values = [[title]];
  sheet.getRange('A2').format = {font:{name:'Aptos',size:15,bold:true,color:'#000000'},verticalAlignment:'center'};
  sheet.getRange('A2').format.rowHeight = 25;
  sheet.getRange('A3').values = [[note]];
  sheet.getRange('A3').format = {font:{name:'Aptos',size:9,italic:true,color:'#53657A'},wrapText:true,verticalAlignment:'center'};
  sheet.getRange(`A5:${lastCol}5`).values = [headers];
  sheet.getRange(`A6:${lastCol}${lastRow}`).values = rows.map(row => headers.map((_, i) => row[i] ?? ''));
  sheet.getRange(`A5:${lastCol}${lastRow}`).format = {font:{name:'Aptos',size:9,color:'#172B4D'},wrapText:true,verticalAlignment:'top'};
  sheet.getRange(`A5:${lastCol}5`).format = {fill:navy,font:{name:'Aptos',size:9,bold:true,color:'#FFFFFF'},horizontalAlignment:'center',verticalAlignment:'center',wrapText:true};
  sheet.getRange(`A5:${lastCol}5`).format.rowHeight = 34;
  sheet.getRange(`A6:${lastCol}${lastRow}`).format.borders = {insideHorizontal:{style:'thin',color:gray}};
  sheet.getRange(`A6:${lastCol}${lastRow}`).format.autofitRows();
  widths.forEach((width, i) => {
    const column = colName(i);
    sheet.getRange(`${column}1:${column}${lastRow}`).format.columnWidth = width;
  });
  const table = sheet.tables.add(`A5:${lastCol}${lastRow}`, true, tableName);
  table.style = 'TableStyleMedium2';
  table.showFilterButton = true;
  sheet.freezePanes.freezeRows(5);
}

const entries = (key, fields) => (data[key] ?? []).map(item => fields.map(field => item[field] ?? ''));
const planRows = Object.entries(data.plan ?? {}).map(([key, value]) => [key, key === 'KPIs' && typeof value === 'string' && !value.includes('\n') ? value.replaceAll('; ', '\n') : String(value)]);
addSheet('Plan Details', 'Plan details', `Tracking plan: ${planName}`, ['Field','Value'], planRows, 'PlanDetailsTable', [34,100]);

const eventHeaders = ['ID','Display name','Proposed event key','Trigger','Family / action / kind','Engineering state','Validation claim','Evidence state','Review note'];
addSheet('Events', 'Event registry', 'One row per proposed event.', eventHeaders, entries('events', ['ID','Display name','Event key (proposed)','Trigger','Family / action / kind','Engineering state','Validation claim','Evidence state','Review note']), 'EventsTable', [8,32,43,58,28,20,20,22,72]);

const payloadHeaders = ['ID','Display name','Proposed event key','Trigger','Payload text from source'];
const payloadSheet = (data.events?.length) ? true : false;
addSheet('Payloads', 'Payload text from source', 'Source snippets are preserved as stored, including quote styles, spaces, and line breaks.', payloadHeaders, entries('events', ['ID','Display name','Event key (proposed)','Trigger','JSON payload (source)']), 'PayloadsTable', [8,34,43,58,90]);
if (payloadSheet) {
  const sheet = wb.worksheets.getItem('Payloads');
  sheet.getRange(`E6:E${5 + data.events.length}`).format.font = {name:'Consolas',size:9,color:'#202A35'};
  sheet.getRange(`E6:E${5 + data.events.length}`).format.wrapText = true;
  sheet.getRange(`E6:E${5 + data.events.length}`).format.autofitRows();
}

addSheet('Properties', 'Property definitions', 'Property definitions and review states.', ['Property','Type and allowed values','Required and decision','Review state'], entries('properties', ['Property','Type and allowed values','Required and decision','Review state']), 'PropertiesTable', [30,62,78,22]);
addSheet('Event Properties', 'Event property mapping', 'Property requirements grouped by event.', ['Event ID','Property','Required state','Review note'], entries('eventProperties', ['Event ID','Property','Required state','Review note']), 'EventPropertiesTable', [12,32,40,80]);
addSheet('Placements', 'Placements and modules', 'IDs and notes transcribed into the tracking plan.', ['Placement group','ID source','ID','Module name','Audience or source note','Document entry','Page ID','Module ID','Link ID'], entries('placements', ['Placement group','ID source','ID','Module name','Audience or source note','Document entry','Page ID','Module ID','Link ID']), 'PlacementsTable', [54,18,43,32,72,43,18,18,18]);
addSheet('Open Questions', 'Open questions', 'Questions retained for plan owner review.', ['Decision or gap','Owner','Document state','Next review action'], entries('openQuestions', ['Decision or gap','Owner','Document state','Next review action']), 'OpenQuestionsTable', [58,42,22,76]);

await fs.mkdir(outputDir, {recursive:true});
wb.recalculate();
const previews = path.join(os.tmpdir(), `${stem}-workbook-previews`);
await fs.mkdir(previews, {recursive:true});
const sheetNames = ['Plan Details','Events','Payloads','Properties','Event Properties','Placements','Open Questions'];
for (const sheetName of sheetNames) {
  const present = sheetName === 'Plan Details' || sheetName === 'Events' || sheetName === 'Payloads'
    ? Boolean(data.events?.length || sheetName === 'Plan Details')
    : sheetName === 'Properties' ? Boolean(data.properties?.length)
      : sheetName === 'Event Properties' ? Boolean(data.eventProperties?.length)
        : sheetName === 'Placements' ? Boolean(data.placements?.length)
          : Boolean(data.openQuestions?.length);
  if (!present) continue;
  try {
    const preview = await wb.render({sheetName, autoCrop:'all', scale:1, format:'png'});
    await fs.writeFile(path.join(previews, `${sheetName.replaceAll(' ','-').toLowerCase()}.png`), new Uint8Array(await preview.arrayBuffer()));
  } catch (error) {
    console.warn(`Preview skipped for worksheet ${sheetName}: ${error}`);
  }
}
const xlsx = await SpreadsheetFile.exportXlsx(wb);
const output = path.join(outputDir, `${stem}.xlsx`);
await xlsx.save(output);
const imported = await SpreadsheetFile.importXlsx(await FileBlob.load(output));
console.log((await imported.inspect({kind:'workbook,sheet,table',maxChars:8000,tableMaxRows:3,tableMaxCols:6,tableMaxCellChars:80})).ndjson);
await fs.rm(`${output}.inspect.ndjson`, {force:true});
console.log(`Saved ${output}`);
