"""Create synthetic interoperability cases only. Never pass a real document."""
from pathlib import Path
import sys
from docx import Document
from openpyxl import Workbook
from openpyxl.comments import Comment
from reportlab.pdfgen.canvas import Canvas
from PIL import Image, ImageDraw, ImageFont
from zipfile import ZipFile
out=Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
line='Sara Example confirmed that Juniper Sample Bank reported AED 3.2 billion.'
doc=Document()
doc.add_paragraph(line)
doc.add_paragraph('Profit fell 28% this year. Send a review to sara@example.com.')
doc.sections[0].header.paragraphs[0].text='HeaderHiddenCanary'
t=doc.add_table(rows=2,cols=2)
for r,v in zip(t.rows,[['Metric','Annual'],['Revenue','AED 14.3 million']]):
    for c,s in zip(r.cells,v): c.text=s
doc.save(out/'finance.docx')
w=Workbook()
s=w.active
s.title='HiddenClientSheetName'
s.append(['Client', 'Prior','Current', 'Rate'])
s.append(['Juniper Sample Bank',1200,1800,.50])
s['D2'].number_format='0.0%'
s['B2'].comment=Comment('PrivateNoteCanary','Test')
s.append(['RowHiddenCanary'])
s.row_dimensions[3].hidden=True
s['E2']='ColHiddenCanary'
s.column_dimensions['E'].hidden=True
s['C4']='=B2+C2'
s=w.create_sheet('Other')
s.append(['Contact','Sara Example','sara@example.com'])
s=w.create_sheet('Hidden')
s.append(['HiddenSheetCanary'])
s.sheet_state='hidden'
w.save(out/'finance.xlsx')
c=Canvas(str(out/'finance.pdf'),pagesize=(595,842))
c.drawString(50,720,line)
c.showPage()
c.drawString(50,720,'Profit fell 28% this year. Contact sara@example.com.')
c.save()
im=Image.new('RGB',(1800,550),'white')
pen=ImageDraw.Draw(im)
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',68)
pen.text((65,75),'Cedar Sample Bank',fill='black',font=font)
pen.text((65,210),'Revenue was AED 850 million.',fill='black',font=font)
im.save(out/'scan.pdf','PDF',resolution=150)
(out/'bad.docx').write_bytes(b'not an office document')
for file,body in [('entity.docx','<!DOCTYPE hi><w:document/>'),('macro.docx','<w:document/>')]:
    with ZipFile(out/file,'w') as z:
        z.writestr('word/document.xml',body)
        if file=='macro.docx':z.writestr('word/vbaProject.bin','fictional stub')
print('Built invented test documents')
