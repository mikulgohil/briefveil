"""Check the synthetic end-to-end fixture archive with separate Office and PDF libraries."""
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
from docx import Document
from openpyxl import load_workbook
from pptx import Presentation
from pypdf import PdfReader
from hashlib import sha256
import sys,json
with ZipFile(Path(sys.argv[1])) as pack:
    assert pack.testzip() is None and len(pack.namelist())==8
    receipt=json.loads(pack.read('Review-receipt.json'))
    assert receipt['documents']==7
    for item in receipt['counts']:
        i,fmt=item['position'],item['format']
        raw=pack.read(f'Reviewed-{i:02d}.{fmt}')
        assert sha256(raw).hexdigest()==item['sha256']
        f=BytesIO(raw)
        if fmt in ('docx','pptx','xlsx'):
            with ZipFile(f) as z:
                for member in z.namelist():
                    part=z.read(member)
                    for marker in [b'Canary',b'Juniper',b'Sara Example',b'3.2 billion',b'sara@example.com',b'HiddenClientSheetName',b'TargetMode="External"']:
                        assert marker not in part,member
            f.seek(0)
        if fmt=='docx':
            doc=Document(f)
            assert len(doc.tables)==1 and len(doc.tables[0].rows)==2
            assert '[AMOUNT_' in doc.tables[0].cell(1,1).text
        elif fmt=='xlsx':
            wb=load_workbook(f)
            assert len(wb.worksheets)==2 and all(s.sheet_state=='visible' for s in wb)
            assert all(c.data_type!='f' and not c.comment and not c.hyperlink for s in wb for row in s for c in row)
            assert '[ORG_' in wb.worksheets[0]['A2'].value
        elif fmt=='pptx':
            deck=Presentation(f)
            assert len(deck.slides)==2
            assert all('[ORG_' in s.shapes[0].text for s in deck.slides)
        elif fmt=='pdf':
            pdf=PdfReader(f)
            assert len(pdf.pages)==(2 if i==4 else 1)
            assert all(len(page.images)==1 and not page.extract_text() and not page.get('/Annots') for page in pdf.pages)
        else:
            assert b'[ORG_' in raw and b'850' not in raw
        print('PASS independent reader and receipt',i,fmt)
