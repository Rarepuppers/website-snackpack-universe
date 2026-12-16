export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function makePath(data) {
  const { points } = data;
  const ends = [0];
  for (let i=1;i<points.length;i++) ends.push(ends[i-1]+distance(points[i-1],points[i]));
  const length = ends.at(-1);
  return {
    ...data, length,
    between(start,end) {
      const middle=ends.filter(mark=>mark>Math.min(start,end)&&mark<Math.max(start,end));
      if (start>end) middle.reverse();
      return [...middle,end].map(mark=>this.at(mark));
    },
    at(progress) {
      const value = Math.max(0,Math.min(length,progress));
      let i = 1;
      while (i < ends.length-1 && ends[i]<value) i++;
      const a=points[i-1], b=points[i];
      const t=(value-ends[i-1])/(ends[i]-ends[i-1]);
      return {x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t, z:a.z+(b.z-a.z)*t, angle:Math.atan2(b.x-a.x,b.z-a.z)};
    },
    nearest(position) {
      let best;
      for (let i=1;i<points.length;i++) {
        const a=points[i-1], b=points[i];
        const dx=b.x-a.x, dz=b.z-a.z;
        const t=Math.max(0,Math.min(1,((position.x-a.x)*dx+(position.z-a.z)*dz)/(dx*dx+dz*dz)));
        const progress=ends[i-1]+t*(ends[i]-ends[i-1]);
        const candidate=this.at(progress);
        const gap=distance(position,candidate);
        if (!best || gap<best.gap) best={...candidate,gap,progress};
      }
      return best;
    },
  };
}

export function routeFor(group, groundPath) {
  return group.useGate ? groundPath : group.path;
}

export function groundWalk(paths,from,to) {
  const ground=Object.values(paths).filter(path=>!path.flying);
  const nearest=point=>ground.map(path=>({path,pose:path.nearest(point)}))
    .reduce((best,next)=>next.pose.gap<best.pose.gap?next:best);
  const start=nearest(from), end=nearest(to);
  const prefix=start.pose.gap>.02?[start.pose]:[];
  if (start.path===end.path) return [...prefix,...start.path.between(start.pose.progress,end.pose.progress)];
  const junctions=start.path.points.filter(a=>end.path.points.some(b=>distance(a,b)<1e-6));
  const junction=junctions.map(point=>{
    const a=start.path.nearest(point).progress,b=end.path.nearest(point).progress;
    return {a,b,cost:Math.abs(start.pose.progress-a)+Math.abs(end.pose.progress-b)};
  }).sort((a,b)=>a.cost-b.cost)[0];
  return [...prefix,...start.path.between(start.pose.progress,junction.a),
    ...end.path.between(junction.b,end.pose.progress)];
}
