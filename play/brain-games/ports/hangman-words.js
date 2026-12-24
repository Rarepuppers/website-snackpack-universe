// Everyday words, grouped so the clue is fair.
const lists={
  Animals:'elephant giraffe penguin dolphin squirrel hedgehog kangaroo octopus butterfly crocodile hamster flamingo tortoise leopard buffalo ostrich panther seahorse walrus badger gorilla lobster peacock antelope chimpanzee woodpecker rhinoceros platypus jellyfish chameleon',
  Food:'pancake sandwich spaghetti broccoli chocolate pineapple cucumber pumpkin dumpling biscuit avocado mushroom cauliflower raspberry porridge lasagne omelette noodles yoghurt cinnamon blueberry marmalade watermelon asparagus gingerbread croissant coconut custard',
  Places:'library museum hospital lighthouse airport castle bakery harbour stadium theatre aquarium playground supermarket greenhouse cathedral restaurant village windmill observatory waterfall mountain island volcano canyon',
  'Around home':'umbrella scissors telephone cupboard blanket kettle toothbrush pillow curtain bookshelf doorbell fireplace wardrobe lampshade staircase dishwasher saucepan calendar envelope screwdriver candlestick wheelbarrow',
  Outdoors:'rainbow thunder snowflake sunshine hurricane blizzard lightning moonlight horizon meadow glacier earthquake avalanche seashore woodland pebble',
  'Things people do':'painting swimming gardening juggling skating knitting camping baking whistling climbing archery gymnastics photography ballet fishing surfing',
  Music:'trumpet violin saxophone xylophone clarinet tambourine harmonica orchestra melody accordion keyboard ukulele',
}
export const words=Object.entries(lists).flatMap(([topic,text])=>text.split(' ').map(word=>({topic,word})))
