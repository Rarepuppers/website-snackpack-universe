"""Build the monthly drawing and colouring PDFs and their web previews."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageChops
from reportlab import rl_config
from reportlab.lib.pagesizes import A4, LETTER
from reportlab.lib.utils import ImageReader, simpleSplit
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1]
DESTINATION = ROOT / "read" / "printables"
SITE = "https://www.snackpackuniverse.com"
FOOTER_TARGET = f"{SITE}/read/events/#monthly-printables"
MARGIN = 38


def drawing_art(shared, name):
    with Image.open(shared / "art-source" / "characters" / "colouring" / f"{name}.png") as source:
        grey = source.convert("L")
    difference = ImageChops.invert(grey)
    bounds = difference.point(lambda level: 255 if level > 42 else 0).getbbox()
    art = grey.crop(bounds)
    art.thumbnail((1000, 1000), Image.Resampling.LANCZOS)
    return art


def fit(pdf, art, x, y, width, height):
    pdf.drawImage(ImageReader(art), x, y, width, height, preserveAspectRatio=True, mask="auto")


def build_sheet(sheet, art, logo, size, format_name):
    width, height = size
    right = width - MARGIN
    pdf = canvas.Canvas(str(DESTINATION / f"{sheet['month']}-{format_name}.pdf"),
                        pagesize=size, pageCompression=1, invariant=1)
    pdf.setTitle(f"{sheet['title']} - {sheet['label']}")
    pdf.setAuthor("SnackPack Studios")
    pdf.setSubject("Free drawing and colouring sheet")

    def block(value, x, y, available, font="Helvetica", font_size=13, leading=18):
        pdf.setFont(font, font_size)
        for line in simpleSplit(value, font, font_size, available):
            pdf.drawString(x, y, line)
            y -= leading
        return y

    pdf.setFillColorRGB(0.10, 0.10, 0.10)
    pdf.setStrokeColorRGB(0.18, 0.18, 0.18)
    block(sheet["label"], MARGIN, height - 53, 240, "Helvetica-Bold", 12)
    block(sheet["title"], MARGIN, height - 90, right - MARGIN - 85, "Times-Bold", 35)
    fit(pdf, logo, right - 76, height - 103, 76, 67)
    pdf.setLineWidth(0.75)
    pdf.line(MARGIN, height - 114, right, height - 114)

    art_top = height - 129
    art_bottom = art_top - 212
    fit(pdf, art, MARGIN + 14, art_bottom, 224, 212)
    text_x = MARGIN + 272
    block("1. Colour", text_x, art_top - 60, right - text_x, "Helvetica-Bold", 17)
    block(sheet["colour"], text_x, art_top - 84, right - text_x)

    draw_y = art_bottom - 28
    block("2. Draw", MARGIN, draw_y, right - MARGIN, "Helvetica-Bold", 17)
    bottom_line = block(sheet["draw"], MARGIN, draw_y - 24, right - MARGIN)
    pdf.roundRect(MARGIN, 76, right - MARGIN, bottom_line - 84, 9, stroke=1, fill=0)

    pdf.line(MARGIN, 60, right, 60)
    pdf.setFont("Helvetica", 10)
    domain = "snackpackuniverse.com"
    pdf.drawString(MARGIN, 42, domain)
    pdf.linkURL(FOOTER_TARGET, (MARGIN, 38, MARGIN + pdf.stringWidth(domain, "Helvetica", 10), 55))
    book_link = "Read the story"
    pdf.drawRightString(right, 42, book_link)
    pdf.linkURL(f"{SITE}/read/{sheet['book']}/",
                (right - pdf.stringWidth(book_link, "Helvetica", 10), 38, right, 55))
    pdf.showPage()
    pdf.save()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--shared-assets", type=Path, default=ROOT.parent / "shared-assets")
    args = parser.parse_args()
    rl_config.useA85 = 0  # Keep image streams binary and avoid ASCII85 overhead.
    sheets = json.loads((ROOT / "data" / "monthly-printables.json").read_text(encoding="utf-8"))
    with Image.open(args.shared_assets / "brandingui" / "SnackPackStudios-logo.png") as source:
        logo = source.convert("RGBA")
    logo = logo.crop(logo.getbbox())
    logo.thumbnail((360, 360), Image.Resampling.LANCZOS)
    DESTINATION.mkdir(parents=True, exist_ok=True)
    for sheet in sheets:
        art = drawing_art(args.shared_assets, sheet["art"])
        for name, size in (("a4", A4), ("letter", LETTER)):
            build_sheet(sheet, art, logo, size, name)
        preview = art.copy()
        preview.thumbnail((360, 360), Image.Resampling.LANCZOS)
        preview.save(DESTINATION / f"{sheet['month']}.webp", lossless=True)


if __name__ == "__main__":
    main()
