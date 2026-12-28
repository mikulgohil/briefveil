from pathlib import Path
from openpyxl import load_workbook
from docx import Document
from pypdf import PdfReader
from zipfile import ZipFile
import sys
root=Path(sys.argv[1])
book=load_workbook(root/'clean-finance.xlsx')
assert len(book.worksheets)==2
cells=[c for w in book.worksheets for row in w for c in row if c.value is not None]
assert not any(c.data_type=='f' or c.comment or c.hyperlink for c in cells)
doc=Document(root/'clean-finance.docx')
pdf=PdfReader(root/'clean-finance.pdf')
text=[' '.join(str(c.value) for c in cells),'\n'.join(p.text for p in doc.paragraphs),'\n'.join(p.extract_text() for p in pdf.pages)]
for name,content in zip(['XLSX','DOCX','PDF'],text):
    assert '_01' in content,(name,content)
    for secret in ('Juniper','3.2 billion','sara@example.com','14.3 million','Canary','1800','Sara Example','28%','HiddenClient'):
        assert secret.lower() not in content.lower(),(name,secret)
    print('PASS',name,'independent reader, masked markers and synthetic canaries')
for ext in ['docx','xlsx']:
    with ZipFile(root/('clean-finance.'+ext)) as z:
        assert z.testzip() is None
        for key in z.namelist():
            assert 'Canary' not in z.read(key).decode()
            assert 'TargetMode="External"' not in z.read(key).decode()
            assert not any(t in key for t in ['media/','docProps/','comments','embeddings/'])
print('PASS new Office packages omit media, document properties, external relationships and comments')
