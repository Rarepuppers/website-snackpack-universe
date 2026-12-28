const readings = [
  {
    id: "first-footprints",
    title: "The First Footprints",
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
  return `<section id="short-reads" aria-labelledby="short-title"><div class="shell">
    <h2 id="short-title" class="read-shelf-heading">Two little stories and a bedtime poem</h2>
    <p class="read-shelf-intro">What happened the morning after midnight? Open a story to read it here.</p>
    ${readings.map(({id,title,cue,lines}) => `<details id="${id}">
      <summary>${esc(title)}</summary><p class="cue">${esc(cue)}</p>
      ${lines.map(line => '<p>'+esc(line).replaceAll('\n','<br>')+'</p>').join('')}
    </details>`).join('')}
    </div></section>`;
}
