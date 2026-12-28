const readings = [
  {
    id: "first-footprints",
    title: "The First Footprints",
    ends: [3, 8, 12, 14, 16],
    pictures: [
      "Cluck and Coop look out at little tracks leading to the snowman.",
      "The twins hop along the winding trail.",
      "A tiny bird sneezes a crumb over the brim of the snowman’s hat.",
      "The twins and the sparrow spring into the air together.",
      "Looping tracks cover the snow between the cottage and the snowman."
    ],
    cue: "Read together · Tap twice whenever the twins hop.",
    lines: [
      "Cluck had been awake for seven whole minutes of New Year’s morning when he spotted a terrible mistake.",
      "“Somebody’s walked in our snow!”",
      "Two lines of little prints ran from the front step to the snowman. Cluck had been saving that particular bit of snow for the first walk of the year.",
      "Coop put on her scarf. “Let’s follow them.”",
      "Hop, hop. The prints went straight ahead.",
      "Hop, hop. They turned in a very small circle.",
      "Hop, hop. They stopped at the snowman’s tummy.",
      "“Where did they go?” whispered Cluck.",
      "A sneeze came from the snowman’s hat.",
      "Coop stood on tiptoe. A little brown bird peeped over the brim. In her beak was the last crumb of the snowman’s biscuit button.",
      "“Oh,” said Cluck. “You had the first walk.”",
      "The bird tipped her head.",
      "“Have you had the first dance?” asked Coop.",
      "She hopped sideways. Cluck hopped backwards. The bird hopped down and did a very small circle.",
      "By breakfast there wasn’t a single smooth bit of snow between the step and the snowman.",
      "There was, however, a very good map of a dance."
    ]
  },
  {
    id: "too-big-for-a-jar",
    title: "Too Big for a Jar",
    ends: [2, 6, 12, 15, 18],
    pictures: [
      "Corgi strains to squeeze the forked stick into his little jar.",
      "Ted writes on a yellow pad while Corgi looks doubtful.",
      "Corgi’s ears flap as he shakes his head.",
      "Two folded notes sit in the jar. Ted lifts the stick and Corgi crouches, ready to run.",
      "Corgi bounds back through the snow with the stick in his mouth."
    ],
    cue: "Read aloud · Give Corgi a very serious voice.",
    lines: [
      "On New Year’s Day, Corgi brought his jar to the library. He also brought a stick.",
      "He pushed the thin end into the jar. He pushed the thick end into the jar. He tried putting the jar on the stick.",
      "“Is that a particularly good stick?” asked Ted.",
      "“The best,” said Corgi. “You threw it all the way over the hedge. I found it under a wheelbarrow. Then you threw it again.”",
      "Ted tore a page from his yellow notebook. “We could write ‘stick’.”",
      "Corgi looked at the word. “That could be any stick.”",
      "Ted added ‘under a wheelbarrow’.",
      "“That’s where it was,” said Corgi. “That isn’t the good bit.”",
      "“Over the hedge?”",
      "Corgi shook his head.",
      "“Finding it?”",
      "Corgi shook his head so hard that both ears slapped his cheeks.",
      "He fetched the stick and laid it at Ted’s feet. Ted picked it up. Corgi stood very still, except for his tail.",
      "“Oh,” said Ted.",
      "He turned the paper over and wrote three words. Corgi read them twice. Then he folded the paper and dropped it into his jar beside Ted’s secret note.",
      "Out in the snow, Ted threw the stick. Corgi came racing back.",
      "And there were the three words, just as Ted had written them.",
      "“One more time?”"
    ]
  },
  {
    id: "ten-to-one",
    title: "Ten to One",
    ends: [1, 2, 3, 4, 6],
    pictures: [
      "A child pulls up a blue quilt beside a plate of crumbs.",
      "Eight gold stars hang above seven soft toys.",
      "A branch taps the window beside five big drops of rain.",
      "A floppy-eared puppy lifts a paw to scratch at the door.",
      "The child and puppy sleep cheek to cheek under the moon-patterned quilt."
    ],
    cue: "A bedtime countdown · Take turns saying the numbers.",
    lines: [
      "Ten little toes tucked under a sheet.\nNine little crumbs from a midnight treat.",
      "Eight paper stars on a silvery thread.\nSeven soft toys at the foot of the bed.",
      "Six sleepy knocks from a branch on the pane.\nFive little drops of the year’s first rain.",
      "Four quiet paws on the bedroom floor.\nThree little scratches low on the door.",
      "Two eyes shine where the door swings wide.\nOne warm dog curls up by my side.",
      "No more counting. Nothing to do.\nThe year can start with a snooze for two."
    ]
  }
];

export function newYearReadings(esc) {
  const image = (id, name, alt = "") =>
    `<img src="/read/events/new-year/${id}/${name}.webp" alt="${esc(alt)}" width="500" height="500" loading="lazy">`;
  const covers = readings.map(({id,title,ends}, i) =>
    `<a class="little-cover" href="#${id}">${image(id,"cover")}
      <span><strong>${esc(title)}</strong><span>${i === 2 ? "Bedtime poem" : "Read together"} · ${ends.length} pages →</span></span></a>`
  ).join("\n");
  const books = readings.map(({id,title,cue,lines,pictures,ends}, i) => {
    if (ends.length !== pictures.length || ends.at(-1) !== lines.length) throw Error("Check pages for " + id);
    const next = readings[i+1];
    const pages = ends.map((end, n) => {
      const text = lines.slice(ends[n-1] ?? 0, end).map(line =>
        "<p>" + esc(line).replaceAll("\n", "<br>") + "</p>").join("");
      return `<div class="little-page">${image(id,"page-"+(n+1),pictures[n])}<div>
        <span class="little-number">Page ${n+1} of ${ends.length}</span>${text}</div></div>`;
    }).join("\n");
    return `<article id="${id}" class="little-book" aria-labelledby="${id}-title" tabindex="-1">
      <header><a href="#short-reads">← New Year shelf</a>
        <button type="button" data-mode hidden>All pages</button></header>
      <h3 id="${id}-title">${esc(title)}</h3><p class="little-cue">${esc(cue)}</p>
      <div class="little-pages" aria-live="polite">${pages}</div>
      <footer><button type="button" data-back hidden>← Previous</button>
        <button type="button" data-next hidden>Next page →</button>
        <a data-end href="#${next?.id ?? "short-reads"}">${next ? "Read " + esc(next.title) : "Back to the shelf"} →</a>
      </footer>
    </article>`;
  }).join("\n");
  return `<section id="short-reads" aria-labelledby="short-title"><div class="shell">
    <h2 id="short-title" class="read-shelf-heading">Two little stories and a bedtime poem</h2>
    <p class="read-shelf-intro">What happened the morning after midnight? Choose a cover to start reading.</p>
    <div class="little-shelf">${covers}</div>
    ${books}
    </div></section><script defer src="/read/events/new-year/short-reads.js"></script>`;
}
