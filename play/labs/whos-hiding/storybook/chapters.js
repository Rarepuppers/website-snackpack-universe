import {targets,golden,secret} from './targets.js?v=7';
import {harbourTargets,harbourGolden,beacon,bell} from './honey-harbour.js?v=7';
import {grand} from './bakery-hills-grand.js?v=7';
import {harbourGrand} from './honey-harbour-grand.js?v=7';

export const chapters = [
  {
    id:'bakery-hills', href:'./', title:'Bakery Hills Harvest Fair',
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
];
