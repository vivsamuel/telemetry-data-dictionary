from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

OUT = '/Users/vivsamuel/telemetry-data-dictionary/outputs/pilot-tracking-plan/seller-landing-page-pilot-tracking-plan.docx'

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Inches(8.5), Inches(11)
sec.top_margin = sec.bottom_margin = Inches(.72)
sec.left_margin = sec.right_margin = Inches(.72)

styles = doc.styles
styles['Normal'].font.name = 'Aptos'
styles['Normal'].font.size = Pt(9.5)
styles['Normal'].paragraph_format.space_after = Pt(6)
for name, size in [('Title', 20), ('Heading 1', 13), ('Heading 2', 10.5)]:
    s=styles[name]; s.font.name='Aptos'; s.font.size=Pt(size); s.font.color.rgb=RGBColor(0,0,0)
    s.paragraph_format.space_before=Pt(12); s.paragraph_format.space_after=Pt(5)

def shade(cell, fill):
    tcPr=cell._tc.get_or_add_tcPr(); shd=OxmlElement('w:shd'); shd.set(qn('w:fill'),fill); tcPr.append(shd)
def borders(cell):
    tcPr=cell._tc.get_or_add_tcPr(); b=OxmlElement('w:tcBorders')
    for edge in ['top','left','bottom','right']:
        x=OxmlElement('w:'+edge); x.set(qn('w:val'),'single'); x.set(qn('w:sz'),'4'); x.set(qn('w:color'),'D9D9D9'); b.append(x)
    tcPr.append(b)
def table(headers, rows, widths):
    t=doc.add_table(rows=1, cols=len(headers)); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.autofit=False
    for j,h in enumerate(headers):
        c=t.rows[0].cells[j]; c.text=h; c.width=Inches(widths[j]); shade(c,'17365D'); borders(c)
        for r in c.paragraphs[0].runs: r.font.bold=True; r.font.color.rgb=RGBColor(255,255,255); r.font.size=Pt(8)
    t.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:tblHeader'))
    for i,row in enumerate(rows):
        cells=t.add_row().cells
        for j,val in enumerate(row):
            cells[j].text=str(val); cells[j].width=Inches(widths[j]); borders(cells[j]); cells[j].vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
            if i%2: shade(cells[j],'F4F7FB')
            for p in cells[j].paragraphs:
                p.paragraph_format.space_after=Pt(0)
                for r in p.runs: r.font.size=Pt(8)
    doc.add_paragraph().paragraph_format.space_after=Pt(0)
    return t

doc.add_paragraph('Seller Landing Page Pilot Tracking Plan', 'Title')
doc.add_paragraph('Editable review draft for the eBay Live seller landing page. Confirm each bracketed placeholder with the named owner before importing or publishing the record. Existing validation labels from the proposal are retained as source claims; evidence still needs to be attached.')
doc.add_paragraph('Plan details', 'Heading 1')
table(['Field','Current value or placeholder'],[
 ('Product and URL','eBay Live seller landing page | https://www.ebay.com/ebaylive/seller | US'),
 ('Business goal and KPI','[PRODUCT TO CONFIRM: goal, primary KPI, secondary KPIs]'),
 ('Plan ID and version','[ANALYTICS TO ASSIGN] | Draft v0.1'),
 ('Platforms and audience','[ENGINEERING TO CONFIRM: Web, mWeb, Webview] | audience represented by event properties such as version'),
 ('Owners','Product: Ivette Tang | Analytics: Anirudha Patil, Kartikaya Purohit, Vivek Samuel | Engineering: Mike Hobizal, John Brown, Priyanka Gala'),
 ('Approvals','[PRODUCT REVIEW] [ANALYTICS REVIEW] [TRACKING GOVERNANCE REVIEW]'),
 ('Import state','Draft review only; do not publish until required IDs, definitions, and evidence are confirmed.'),
], [1.55,5.5])

doc.add_paragraph('Event registry', 'Heading 1')
doc.add_paragraph('One row represents one distinct trigger or placement. The proposed catalog keys below are editable suggestions, not confirmed CJS names. Keep a separate placement row when one event name is reused with a different sid.')
events=[
 ('E01','seller_landing_page_view','Landing page load','LIVECOMM / NODE_PAGE_IMP','cp [PENDING]; Moduledtl 186180, 186181, 186203–186207','version: logged_out / logged_in_ineligible / logged_in_eligible','Validated in proposal; evidence pending'),
 ('E02','seller_register_now_click','Register Now pin or module','LIVECOMM / ACTN / CLICK','cp [PENDING]; sid varies by placement','sid','Validated in proposal; evidence pending'),
 ('E03','seller_explore_pricing_click','Explore Pricing pin','LIVECOMM / ACTN / CLICK','cp [PENDING]; sid p4431659.m186180.l211158','sid','Validated in proposal; evidence pending'),
 ('E04','seller_module_view','Module enters view','[FAMILY PENDING] / VIEW','cp [PENDING]; mi [PENDING per module]','mi; position [where applicable]','Mixed NA/Validated; confirm each module'),
 ('E05','seller_story_click','Story card click','LIVECOMM / ACTN / CLICK','cp [PENDING]; sid p4431659.m186181.l211159','position; sellerName [DECIDE]; articleId not required per note','Validated in proposal; evidence pending'),
 ('E06','seller_story_page_view','Seller story page load','LIVECOMM / PAGEIMP','cp 4685704; Moduledtl 186199–186202','sellerName [DECIDE]; articleId not required per note','Validated in proposal; evidence pending'),
 ('E07','seller_event_card_click','Individual event card click','LIVECOMM / ACTN / CLICK','cp [PENDING]; sid [PENDING]','eventId; eventCardPosition; sid','Not instrumented'),
 ('E08','seller_faq_expand','FAQ question expand/collapse','LIVECOMM / ACTN / EXPAND-COLLAPSE','cp [PENDING]; sid p4431659.m186180.l211162','faqId [PENDING]','Validated in proposal; evidence pending'),
 ('E09','seller_waitlist_click','Join the waitlist','LIVECOMM / ACTN / CLICK','cp [PENDING]; sid varies by placement','sid; version [CONFIRM]','Validated in proposal; evidence pending'),
 ('E10','seller_get_started_click','Get started','LIVECOMM / ACTN / CLICK','cp [PENDING]; sid varies by placement','sid; version [CONFIRM]','Validated in proposal; evidence pending'),
]
table(['ID','Proposed event key','Trigger','Payload classification','IDs and placement','Properties to specify','Current review state'],events,[.35,1.15,.85,.95,1.35,1.2,1.2])

doc.add_paragraph('Placement and module details', 'Heading 1')
doc.add_paragraph('For each module impression, record the exact module title, module ID, source field (Moduledtl or mi), registered ID confirmation, platform, and screenshot reference. Never extract the module ID from sid as a substitute for Moduledtl or mi.')
table(['Placement','Known value','Complete before import'],[
 ('Seller landing page','Moduledtl 186180, 186181, 186203, 186204, 186205, 186206, 186207','[MAP EACH ID TO MODULE NAME AND SCREENSHOT]'),
 ('Seller story page','cp 4685704; Moduledtl 186199, 186200, 186201, 186202','[CONFIRM MODULE MAPPING]'),
 ('Individual module impressions','mi is blank in several samples','[ENGINEERING: REGISTER AND SUPPLY EACH mi]'),
 ('Register Now placements','sid examples include p4431659.m186180.l211043 and p4431659.m186203.l211043','[CONFIRM PLACEMENT, AUDIENCE VERSION, SCREENSHOT]'),
], [1.4,2.55,3.1])

doc.add_paragraph('Property definitions', 'Heading 1')
table(['Property','Type and allowed values','Required and decision'],[
 ('version','String: logged_out; logged_in_ineligible; logged_in_eligible','Required on landing page view; [CONFIRM ON CLICKS]'),
 ('sid','String: registered placement identifier','Required on clicks; [CONFIRM EXACT CASING sid vs Sid]'),
 ('Moduledtl','Array of registered module IDs','Required for applicable page impressions; confirm mappings'),
 ('mi','Registered module ID','Required for module view; missing in sample rows'),
 ('position','[INTEGER OR STRING TO CONFIRM]','Story/module position; [CONFIRM DEFINITION]'),
 ('eventId','[TYPE TO CONFIRM]','Required for event card click; source value pending'),
 ('eventCardPosition','[TYPE TO CONFIRM]','Required for event card click; source value pending'),
 ('faqId','[TYPE TO CONFIRM]','Required for FAQ interaction; source value pending'),
 ('sellerName','[TYPE TO CONFIRM]','[DECIDE IF NEEDED AND PRIVACY REVIEW]'),
], [1.25,2.8,3.0])

doc.add_paragraph('Validation record', 'Heading 1')
doc.add_paragraph('Copy this block for each event and platform. A status in the proposal does not replace observed evidence.')
table(['Field','Editable entry'],[
 ('Event key and platform','[EVENT KEY] | [WEB / MWEB / WEBVIEW]'),
 ('Implementation state','[NOT INSTRUMENTED / IMPLEMENTED / IN REVIEW]'),
 ('Test environment and date','[ENVIRONMENT] | [DATE WITH YEAR]'),
 ('Validator and engineering POC','[VALIDATOR] | [ENGINEERING POC]'),
 ('Observed payload or trace','[LINK OR ATTACHMENT]'),
 ('Expected versus observed result','[FIELD BY FIELD COMPARISON AND OUTCOME]'),
 ('Validation state','[NOT TESTED / FAILED / VALIDATED]'),
], [2.15,4.9])

doc.add_paragraph('Open decisions and import handoff', 'Heading 1')
table(['Decision','Owner','Resolution'],[
 ('Assign new page, module, and link IDs; confirm each cp and mi','Engineering','[PENDING]'),
 ('Confirm event keys and CJS registrations','Analytics and tracking platform','[PENDING]'),
 ('Confirm goals, KPIs, priority, and audience versions','Product and analytics','[PENDING]'),
 ('Confirm property types, required flags, and sellerName need','Analytics and product','[PENDING]'),
 ('Attach observed payloads and validation evidence','Engineering and validator','[PENDING]'),
 ('Approve final plan and governance review','Product and governance','[PENDING]'),
], [3.35,1.7,2.0])
doc.add_paragraph('Next step: transfer the confirmed rows into the Events, Properties, Event Properties, Placements, Validation, and Open Questions sheets of the review workbook. Run schema and JSON checks, load drafts into staging, and publish only approved records through the backend API.')
doc.add_paragraph('Source: eBay Live Seller Landing Page Tracking Proposal, downloaded PDF supplied by Vivek Samuel, pages 1–14. Proposed keys and all bracketed fields require review.')

doc.save(OUT)
print(OUT)
