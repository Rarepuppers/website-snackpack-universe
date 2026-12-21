"""Finish site printables after generating the body, before recording PDF hashes.

Install pymupdf, qrcode and Pillow. Run python scripts/print_footers.py with
PDF paths or no arguments for all single downloads, then rebuild collections.
The --check option also needs zxing-cpp. QR codes contain public URLs only.
"""
from pathlib import Path
import html
import json
import re
import sys

import pymupdf as pdf
import qrcode

ROOT = Path(__file__).resolve().parents[1]
SITE = 'https://www.snackpackuniverse.com'
# Distinct fixed fragments for a camera open, a PDF annotation tap and
# the parent link. No per-copy identifiers or redirect service.
APP = SITE + '/apps/snackpack-1-abcs-alphabet/#pdf-app'
QR = '#pdf-qr'
TAP = '#pdf-link'
CREDIT = '© 2026 SnackPack Studios'
LICENSE = 'Free to copy for home and classroom use. Not for resale.'
MARK = b'% SnackPack footer v1\n'
SHEETS = {s['month']: s['book'] for name in ('monthly-printables', 'colouring-activities')
          for s in json.loads((ROOT / f'data/{name}.json').read_text())}


def destination(path):
    parts = path.relative_to(ROOT).parts
    stem = re.sub('-(letter|a4|low-ink)$', '', path.stem)
    if parts[0] == 'characters':
        return '/characters/colouring/'
    if parts[0] == 'guides':
        return f'/guides/{parts[1]}/'
    if parts[1] == 'collections':
        return f'/read/collections/{stem}/'
    if parts[1] == 'printables':
        stem = SHEETS[stem]
    elif parts[1] == 'events':
        if not stem.startswith('colouring-'):
            return f'/read/events/{parts[2]}/'
        stem = stem.removeprefix('colouring-')
    return f'/read/{stem}/'


def title_for(path, doc, route):
    if re.fullmatch('/read/[^/]+/', route):
        page = (ROOT / route[1:] / 'index.html').read_text()
        return html.unescape(re.search(r'<meta property="og:title" content="([^"]*)"', page)[1])
    return doc.metadata['title'] or path.stem.split('-')[0].title()


def clear_old_footer(page, guide):
    # Imported books and worksheets use several older footer styles.
    height = page.rect.height
    for block in page.get_text('dict', flags=0)['blocks']:
        for line in block['lines']:
            box = pdf.Rect(line['bbox'])
            text = ''.join(span['text'] for span in line['spans'])
            if height - box.y1 < 76 and (
                    'snackpackuniverse.com' in text or text.startswith(('Free to copy', 'Read more Christmas', 'Read the story'))
                    or re.fullmatch(r'Page \d+ of \d+|\d+ / \d+', text.strip())):
                # Only touch text, even if the artwork extends into the margin.
                page.add_redact_annot(box, fill=False)
    for link in page.get_links():
        if link['from'].y1 >= height - 63:
            page.delete_link(link)
    if guide:
        # The browser draws an underline below the old guide URL.
        page.add_redact_annot((0, height-55, page.rect.width, height-35), fill=(1, 1, 1))
    page.apply_redactions(images=0, graphics=1 if guide else 0)


def make_room(page, space, include_frames=False):
    # Fit only pages with low artwork or text. Keep the drawing editor's
    # coordinate system intact, including the links over the drawing box.
    w, h = page.rect.width, page.rect.height
    marks = [box for kind, box in page.get_bboxlog() if kind in ('fill-image', 'fill-text') or (include_frames and kind == 'stroke-path')]
    bottom = max((box[3] for box in marks), default=0)
    if bottom <= h - space:
        return
    scale = (h - space) / bottom
    assert scale > .89, (page.number, scale)
    x = w * (1 - scale) / 2
    stream = page.read_contents()
    page.clean_contents()
    page.parent.update_stream(page.get_contents()[0],
        f'q {scale} 0 0 {scale} {x} {h*(1-scale)} cm\n'.encode() + stream + b'\nQ\n')
    for link in page.get_links():
        link['from'] *= pdf.Matrix(scale, 0, 0, scale, x, 0)
        page.update_link(link)


def draw_qr(shape, box, url):
    qr = qrcode.QRCode(border=4, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(url, optimize=0)
    qr.make(fit=True)
    rows = qr.get_matrix()
    step = box.width / len(rows)
    shape.draw_rect(box)
    shape.finish(fill=(1, 1, 1), color=None)
    for y, row in enumerate(rows):
        for run in re.finditer('1+', ''.join('1' if cell else '0' for cell in row)):
            shape.draw_rect(pdf.Rect(box.x0 + run.start()*step, box.y0 + y*step,
                                     box.x0 + run.end()*step, box.y0 + (y+1)*step))
    shape.finish(fill=(0, 0, 0), color=None)


def footer(page, title, route, scan, invite):
    w, h = page.rect.width, page.rect.height
    shape = page.new_shape()
    right = w - (98 if scan else 37)
    number = f'Page {page.number + 1} of {len(page.parent)}'
    ink, teal = (.27, .27, .27), (.10, .32, .32)
    title = title.translate(str.maketrans('’“”–—‑', """'""---""")).encode('latin1', 'replace').decode('latin1')
    first = CREDIT + '   ·   ' + title
    size = min(8.5, (right - 110) / pdf.get_text_length(first, fontsize=1))
    assert size >= 7, title
    base = 50 if scan else 41
    shape.insert_text((37, h-base), first, fontsize=size, color=ink)
    shape.insert_text((right-pdf.get_text_length(number, fontsize=8), h-base), number, fontsize=8, color=ink)
    shape.insert_text((37, h-base+11), LICENSE + '   ·   snackpackuniverse.com' + ('/read' if route.startswith('/read/') else ''), fontsize=8, color=ink)
    if scan:
        url = SITE + route
        assert (ROOT / route[1:] / 'index.html').exists(), url
        box = pdf.Rect(w-88, h-75, w-34, h-21)
        draw_qr(shape, box, url + QR)
        label = 'Scan or tap to read and listen' if re.fullmatch('/read/[^/]+/', route) else 'Scan or tap to open online'
        shape.insert_text((37, h-29), label, fontsize=8.5, color=teal)
        page.insert_link(dict(kind=pdf.LINK_URI, uri=url + TAP, **{'from': box}))
        page.insert_link(dict(kind=pdf.LINK_URI, uri=url + TAP, **{'from': pdf.Rect(37,h-38,151,h-24)}))
    if invite:
        prompt = 'Parents, try the ABCs app for offline reading   ·   snackpackuniverse.com/apps/'
        shape.insert_text((157,h-29), prompt, fontsize=8.5, color=teal)
        page.insert_link(dict(kind=pdf.LINK_URI, uri=APP, **{'from': pdf.Rect(157,h-38,469,h-24)}))
    shape.commit()
    ref = page.get_contents()[-1]
    page.parent.update_stream(ref, MARK + page.parent.xref_stream(ref))


def finish(path, sources=None, reframe=False):
    with pdf.open(path) as doc:
        marked = MARK in doc[0].read_contents()
        # Refresh only the last footer on existing standalone downloads.
        # Collections are rebuilt separately from the individual books.
        refresh = marked and not reframe
        if refresh and any(link.get('uri') == APP for link in doc[-1].get_links()):
            return
        route = destination(path)
        title = title_for(path, doc, route)
        for page in doc:
            last = page.number == len(doc)-1
            scan = last
            if refresh:
                if not last:
                    continue
                title = page.get_text().rsplit(CREDIT + '   ·   ', 1)[1].splitlines()[0]
                ref = page.get_contents()[-1]
                assert doc.xref_stream(ref).startswith(MARK)
                doc.update_stream(ref, b'')
                for link in page.get_links():
                    if link['from'].y1 > page.rect.height-45:
                        page.delete_link(link)
            elif marked:
                # A single handout extracted from the four-page activity.
                ref = page.get_contents()[-1]
                assert doc.xref_stream(ref).startswith(MARK)
                doc.update_stream(ref, b'')
                make_room(page, 79)
            elif sources and page.number:
                # The collection owns numbering and the single final app link.
                source = next(s for s in sources if s['start'] <= page.number+1 < s['start']+s['pages'])
                title, route = source['title'], '/read/' + source['slug'] + '/'
                scan = page.number+2 == source['start'] + source['pages']
                ref = page.get_contents()[-1]
                assert doc.xref_stream(ref).startswith(MARK), 'Finish the individual books first'
                doc.update_stream(ref, b'')
                for link in page.get_links():
                    if link['from'].y1 > page.rect.height-45:
                        page.delete_link(link)
            else:
                if route == '/characters/colouring/':
                    title = page.get_text().split(' · ©')[0].strip().splitlines()[-1] or title
                clear_old_footer(page, route.startswith("/guides/"))
                make_room(page, 79 if scan else 55, path.stem.startswith("gifts-"))
            footer(page, title, route, scan, last)
        doc.save(path.with_suffix('.tmp'), garbage=1, deflate=True, no_new_id=True)
    path.with_suffix('.tmp').replace(path)


def paths():
    for folder in ('read', 'guides', 'characters'):
        yield from sorted((ROOT / folder).rglob('*.pdf'))


def check():
    from PIL import Image
    import zxingcpp

    collections = json.loads((ROOT / 'data/read-collections.json').read_text())
    counts = dict(files=0, pages=0, codes=0)
    for path in paths():
        route = destination(path)
        with pdf.open(path) as doc:
            counts['files'] += 1
            scans = {len(doc): route}
            if 'collections' in path.parts:
                record = next(c for c in collections if c['id'] == path.stem)
                scans = {s['start'] + s['pages'] - 1: '/read/' + s['slug'] + '/' for s in record['sources']}
            for page in doc:
                n = page.number + 1
                counts['pages'] += 1
                text = page.get_text()
                links = [link.get('uri') for link in page.get_links()]
                for label in (CREDIT, LICENSE, f'Page {n} of {len(doc)}'):
                    assert text.count(label) == 1, (path, n, label)
                assert links.count(APP) == text.count('Parents, try the ABCs app') == int(n == len(doc)), (path, n)
                if n in scans:
                    url = SITE + scans[n]
                    assert (ROOT / scans[n][1:] / 'index.html').is_file(), url
                    assert links.count(url + TAP) == 2 and url + QR not in links, (path, n, links)
                    w, h = page.rect.width, page.rect.height
                    pix = page.get_pixmap(clip=(w-95,h-82,w-25,h-15), dpi=180, colorspace=pdf.csGRAY)
                    code = zxingcpp.read_barcode(Image.frombytes('L', (pix.width, pix.height), pix.samples))
                    assert code and code.text == url + QR, (path, n, url)
                    counts['codes'] += 1
    print('Verified print footers and decoded QR codes', counts)


if __name__ == '__main__':
    if sys.argv[1:] == ['--check']:
        check()
    else:
        targets = [Path(name).resolve() for name in sys.argv[1:]] or paths()
        for path in targets:
            if 'collections' not in path.parts:
                finish(path)
