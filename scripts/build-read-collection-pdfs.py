"""Combine approved PDF bodies with continuous page numbering, with a printable contents page and bookmarks."""
from pathlib import Path
import json,re,html,io,hashlib,subprocess,sys
from pypdf import PdfReader,PdfWriter
ROOT=Path(__file__).resolve().parent.parent
collections=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {READ_COLLECTIONS} from './scripts/lib/read-collections.mjs'; console.log(JSON.stringify(READ_COLLECTIONS));"],cwd=ROOT,text=True,encoding='utf-8'))
print_text=lambda text:text.translate(str.maketrans({'–':'-','—':'-','‑':'-'}))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def check_member(source, combined):
 # Only the final, marked footer stream changes for collection numbering.
 def body(page):
  streams=[obj.get_object().get_data() for obj in page['/Contents']]
  assert streams[-1].startswith(b'% SnackPack footer v1')
  return b''.join(streams[:-1])
 assert body(source)==body(combined)
 assert source.extract_text().rsplit('© 2026 SnackPack Studios',1)[0]==combined.extract_text().rsplit('© 2026 SnackPack Studios',1)[0]

def check_size(pdf):
 if pdf.stat().st_size > 25 * 1024 * 1024:
  raise ValueError(f'{pdf.name} exceeds the Cloudflare Pages 25 MiB file limit. Optimise the source JPEGs before publication.')

if '--check' in sys.argv:
 metadata=json.loads((ROOT/'data/read-collections.json').read_text(encoding='utf-8'))
 assert len(metadata)==len(collections)
 for collection,record in zip(collections,metadata):
  assert record['id']==collection['id']
  assert collection['books']==[s['slug'] for s in record['sources']]
  p=ROOT/'read/collections'/record['id']/(record['id']+'.pdf');check_size(p);assert sha(p)==record['sha256'];reader=PdfReader(p);assert len(reader.pages)==record['pages'];assert p.stat().st_size==record['bytes']
  header=reader.pages[0].extract_text() or ''
  assert print_text(collection['title']) in header,(record['id'],'contents title encoding')
  assert re.sub(r'\s+',' ',print_text(collection['description'])).strip() in re.sub(r'\s+',' ',header),(record['id'],'contents description encoding')
  for source in record['sources']:
   original=ROOT/'read'/source['slug']/(source['slug']+'.pdf');assert sha(original)==source['sha256'],source['slug']+' PDF changed; rebuild collection'
   for i,page in enumerate(PdfReader(original).pages):check_member(page,reader.pages[source['start']-1+i])
 print(f'Collection PDFs current: {len(metadata)} collections / {sum(c["pages"] for c in metadata)} printed pages; all source PDF hashes/text match.');sys.exit(0)
from print_footers import finish
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
metadata=[]
for collection in collections:
 sources=[];next_page=2
 for slug in collection['books']:
  p=ROOT/'read'/slug/(slug+'.pdf');reader=PdfReader(p);doc=(ROOT/'read'/slug/'index.html').read_text(encoding='utf-8');title=html.unescape(re.search(r'<meta property="og:title" content="([^"]*)"',doc)[1]);sources.append(dict(slug=slug,title=title,file=p,pages=len(reader.pages),start=next_page,sha256=sha(p)));next_page+=len(reader.pages)
 buf=io.BytesIO();c=canvas.Canvas(buf,pagesize=A4,invariant=1);c.setTitle(collection['title']);left=40;y=785;c.setFont('Helvetica-Bold',21);c.drawString(left,y,collection['title']);y-=40;c.setFont('Helvetica',12)
 for line in simpleSplit(print_text(collection['description']),'Helvetica',12,510):c.drawString(left,y,line);y-=18
 y-=25;c.setFont('Helvetica-Bold',13);c.drawString(left,y,'Contents');y-=26
 for source in sources:
  c.setFont('Helvetica-Bold',12)
  for line in simpleSplit(source['title'],'Helvetica-Bold',12,440):c.drawString(left,y,line);y-=17
  c.setFont('Helvetica',11);c.drawString(left+12,y,f"Starts on page {source['start']} - {source['pages']} printed pages");y-=28
 c.setFont('Helvetica',10)
 for line in ['Read together where needed. Choose the pages you want to print.','Print on A4. For US Letter, choose Fit to printable area.','Individual books and more: snackpackuniverse.com/read/']:
  c.drawString(left,y,line);y-=17
 c.drawString(left,y-5,'Read online at snackpackuniverse.com/read/collections/'+collection['id']+'/')
 c.linkURL('https://www.snackpackuniverse.com/read/collections/'+collection['id']+'/',(left,y-10,520,y+9))
 c.showPage();c.save();buf.seek(0);writer=PdfWriter();writer.append(PdfReader(buf))
 for source in sources:writer.append(str(source['file']),outline_item=source['title'])
 writer.add_metadata({'/Title':collection['title'],'/Author':'SnackPack Studios','/Subject':'Complete free story books and questions for home printing'})
 dest=ROOT/'read/collections'/collection['id']/(collection['id']+'.pdf');dest.parent.mkdir(parents=True,exist_ok=True)
 with dest.open('wb') as f:writer.write(f)
 finish(dest,sources)
 check_size(dest)
 combined=PdfReader(dest);assert len(combined.pages)==next_page-1
 for source in sources:
  original=PdfReader(source['file'])
  for i,page in enumerate(original.pages):check_member(page,combined.pages[source['start']-1+i])
 metadata.append(dict(id=collection['id'],pages=len(combined.pages),bytes=dest.stat().st_size,sha256=sha(dest),sources=[{k:v for k,v in s.items() if k!='file'} for s in sources]))
 print(collection['id'],len(combined.pages),'pages',round(dest.stat().st_size/1048576,2),'MB')
(ROOT/'data/read-collections.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
