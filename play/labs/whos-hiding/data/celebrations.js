// The invitation describes the existing search. No additional item is required.
export const celebrations = {
  'bakery-hills': {
    jobs:['Round up my fair guests.', 'Find the picnic party.', 'Gather the barn helpers.', 'Bring everyone to judging.'],
    guests:['panda','corgi'],
    title:'A slice for everyone!',
    note:'We cut the winning pie into so many slices that even the tiniest mouse got one.'
  },
  'honey-harbour': {
    jobs:['Find my jetty crew.', 'Gather the castle builders.', 'Round up the shoppers.', 'Bring the crew home.'],
    guests:['foxy','honey'],
    title:'Home by lamplight',
    note:'We lit the lighthouse together. A little boat blinked back all the way home.'
  },
  'chilli-ridge': {
    jobs:['Meet my market crew.', 'Gather the cooks.', 'Find the popcorn fans.', 'Call the lantern crew.'],
    guests:['pork','panda'],
    title:'A rooftop feast',
    note:'The last kernel popped just as the lanterns came on. It landed in my hat!'
  },
  snackville: {
    jobs:['Find my delivery team.', 'Gather the fete helpers.', 'Round up the marchers.', 'Bring the band together.'],
    guests:['corgi','pork'],
    title:'Everyone made it!',
    note:'The final invitation was for me. I got to march right behind the big drum.'
  }
};
export const earnedPostcard = (place,best) => place.districts.every((_,i)=>best[i+1]>0);
