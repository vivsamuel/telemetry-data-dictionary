import json
from docx import Document

source='/Users/vivsamuel/telemetry-data-dictionary/outputs/pilot-tracking-plan/seller-landing-page-pilot-tracking-plan_pilot.docx'
target='/Users/vivsamuel/telemetry-data-dictionary/outputs/pilot-tracking-plan/review_source.json'
doc=Document(source)
tables=[]
for table in doc.tables:
    tables.append([[cell.text.strip().replace('\n','; ') for cell in row.cells] for row in table.rows])
with open(target,'w') as f: json.dump({'source':source,'tables':tables},f,indent=2)
print(target)
