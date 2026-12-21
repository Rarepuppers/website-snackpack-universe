"""Rebuild the Christmas handouts and previews with Pillow, pypdf, ReportLab and Poppler."""
from pathlib import Path
from print_footers import finish
from io import BytesIO
from subprocess import check_output
from PIL import Image
from pypdf import PdfReader, PdfWriter
from reportlab.lib.pagesizes import A4, letter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen.canvas import Canvas

ROOT = Path(__file__).resolve().parents[1]
EVENT = ROOT / "read/events/christmas"
OUT = EVENT / "activities"
OUT.mkdir(exist_ok=True)
SHEETS = {"workshop": "Santa’s stocking workshop", "cookies": "Cookies with Mrs Claus",
          "sleigh": "A sleigh in the night", "picnic": "A summer Christmas gift"}

def preview(name):
    png = check_output(["pdftoppm", "-singlefile", "-scale-to", "460", "-png", str(OUT/f"{name}.pdf")])
    Image.open(BytesIO(png)).save(OUT/f"{name}.webp", quality=88)

def stationery(c,w,h):
    c.setFont("Helvetica",12)
    c.drawCentredString(w/2,h-76,"Decorate, then ask a grown-up to cut out your card, bookmark and gift tags.")
    rows = [(36, h*.49, w*.62, h*.37, "A Christmas wish"),(48+w*.62,h*.49,w*.38-84,h*.37,"My bookmark")]
    for n in range(4):
        rows.append((36+(n%2)*(w/2-30), 58+(n//2)*h*.205,w/2-42,h*.19,""))
    for x,y,a,b,label in rows:
        c.roundRect(x,y,a,b,10)
        c.setFont("Helvetica-Bold",13)
        if label:
            c.drawCentredString(x+a/2,y+b-32,label)
        else:
            c.drawString(x+16,y+b-40,"To")
            c.drawString(x+16,y+28,"From")
        for i in range(3):
            cx=x+a*(i+1)/4
            c.circle(cx,y+b-11,5)
            c.line(cx,y+b,cx,y+b-6)
        if label:
            for i in range(3):
                u=y+b-70-i*17
                r=18+i*10
                c.line(x+a/2-r,u,x+a/2,u+28)
                c.line(x+a/2,u+28,x+a/2+r,u)
                c.line(x+a/2-r,u,x+a/2+r,u)
            c.rect(x+a/2-6,u-16,12,16)

for size,(w,h) in {"a4":A4,"letter":letter}.items():
    pack=PdfWriter()
    for key,title in [*SHEETS.items(),("gifts","Christmas paper crafts")]:
        path=OUT/f"{key}-{size}.pdf"
        c=Canvas(str(path), pagesize=(w,h),invariant=True,pageCompression=1)
        c.setTitle(title)
        c.setAuthor("SnackPack Studios")
        c.setFont("Helvetica-Bold",20)
        c.drawCentredString(w/2,h-50,title)
        if key=="gifts":
            stationery(c,w,h)
        else:
            art=Image.open(ROOT/f"data/christmas-art/{key}.png").convert("L")
            c.drawImage(ImageReader(art),28,48,width=w-56,height=h-110,preserveAspectRatio=True)
        c.setFont("Helvetica",9)
        c.drawCentredString(w/2,26,"© SnackPack Studios   /   Free for home and classroom use   /   snackpackuniverse.com/read/events/christmas/")
        c.save()
        if key in SHEETS:
            pack.add_page(PdfReader(path).pages[0])
        finish(path)
        if size=="a4":
            preview(path.stem)
    pack.write(OUT/f"friends-{size}.pdf")
    finish(OUT/f"friends-{size}.pdf")
for path in sorted(EVENT.glob("colouring-*.pdf")):
    reader=PdfReader(path)
    assert len(reader.pages)==4
    writer=PdfWriter()
    writer.add_page(reader.pages[0])
    writer.write(OUT/f"{path.stem}.pdf")
    finish(OUT/path.name, reframe=True)
    preview(path.stem)
