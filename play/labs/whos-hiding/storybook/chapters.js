import {targets,golden,secret} from './targets.js?v=10';
import {harbourTargets,harbourGolden,beacon,bell} from './honey-harbour.js?v=10';
import {grand} from './bakery-hills-grand.js?v=10';
import {harbourGrand} from './honey-harbour-grand.js?v=10';

import {festival,detective} from './festival.js?v=10';

import {fair} from './fair.js';

export const previewLimit=3;
export const chapters = [
  {
    free:true, id:'bakery-hills', href:'./', title:'Bakery Hills Harvest Fair',
    image:'harvest-fair.webp', alt:'An autumn fair around Mabel’s bakery, a stone bridge and a windmill.',
    saveKey:'whoshiding_storybook_harvest_fair_v1', targets, golden, secrets:[secret],
  },
  {
    id:'honey-harbour', href:'honey-harbour.html', title:'Honey Harbour Lighthouse',
    image:'honey-harbour.webp', alt:'A lantern-lit harbour with a lighthouse, fishing boats and a busy boardwalk.',
    saveKey:'whoshiding_storybook_honey_harbour_v1', targets:harbourTargets, golden:harbourGolden, secrets:[beacon,bell],
  },
  grand,
  harbourGrand,
  festival,
  detective,
  {...fair, free:true},
];
