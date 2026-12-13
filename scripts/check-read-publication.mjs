// Local: compare the real app exports. CI without the companion checkout:
// validate committed source evidence and all published files, with an explicit
// message that app-source parity was not re-established there.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const rootArg = process.argv.find(a => a.startsWith('--site-root='));
const ROOT = rootArg ? path.resolve(rootArg.slice('--site-root='.length)) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_ROOT = path.resolve(ROOT, '../apps');
const EVIDENCE = path.join(ROOT, 'data/read-publication-evidence.json');
const WRITE = process.argv.includes('--write-evidence');
const REQUIRE_APPS = process.argv.includes('--require-apps');
const selected = process.argv.filter(arg => arg.startsWith('--book=')).map(arg => arg.slice('--book='.length));
if (selected.length && !WRITE) throw new Error('--book requires --write-evidence; verification always checks the full shelf.');
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const norm = s => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/&#39;|&apos;|&lsquo;|&rsquo;/g, "'").replace(/&nbsp;/g, ' ').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[‑–—−]/g, '-').replace(/\s+/g, ' ').trim();
const hasApps = fs.existsSync(path.join(APP_ROOT, 'snackpack-3-spelling-sentences/constants/books.ts'));
if ((WRITE || REQUIRE_APPS) && !hasApps) throw new Error('Companion app sources required; evidence-only verification cannot establish current app parity.');
let candidates = [];
let spellingIds = new Set();
let sourceArtFor = () => ({});
if (hasApps) {
  const req = createRequire(path.join(APP_ROOT, 'snackpack-1-abcs-alphabet/package.json'));
  const ts = req('typescript');
  const editions = JSON.parse(fs.readFileSync(path.join(ROOT,'data/read-edition-differences.json'),'utf8'));
  req.extensions['.ts'] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, f);
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) req.extensions[ext] = (m, f) => m.exports = f;
  globalThis.__DEV__ = false;
  const load = (app, name) => req(path.join(APP_ROOT, app, 'constants', name + '.ts'));
  const abc = 'snackpack-1-abcs-alphabet';
  spellingIds = new Set(load('snackpack-3-spelling-sentences', 'books').ALL_STORY_BOOKS.map(b=>b.id));
  candidates = [
    ...load(abc, 'decodableBooks').DECODABLE_BOOKS,
    ...load(abc, 'curatedFeaturedStories').CURATED_FEATURED_STORIES,
    ...load('snackpack-3-spelling-sentences', 'books').ALL_STORY_BOOKS,
    ...load('snackpack-2-123s-counting', 'storyBooks').INTERACTIVE_STORY_BOOKS,
    ...load('snackpack-4-math-arithmetic', 'curatedMathBooks').CURATED_MATH_BOOKS,
    ...load('snackpack-zoo-world', 'zooData/additionalBooksData').ADDITIONAL_BOOKS,
  ];
  const { ABC_BOOKS, getBookAlphabet } = load(abc, 'alphabet');
  candidates.push(...ABC_BOOKS.map(b => ({ ...b, pages: getBookAlphabet(b.id).map(p => ({ text: p.sentence })) })));
  // Web-only books: data/web-books.json is their source, as an app export is for the rest.
  const webBooks = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/web-books.json'), 'utf8')).books;
  // Prefer the reviewed website manuscript when it also has a newer app edition.
  candidates.unshift(...webBooks);
  // Only the named four-page stories have extended app editions. All shared
  // pages (including answers and artwork) still go through the full checks.
  for (const [id, sizes] of Object.entries(editions.shortEditions)) {
    const entry = candidates.find(b => b.id === id);
    assert.equal(entry.pages.length, sizes.app, id + ': review the extended app edition');
    entry.pages = entry.pages.slice(0, sizes.web);
  }
  // Compare the two published alphabet editions against their respective
  // reviewed lines. Keep current app asset hashes and website image pins.
  const alphabet = candidates.find(b => b.id === 'panda-cake-alphabet');
  for (const [number, pair] of Object.entries(editions.alphabet)) {
    const letter = alphabet.pages[Number(number)-1];
    assert.equal(norm(letter.text), pair.app, 'App letter changed: ' + number);
    letter.text = pair.web;
  }
  for (const b of webBooks) spellingIds.add(b.id);
  const spellArt = load('snackpack-3-spelling-sentences', 'bookPageArtwork').BOOK_PAGE_ARTWORK;
  const countArt = load('snackpack-2-123s-counting', 'storyPageArtwork').getStoryPageArtwork;
  const abcArt = load(abc, 'bookPageArtwork').getBookPageArtwork;
  const miniArt = load(abc, 'miniStoryHeroArtwork').getMiniStoryHeroArtwork;
  const mathArt = load('snackpack-4-math-arithmetic', 'bookPageImages').getBookPageImage;
  sourceArtFor = book => {
    if (book.id.startsWith('web-')) return Object.fromEntries(book.art.map(rel => { const p = path.join(APP_ROOT, '..', rel); assert(fs.existsSync(p), `${book.id}: reviewed art missing: ${rel}`); return [path.relative(APP_ROOT, p).replace(/\\/g, '/'), sha(p)]; }));
    const images = book.pages.map((p, i) => p.illustration || spellArt[book.id]?.[i] || countArt(book.id, i) || abcArt(book.id, i) || miniArt(book.id, i) || mathArt(p.illustrationId || p.id) ||
      (book.id === 'animal-architects' ? path.join(APP_ROOT, 'snackpack-zoo-world/assets/books', book.id, `${book.id}-p${i + 1}.jpg`) : null));
    assert(images.every(p => typeof p === 'string' && fs.existsSync(p)), `${book.id}: current app page art missing/unmapped`);
    if (typeof book.cover === 'string' && fs.existsSync(book.cover)) images.push(book.cover);
    const mathCover = path.join(APP_ROOT,'snackpack-4-math-arithmetic/assets/book-covers',book.id+'.webp');
    if (fs.existsSync(mathCover)) images.push(mathCover);
    return Object.fromEntries(images.map(p => [path.relative(APP_ROOT, p).replace(/\\/g, '/'), sha(p)]));
  };
}
const prior = fs.existsSync(EVIDENCE) ? JSON.parse(fs.readFileSync(EVIDENCE, 'utf8')) : null;
const webOriginalsFile = path.join(ROOT, 'data/web-originals.json');
const webOriginals = fs.existsSync(webOriginalsFile) ? JSON.parse(fs.readFileSync(webOriginalsFile, 'utf8')) : {};
if (!WRITE && !prior) throw new Error('No publication evidence; run locally with --require-apps --write-evidence after review.');
const records = [];
for (const slug of fs.readdirSync(path.join(ROOT, 'read')).sort()) {
  if (selected.length && !selected.includes(slug)) {
    const previous = prior?.books.find(book => book.slug === slug);
    if (previous) records.push(previous);
    continue;
  }
  const file = path.join(ROOT, 'read', slug, 'index.html');
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const cards = [...html.matchAll(/<article class="story-page-card"[^>]*>([\s\S]*?)<\/article>/g)].map(m => m[1]);
  if (!cards.length) continue;
  const text = cards.map(c => {
    const copy = c.split('story-page-copy')[1].split('<div class="math-question">')[0];
    if (Object.hasOwn(webOriginals, slug)) {
      return norm([...copy.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(p => p[1]).join(' '));
    }
    return norm(copy.match(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/)[1]);
  });
  const previous = prior?.books.find(b => b.slug === slug);
  const book = hasApps ? candidates.find(b => b.pages.length === text.length && b.pages.every((p, i) => norm(Object.hasOwn(webOriginals, slug) ? (p.text || p.body).replace(/^> /gm, '').replace(/\*\*([^*]+)\*\*|\*([^*]+)\*/g, (_, bold, italic) => bold ?? italic) : p.text || p.body) === text[i])) : null;
  if (hasApps) assert(book, `${slug}: story differs from every current app export; fix source/import first`);
  if (!WRITE) { assert(previous, `${slug}: no committed app-source evidence`); assert.deepEqual(text, previous.text, `${slug}: text changed since app comparison`); }
  const teaching = hasApps ? book.pages.map(p => ({sequence: p.sequenceNumbers || null, observation: p.observationDescription || null})) : previous.teaching;
  if (teaching) teaching.forEach((model,i) => {
    const card = cards[i];
    if (model.sequence) {
      const sequence = card.match(/<p class="counting-sequence" data-counting-sequence="([^"]+)">([\s\S]*?)<\/p>/);
      assert(sequence, `${slug}: missing sequence model page ${i+1}`);
      assert.equal(sequence[1], model.sequence.join(','), `${slug}: sequence values changed page ${i+1}`);
      assert.equal(norm(sequence[2]), 'Sequence: '+model.sequence.map(n=>n===-1?'?':n).join(', '), `${slug}: displayed sequence differs page ${i+1}`);
    }
    if (model.observation) {
      assert.equal(norm(card.match(/<p class="counting-observation">([\s\S]*?)<\/p>/)?.[1]), norm(model.observation), `${slug}: observation description changed page ${i+1}`);
    }
  });
  if (!WRITE && hasApps) assert.deepEqual(teaching, previous.teaching, `${slug}: teaching source changed since review`);
  const plain = norm(html);
  const expected = [];
  if (book?.quiz) expected.push(...[book.quiz.question, book.quiz.answer, book.quiz.why].filter(Boolean));
  if (book?.quiz2) expected.push(...[book.quiz2.question, book.quiz2.answer, book.quiz2.why].filter(Boolean));
  if (book?.quiz3) expected.push(...[book.quiz3.question, book.quiz3.answer, book.quiz3.why].filter(Boolean));
  book?.pages.forEach((p, i) => {
    const prompt = p.riddle?.prompt || p.prompt;
    if (prompt) expected.push(prompt);
    if (p.riddle) {
      expected.push(...p.riddle.choices, p.riddle.successText);
      assert.equal(norm(cards[i].match(/data-answer="([^"]*)"/)[1]), norm(p.riddle.choices[p.riddle.correctIndex]), `${slug}: wrong maths answer page ${i + 1}`);
    } else if (p.explanation) {
      expected.push(p.explanation);
      assert.equal(norm(cards[i].match(/data-answer="([^"]*)"/)[1]), norm(p.answer), `${slug}: wrong answer page ${i + 1}`);
    }
  });
  for (const item of hasApps ? expected : previous.expected) assert(plain.includes(norm(item)), `${slug}: missing prompt/question/answer: ${item}`);
  const countTogether = previous?.quizzes?.filter(q => 'page' in q && 'choices' in q) ?? [];
  const quizzes = hasApps ? (spellingIds.has(book.id) ? [book.quiz,book.quiz2,book.quiz3].filter(Boolean).map(q=>({question:norm(q.question),answer:norm(q.answer+'.'+(q.why?' '+q.why:''))})) : []) : previous.quizzes;
  const endQuizzes = quizzes?.filter(q => !('page' in q));
  if (endQuizzes?.length) {
    const finish = html.split('class="shell story-finish-card"')[1]?.split('<!-- read-next:generated -->')[0] || '';
    const actual = [...finish.matchAll(/<h[23](?:\s[^>]*)?>([\s\S]*?)<\/h[23]>\s*<details class="story-answer">[\s\S]*?<p>([\s\S]*?)<\/p>/g)].map(m=>({question:norm(m[1]),answer:norm(m[2])}));
    assert.deepEqual(actual,endQuizzes,`${slug}: app quiz text/answer/explanation differs or contains extra text`);
  }
  const art = {};
  for (const card of cards) {
    const img = card.match(/<img[^>]*src="([^\"]*)"[^>]*alt="([^\"]*)"/);
    assert(img && img[2].trim(), `${slug}: page art or alt text missing`);
    const p = path.resolve(path.dirname(file), img[1]);
    assert(p.startsWith(path.join(ROOT, 'read') + path.sep), `${slug}: art outside bookshelf`);
    art[path.relative(ROOT, p).replace(/\\/g, '/')] = sha(p);
  }
  const pdf = `read/${slug}/${slug}.pdf`;
  assert(fs.readFileSync(path.join(ROOT, pdf)).subarray(0, 5).toString() === '%PDF-', `${slug}: missing/invalid PDF`);
  const schema = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(s => s['@type'] === 'Book');
  assert.equal(schema?.numberOfPages, cards.length, `${slug}: schema page count`);
  const source_art = hasApps ? sourceArtFor(book) : previous.source_art;
  if (!WRITE && hasApps) assert.deepEqual(source_art, previous.source_art, `${slug}: owning app artwork changed since review`);
  const record = { ...previous, slug, source_id: book?.id || previous.source_id, source_art, text, teaching, expected: hasApps ? expected : previous.expected, quizzes: hasApps ? [...quizzes, ...countTogether] : quizzes, art, pdf, pdf_sha256: sha(path.join(ROOT, pdf)) };
  if (!WRITE) { assert.deepEqual(art, previous.art, `${slug}: art changed without new reviewed evidence`); assert.equal(record.pdf_sha256, previous.pdf_sha256, `${slug}: PDF changed without text/render verification`); }
  records.push(record);
}
if (!WRITE) assert.deepEqual(records.map(b => b.slug), prior.books.map(b => b.slug), 'Published books differ from evidence');
for (const slug of selected) assert(records.some(book => book.slug === slug), `No published book named ${slug}`);
const shelf = fs.readFileSync(path.join(ROOT, 'read/index.html'), 'utf8');
assert.equal((shelf.match(/class="read-library-card"/g) || []).length, records.length, 'Shelf/book count mismatch');
for (const pin of JSON.parse(fs.readFileSync(path.join(ROOT, 'data/decodable-art-pins.json'), 'utf8'))) {
  assert.equal(sha(path.join(ROOT, pin.web)), pin.web_sha256, `Decodable art pin changed: ${pin.web}`);
  if (hasApps) assert.equal(sha(path.join(APP_ROOT, 'snackpack-1-abcs-alphabet', pin.app)), pin.app_sha256, `App decodable art changed: ${pin.app}`);
}
if (WRITE) fs.writeFileSync(EVIDENCE, JSON.stringify({ ...prior, reviewed: selected.length && prior ? prior.reviewed : new Date().toISOString().slice(0,10), books: records }, null, 2) + '\n');
console.log(`Read publication: ${records.length} books / ${records.reduce((n, b) => n + b.text.length, 0)} pages; art, prompts, answers, PDFs and metadata pass.`);
console.log(hasApps ? 'App sources checked against shared pages and registered edition differences.' : 'CI evidence-only mode: validates committed app comparison; current companion app sources unavailable and NOT rechecked.');
