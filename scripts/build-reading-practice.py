"""One-page, text-only companions for the two first readers, using verified story lines."""
from pathlib import Path
import json
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from pypdf import PdfReader

root = Path(__file__).resolve().parents[1]
books = json.loads((root / 'data/read-publication-evidence.json').read_text())['books']
tasks = {
    'tap-pip': ('Try the sounds s, a, t, p, i and n before you start.', 'Tap once for each word. Who takes a nap?', 'Draw Pip and Nan. Write their names underneath.'),
    'pip-sits': ('Read a, is and the together. Listen for the final s in sits.', 'What did Pip tip? Find the line that tells you.', 'Draw what happened. Copy your favourite line below.'),
}
for book in books:
    slug = book['slug']
    if slug not in tasks:
        continue
    prep, question, draw = tasks[slug]
    path = root / 'read' / slug / (slug + '-low-ink.pdf')
    c = Canvas(str(path), pagesize=A4, invariant=1)
    title = 'Tap, Pip!' if slug == 'tap-pip' else 'Pip Sits'
    c.setTitle(title + ' - Low-ink reading practice')
    c.setAuthor('SnackPack Studios')
    c.setFont('Helvetica-Bold', 12)
    c.drawString(44, 788, 'SNACKPACK    /    FIRST SOUNDS                                     Read together')
    c.setFont('Times-Bold', 34)
    c.drawString(44, 734, title)
    c.setFont('Helvetica', 15)
    c.drawString(44, 700, prep)
    for i, text in enumerate(book['text']):
        c.setFont('Helvetica', 24)
        c.drawString(58, 638 - 48*i, text)
    c.setFont('Helvetica-Bold', 16)
    c.drawString(44, 348, question)
    c.setFont('Helvetica', 15)
    c.drawString(44, 318, draw)
    c.setLineWidth(.7)
    c.roundRect(44, 144, 505, 150, 8)
    c.line(44, 94, 549, 94)
    url = 'www.snackpackuniverse.com/read/' + slug + '/'
    c.setFont('Helvetica', 11)
    c.drawString(44, 48, 'Read the illustrated book at ' + url)
    c.linkURL('https://' + url, (44, 39, 540, 62))
    c.save()
    printed = PdfReader(path).pages[0].extract_text()
    assert all(line in printed for line in book['text'])
