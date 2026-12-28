from pathlib import Path
import sys
from pptx import Presentation
from pptx.util import Inches, Pt
from PIL import Image, ImageDraw, ImageFont
out = Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
p = Presentation()
for i, line in enumerate(["Profit fell 28% this year.", "Revenue was AED 850 million.", "HiddenCanary"]):
    s=p.slides.add_slide(p.slide_layouts[6])
    if i==2: s._element.set('show', '0')
    for j, text in enumerate(['Juniper Sample Bank',line]):
        b=s.shapes.add_textbox(Inches(1), Inches(1+2*j), Inches(8), Inches(1))
        b.text_frame.text=text
        b.text_frame.paragraphs[0].runs[0].font.size=Pt(22)
    s.notes_slide.notes_text_frame.text='NotesCanary'
p.save(out/'finance.pptx')
im=Image.new('RGB',(1800,550),'white')
pen=ImageDraw.Draw(im)
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',68)
pen.text((65,75),'Juniper Sample Bank',fill='black',font=font)
pen.text((65,210),'Revenue was AED 850 million.',fill='black',font=font)
im.save(out/'screen.png')
im.save(out/'screen.jpg')
