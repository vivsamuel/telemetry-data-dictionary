# Tracking plan deliverables

Every tracking plan added to either app should have editable Word and Excel files in its own folder under `outputs/`, alongside the plan data change.

Use the same plan JSON that powers the app as the source for both files. The payload column and Word payload blocks must retain the exact source payload text, including its line breaks, quote characters, and incomplete values.

From the repository root, generate both deliverables with:

```sh
python scripts/build-tracking-plan-docx.py <plan-data.json> outputs/<plan-folder> <filename-stem>
node scripts/build-tracking-plan-xlsx.mjs <plan-data.json> outputs/<plan-folder> <filename-stem>
```

The workbook includes the plan details, event registry, payloads, properties, event property mapping, placements, and open questions when those sections are present in the plan JSON. Keep generated QA previews outside `outputs/`; review them before sharing the workbook.
