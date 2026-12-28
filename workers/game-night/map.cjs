// Natural Earth public-domain 110m land, via world-atlas.
const topology = require('world-atlas/land-110m.json')
const land = require('topojson-client').feature(topology, topology.objects.land)
const paths = land.features.flatMap((f) =>
  f.geometry.coordinates.flatMap((poly) =>
    poly.map(
      (points) =>
        'M' + points.map(([x, y]) => (180 + x).toFixed(1) + ' ' + (90 - y).toFixed(1)).join('L') + 'Z',
    ),
  ),
)
require('fs').writeFileSync(
  '../../play/together/art/earth.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 180"><path fill="#428678" fill-rule="evenodd" d="' +
    paths.join('') +
    '"/></svg>',
)
