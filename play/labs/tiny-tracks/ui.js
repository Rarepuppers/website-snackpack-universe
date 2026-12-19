// All icons use a 24-unit grid and inherit the button colour.
export const paths = {
  S:'M7 2v20M17 2v20M5 5h14M5 12h14M5 19h14',
  C:'M3 22C3 10 10 3 22 3M12 22c0-7 3-10 10-10M2 18l12 1M6 7l8 8M18 2l1 12',
  R:'M2 18h20M3 14C11 14 12 6 21 6M11 13v5M18 7v11M4 6h6M8 4l2 2-2 2',
  B:'M2 9h20M2 13h20M5 5v12M19 5v12M2 20q2-2 5 0t5 0 5 0 5 0M5 5q7 5 14 0',
  erase:'M9 20l-6-6L14 3l7 7-10 10H9ZM8 9l7 7M9 20h12',
  hint:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4M10 9q0-2 2-2',
  clear:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7',
  sound:'M3 9h4l5-5v16l-5-5H3ZM16 9q3 3 0 6M19 5q6 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6M22 9l-6 6',
  back:'M20 12H4m7-7-7 7 7 7',
  levels:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17M15 5v17',
  star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
  lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  retry:'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  next:'M4 12h16m-7-7 7 7-7 7',
  play:'M7 4l13 8-13 8Z',
  speed:'M3 6l8 6-8 6ZM13 6l8 6-8 6Z',
  camera:'M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  settings:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4h4v4H8ZM14 10h4v4h-4ZM6 16h4v4H6Z',
  restore:'M3 9a9 9 0 1 1 0 6M3 3v6h6M12 7v6l3 2',
  check:'M4 12l5 5L20 6',
  close:'M5 5l14 14M5 19 19 5',
  note:'M3 5h18v14H3ZM3 6l9 7 9-7'
};
export function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
}

// Relative pin centres on the 1080 × 2400 Blender plate, in journey order.
export const stops = [[22,81],[47,81],[69,76],[43,71],
  [31,54],[56,55],[80,50],[53,45],
  [21,27],[44,28],[70,24],[46,19]];
export function route() {
  const points = stops.map(([x,y])=>[x*10.8,y*24]);
  return points.map(([x,y],i)=>{
    if (!i) return 'M'+x+' '+y;
    const [px,py] = points[i-1];
    const bend = i%4===0 ? -115 : 0;
    return ` Q${(px+x)/2+bend} ${(py+y)/2+45} ${x} ${y}`;
  }).join('');
}
