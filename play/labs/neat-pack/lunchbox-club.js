const club = {world:1, host:'mabel', collection:'lunchbox-club', rules:['fit']};

export const lunchboxClub = [
  {
    ...club,id:'club-01',n:1,title:'Little Lunch for Two',
    line:'A small box for sharing. Start with the sandwich and fill the corners.',
    container:{id:'bento_small',size:[3,2,1]},
    items:['sandwich','cheese','apple','onigiri'],
    house:{type:'edge',prop:'sandwich',text:'Keep the sandwich along an outside edge.'},
    group:['cheese','apple'],
    solution:[{id:1,x:0,z:0,y:0,rotation:0},{id:0,x:1,z:0,y:0,rotation:0},{id:2,x:0,z:1,y:0,rotation:0},
      {id:3,x:1,z:1,y:0,rotation:0}],
  },
  {
    ...club,id:'club-02',n:2,title:'Snack Strip',
    line:'Turn the banana to follow the long edge of the tin.',
    container:{id:'lunchbox',size:[2,5,1]},
    items:['banana','carrots','grapes','muffin','cheese'],
    house:{type:'touch',prop:'banana',with:'muffin',text:'Put the banana beside the muffin.'},
    group:['carrots','grapes'],
    solution:[{id:0,x:0,z:0,y:0,rotation:1},{id:1,x:0,z:3,y:0,rotation:0},{id:2,x:0,z:4,y:0,rotation:0},
      {id:3,x:1,z:0,y:0,rotation:0},{id:4,x:1,z:1,y:0,rotation:0}],
  },
  {
    ...club,id:'club-03',n:3,title:'Picnic Divider',
    line:'Pack the snacks around the little divider.',
    container:{id:'bento',size:[5,3,1],blocked:[[2,0,0],[2,1,0]]},
    items:['wrap','croissant','onigiri','cheese','apple','granola'],
    house:{type:'edge',prop:'wrap',text:'Keep the wrap along the outside edge.'},
    group:['croissant','granola'],
    solution:[{id:0,x:0,z:2,y:0,rotation:0},{id:1,x:3,z:0,y:0,rotation:1},{id:5,x:4,z:0,y:0,rotation:1},
      {id:2,x:0,z:0,y:0,rotation:0},{id:3,x:1,z:0,y:0,rotation:0},{id:4,x:0,z:1,y:0,rotation:0}],
  },
  {
    ...club,id:'club-04',n:4,title:'Breakfast Corners',
    line:'Turn the pastry so its elbow fits around the cut corner.',
    container:{id:'bento',size:[4,4,1],blocked:[[0,0,0],[3,3,0]]},
    items:['croissant','sandwich','banana','yoghurt','cheese','grapes'],
    house:{type:'touch',prop:'croissant',with:'yoghurt',text:'Put the croissant beside the yoghurt.'},
    group:['sandwich','cheese'],
    solution:[{id:2,x:1,z:0,y:0,rotation:0},{id:0,x:0,z:1,y:0,rotation:0},{id:1,x:1,z:2,y:0,rotation:0},
      {id:5,x:0,z:3,y:0,rotation:0},{id:3,x:3,z:1,y:0,rotation:0},{id:4,x:3,z:2,y:0,rotation:0}],
  },
];
