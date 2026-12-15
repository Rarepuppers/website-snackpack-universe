export const outfits={
  cafe_apron:{title:'Café apron',slot:'apron',shop:'bakery',dishes:5},
  whites:{title:'Chef whites',slot:'apron',shop:'diner',dishes:8},
  berry_apron:{title:'Berry apron',slot:'apron',shop:'bakery',cards:3},
  toque:{title:'Chef toque',slot:'hat',shop:'bakery',pad:3},
  diner_hat:{title:'Diner cap',slot:'hat',shop:'diner',pad:5},
  hard_hat:{title:'Hard hat',slot:'hat',shop:'depot',pad:6},
  beanie:{title:'Bobble beanie',slot:'hat',shop:'depot',pad:13},
  flower_crown:{title:'Flower crown',slot:'hat',shop:'bakery',pad:16},
  basket:{title:'Wicker basket',slot:'back',shop:'bakery',pad:6},
  wooden_tray:{title:'Wooden tray',slot:'hand',shop:'bakery',pad:1},
  crate_pack:{title:'Crate backpack',slot:'back',shop:'depot',pad:9},
  jetpack_crate:{title:'Jetpack crate',slot:'back',shop:'depot',pad:24},
  delivery_bag:{title:'Delivery bag',slot:'back',shop:'diner',pad:11},
  golden_tray:{title:'Golden Tray',slot:'hand',shop:'depot',stars:2},
};

export function earned(id,progress) {
  const item=outfits[id];
  if (!item) return false;
  const shop=progress(item.shop);
  if(item.dishes)return ['bakery',...(item.shop==='diner'?['diner']:[])].reduce((n,key)=>n+Object.keys(progress(key)?.kitchen?.book??{}).length,0)>=item.dishes;
  if (item.cards) return shop?.cards?.length>=item.cards;
  return item.stars ? shop?.stars>=item.stars : shop?.paid>=item.pad;
}
