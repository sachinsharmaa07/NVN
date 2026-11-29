// Grid clustering for map pins (spec §8.2), in screen pixels so it adapts to the zoom. Pure: the map passes
// `project` (lat/lng -> {x, y} at the current zoom). shortcut: a fixed grid, not k-means; fine for a few thousand.

/**
 * @param points  [{ id, lat, lng, ... }]
 * @param project ([lat, lng]) => { x, y }
 * @param cell    grid size in px
 * @returns [{ id, lat, lng, count, members }] — count 1 is a single pin
 */
export function clusterPoints(points, project, cell = 60) {
  const cells = new Map();
  for (const p of points) {
    const { x, y } = project([p.lat, p.lng]);
    const key = `${Math.floor(x / cell)}:${Math.floor(y / cell)}`;
    const c = cells.get(key);
    if (c) c.members.push(p);
    else cells.set(key, { members: [p] });
  }
  return [...cells.values()].map(({ members }) => {
    if (members.length === 1) return { ...members[0], count: 1, members };
    const lat = members.reduce((s, m) => s + m.lat, 0) / members.length;
    const lng = members.reduce((s, m) => s + m.lng, 0) / members.length;
    return { id: `c:${members[0].id}`, lat, lng, count: members.length, members };
  });
}

/** Share of each key in a cluster, for the bubble's ring: [["pothole", 0.5], ...], largest first. */
export function shareBy(members, key) {
  const counts = new Map();
  for (const m of members) counts.set(m[key], (counts.get(m[key]) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, n / members.length]);
}
