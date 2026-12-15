import json
import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


if len(sys.argv) != 4:
    raise SystemExit('Usage: build-tracking-plan-docx.py <plan-data.json> <output-dir> <filename-stem>')

source = Path(sys.argv[1])
out_dir = Path(sys.argv[2])
stem = sys.argv[3]
data = json.loads(source.read_text(encoding='utf-8'))
plan = data['plan']
plan_name = plan.get('Product and URL', source.stem).split('|')[0].strip()
out_dir.mkdir(parents=True, exist_ok=True)
out = out_dir / f'{stem}.docx'

NAVY, PALE, BORDER, BLACK = '17365D', 'F2F6FB', 'D9D9D9', '000000'
doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Inches(8.5), Inches(11)
sec.top_margin = sec.bottom_margin = Inches(.6)
sec.left_margin = sec.right_margin = Inches(.55)
normal = doc.styles['Normal']
normal.font.name, normal.font.size = 'Aptos', Pt(9)
normal.font.color.rgb = RGBColor.from_string(BLACK)
normal.paragraph_format.space_after = Pt(4)
for name, size in [('Title', 20), ('Heading 1', 13), ('Heading 2', 10)]:
    style = doc.styles[name]
    style.font.name, style.font.size = 'Aptos', Pt(size)
    style.font.color.rgb = RGBColor.from_string(BLACK)
    style.font.bold = name != 'Title'
    style.paragraph_format.space_before, style.paragraph_format.space_after = Pt(10), Pt(4)


def cell_style(cell, fill=None):
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = OxmlElement('w:tcBorders')
    for edge in ('top', 'left', 'bottom', 'right'):
        el = OxmlElement(f'w:{edge}')
        el.set(qn('w:val'), 'single')
        el.set(qn('w:sz'), '4')
        el.set(qn('w:color'), BORDER)
        borders.append(el)
    tc_pr.append(borders)
    margins = OxmlElement('w:tcMar')
    for edge, val in [('top', 70), ('start', 85), ('bottom', 70), ('end', 85)]:
        el = OxmlElement(f'w:{edge}')
        el.set(qn('w:w'), str(val))
        el.set(qn('w:type'), 'dxa')
        margins.append(el)
    tc_pr.append(margins)
    if fill:
        shd = OxmlElement('w:shd')
        shd.set(qn('w:fill'), fill)
        tc_pr.append(shd)


def add_table(headers, rows, widths, font_size=8):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    for i, width in enumerate(widths):
        table.columns[i].width = Inches(width)
    for i, value in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.width = Inches(widths[i])
        cell.text = str(value)
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        cell_style(cell, NAVY)
        for run in cell.paragraphs[0].runs:
            run.font.name, run.font.size, run.font.bold = 'Aptos', Pt(7.8), True
            run.font.color.rgb = RGBColor.from_string('FFFFFF')
    header_props = table.rows[0]._tr.get_or_add_trPr()
    repeat = OxmlElement('w:tblHeader')
    repeat.set(qn('w:val'), 'true')
    header_props.append(repeat)
    for ri, row in enumerate(rows):
        cells = table.add_row().cells
        for ci, value in enumerate(row):
            cell = cells[ci]
            cell.width = Inches(widths[ci])
            cell.text = '' if value is None else str(value)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            cell_style(cell, PALE if ri % 2 else None)
            for paragraph in cell.paragraphs:
                paragraph.paragraph_format.space_after = Pt(0)
                paragraph.paragraph_format.line_spacing = 1.05
                for run in paragraph.runs:
                    run.font.name, run.font.size = 'Aptos', Pt(font_size)
        no_split = OxmlElement('w:cantSplit')
        table.rows[-1]._tr.get_or_add_trPr().append(no_split)
    doc.add_paragraph().paragraph_format.space_after = Pt(0)


footer = sec.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
run = footer.add_run(f'{plan_name}  |  ')
run.font.name, run.font.size = 'Aptos', Pt(8)
run.font.color.rgb = RGBColor.from_string('65758B')
page = OxmlElement('w:fldSimple')
page.set(qn('w:instr'), 'PAGE')
footer._p.append(page)

doc.add_paragraph(f'{plan_name} Tracking Plan', 'Title')
subtitle = doc.add_paragraph('Editable tracking plan generated from the app plan data, including source payload text.')
for run in subtitle.runs:
    run.font.color.rgb = RGBColor.from_string('44546A')
    run.font.size = Pt(10)
doc.add_paragraph(f"This plan contains {len(data.get('events', []))} event(s). Payload snippets are retained as supplied in the source data; they are not normalized into valid JSON.")

doc.add_paragraph('Plan details', 'Heading 1')
plan_rows = [(key, value.replace('; ', '\n') if key == 'KPIs' and isinstance(value, str) and '\n' not in value else value) for key, value in plan.items()]
add_table(['Field', 'Value'], plan_rows, [1.75, 5.6], 8.2)

events = data.get('events', [])
if events:
    doc.add_paragraph('Event registry', 'Heading 1')
    event_rows = [[e.get('ID', ''), e.get('Display name', e.get('Event key (proposed)', '')), e.get('Event key (proposed)', ''), e.get('Trigger', ''), e.get('Engineering state', ''), e.get('Validation claim', '')] for e in events]
    add_table(['ID', 'Event name', 'Proposed event key', 'Trigger', 'Engineering', 'Validation'], event_rows, [.38, 1.25, 1.45, 2.6, .78, .84], 7)
    doc.add_paragraph('Payload text from source', 'Heading 1')
    doc.add_paragraph('Each payload is shown as stored in the plan data, preserving the source characters and line breaks.')
    for event in events:
        heading = doc.add_paragraph(style='Heading 2')
        heading.paragraph_format.keep_with_next = True
        heading.add_run(f"{event.get('ID', '')}  {event.get('Display name', event.get('Event key (proposed)', ''))}")
        table = doc.add_table(rows=1, cols=1)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        table.autofit = False
        table.columns[0].width = Inches(7.35)
        cell = table.cell(0, 0)
        cell.width = Inches(7.35)
        cell.text = ''
        cell_style(cell, 'F6F8FA')
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1
        r = p.add_run(event.get('JSON payload (source)', ''))
        r.font.name, r.font.size = 'Consolas', Pt(8)
        r.font.color.rgb = RGBColor.from_string('202A35')
        table.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
        trigger = doc.add_paragraph(event.get('Trigger', ''))
        trigger.paragraph_format.space_after = Pt(5)
        trigger.paragraph_format.keep_together = True


def add_section(title, key, headers, fields, widths, size=7.5):
    rows = data.get(key, [])
    if not rows:
        return
    doc.add_paragraph(title, 'Heading 1')
    add_table(headers, [[row.get(field, '') for field in fields] for row in rows], widths, size)


add_section('Property definitions', 'properties', ['Property', 'Type and allowed values', 'Requirement and decision', 'Review state'], ['Property', 'Type and allowed values', 'Required and decision', 'Review state'], [1.2, 2.15, 3.25, .75])
add_section('Event property mapping', 'eventProperties', ['Event ID', 'Property', 'Required state', 'Review note'], ['Event ID', 'Property', 'Required state', 'Review note'], [.65, 1.15, 1.6, 3.95])
add_section('Placements and modules', 'placements', ['Placement', 'ID source', 'ID', 'Module name', 'Source note'], ['Placement group', 'ID source', 'ID', 'Module name', 'Audience or source note'], [1.95, .75, 1.7, 1.25, 1.7], 7.2)
add_section('Open questions', 'openQuestions', ['Decision or gap', 'Owner', 'State', 'Next review action'], ['Decision or gap', 'Owner', 'Document state', 'Next review action'], [2.2, 1.45, 1.0, 2.7], 7.4)

doc.save(out)
print(out)
