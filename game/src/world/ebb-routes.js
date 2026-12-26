// The road network: high causeways that stay dry, fords that flood, and ebb roads that only a
// low sea uncovers. The route finder walks this graph and prefers whatever is passable right now.
import { smoothPath, smoothstep, lerp, clamp } from '../core/noise-and-math.js';

export const ROAD_NODES = {
  tarrow: [0, 432, 1.7],
  buoys: [-318, 398, 1.5],
  choir: [-452, 142, 1.7],
  marrow: [-352, -262, 1.6],
  candlewick: [28, -508, 1.8],
  kelpwood: [362, -286, 1.4],
  heron: [486, 92, 1.7],
  saltstair: [292, 352, 1.7],
  // The inner ring lies on the slope of the basin; the first two bells uncover it.
  innerS: [6, 292, -4.4],
  innerSW: [-222, 200, -4.8],
  innerW: [-292, -14, -5.0],
  innerN: [18, -298, -5.6],
  innerNE: [228, -196, -5.4],
  innerE: [288, 118, -4.9],
  gate: [0, 92, -14.4],
};

// [from, to, kind, [waypoints], lowest point on the way]
const ROAD_PLAN = [
  ['tarrow', 'buoys', 'high', [[-60, 408], [-170, 432], [-255, 392]], 1.2],
  ['buoys', 'choir', 'ford', [[-392, 330], [-402, 236]], -1.9],
  ['choir', 'marrow', 'high', [[-478, 40], [-420, -70], [-432, -170]], 1.2],
  ['marrow', 'candlewick', 'ford', [[-262, -340], [-178, -388], [-70, -470]], -2.6],
  ['candlewick', 'kelpwood', 'ford', [[122, -470], [206, -432], [290, -352]], -2.2],
  ['kelpwood', 'heron', 'high', [[396, -206], [470, -118], [446, -8]], 1.1],
  ['heron', 'saltstair', 'ford', [[470, 176], [404, 246], [330, 288]], -1.8],
  ['saltstair', 'tarrow', 'high', [[232, 384], [142, 416], [66, 404]], 1.3],
  ['tarrow', 'innerS', 'ebb', [[22, 376], [-14, 336]], -4.4],
  ['choir', 'innerW', 'ebb', [[-388, 96], [-338, 30]], -5.0],
  ['choir', 'innerSW', 'ebb', [[-372, 176], [-300, 214]], -4.8],
  ['marrow', 'innerW', 'ebb', [[-318, -186], [-314, -98]], -5.0],
  ['candlewick', 'innerN', 'ebb', [[52, -432], [4, -366]], -5.6],
  ['kelpwood', 'innerNE', 'ebb', [[306, -262], [262, -226]], -5.4],
  ['heron', 'innerE', 'ebb', [[414, 124], [350, 96]], -4.9],
  ['saltstair', 'innerE', 'ebb', [[270, 270], [298, 192]], -4.9],
  ['innerS', 'innerSW', 'ebb', [[-108, 272]], -4.8],
  ['innerSW', 'innerW', 'ebb', [[-282, 104]], -5.0],
  ['innerW', 'innerN', 'ebb', [[-226, -162], [-118, -262]], -5.8],
  ['innerN', 'innerNE', 'ebb', [[136, -264]], -5.7],
  ['innerNE', 'innerE', 'ebb', [[296, -96], [306, 14]], -5.6],
  ['innerE', 'innerS', 'ebb', [[216, 226], [112, 282]], -5.0],
  ['innerS', 'gate', 'deep', [[-22, 236], [18, 178], [0, 128]], -14.4],
  ['innerW', 'gate', 'deep', [[-206, 22], [-128, 78], [-52, 108]], -14.4],
  ['innerNE', 'gate', 'deep', [[176, -78], [146, 22], [72, 98]], -14.4],
];

/** Builds each road once as evenly spaced [x, y, z, distanceAlong] samples. */
function surveyRoads() {
  return ROAD_PLAN.map(([from, to, kind, waypoints, lowest], index) => {
    const a = ROAD_NODES[from];
    const b = ROAD_NODES[to];
    const flat = smoothPath([[a[0], a[1]], ...waypoints, [b[0], b[1]]], 4);
    let length = 0;
    const along = flat.map((p, i) => (i === 0 ? 0 : (length += Math.hypot(p[0] - flat[i - 1][0], p[1] - flat[i - 1][1]))));
    const samples = flat.map((p, i) => {
      const t = along[i] / length;
      const ends = lerp(a[2], b[2], smoothstep(0.1, 0.9, t));
      const dip = smoothstep(0, 0.3, t) * smoothstep(1, 0.7, t);
      return [p[0], lerp(ends, Math.min(lowest, Math.max(a[2], b[2])), kind === 'deep' || kind === 'ebb' ? dip * 0.35 : dip), p[1], along[i]];
    });
    let floor = Infinity;
    for (const s of samples) floor = Math.min(floor, s[1]);
    return { index, from, to, kind, samples, length, floor };
  });
}

export const ROADS = surveyRoads();

/** Metres of a road that are under more than `wade` metres of water at this sea level. */
export function floodedLength(road, sea, wade = 0.5) {
  let wet = 0;
  for (let i = 1; i < road.samples.length; i++) {
    if (sea - road.samples[i][1] > wade) wet += road.samples[i][3] - road.samples[i - 1][3];
  }
  return wet;
}

export function nearestRoadNode(x, z) {
  let best = 'tarrow';
  let bestDistance = Infinity;
  for (const [id, [nx, nz]] of Object.entries(ROAD_NODES)) {
    const d = Math.hypot(nx - x, nz - z);
    if (d < bestDistance) [best, bestDistance] = [id, d];
  }
  return best;
}

/**
 * Shortest passable way over the graph: Dijkstra, with flooded metres costing far more on foot than
 * afloat. `keepHigh` is the careful traveller's choice: round by the causeways, off the seabed.
 */
export function findDryRoute(fromNode, toNode, sea, afloat, keepHigh = false) {
  const cost = { [fromNode]: 0 };
  const via = {};
  const open = new Set([fromNode]);
  const done = new Set();
  while (open.size) {
    let here = null;
    for (const id of open) if (here === null || cost[id] < cost[here]) here = id;
    if (here === toNode) break;
    open.delete(here);
    done.add(here);
    for (const road of ROADS) {
      const next = road.from === here ? road.to : road.to === here ? road.from : null;
      if (!next || done.has(next)) continue;
      const wet = floodedLength(road, sea);
      const drowns = road.kind === 'ebb' || road.kind === 'deep';
      const total = cost[here] + road.length * (keepHigh && drowns ? 6 : 1) + wet * (afloat ? 0.7 : 7);
      if (cost[next] === undefined || total < cost[next]) {
        cost[next] = total;
        via[next] = road;
        open.add(next);
      }
    }
  }
  const legs = [];
  for (let id = toNode; id !== fromNode && via[id]; ) {
    const road = via[id];
    legs.unshift({ road, reversed: road.from === id });
    id = road.from === id ? road.to : road.from;
  }
  return legs;
}

/** What a traveller wants to know before setting out: how far, and whether the tide can take it. */
export function surveyWay(points, legs) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]);
  const low = legs.filter(({ road }) => road.kind === 'ebb' || road.kind === 'deep').reduce((sum, { road }) => sum + road.length, 0);
  return { points, length, seabed: Math.min(length, low) };
}

/** Joins the traveller, the legs of a route and the goal into one list of [x, y, z] points. */
export function routePolyline(position, legs, goal, heightAt) {
  const points = [];
  for (const { road, reversed } of legs) {
    const samples = reversed ? [...road.samples].reverse() : road.samples;
    for (const s of samples) points.push([s[0], s[1], s[2]]);
  }
  // Join the road at the point nearest the traveller instead of doubling back to the node.
  let join = 0;
  let nearest = Infinity;
  const reach = Math.min(points.length, 140);
  for (let i = 0; i < reach; i++) {
    const d = Math.hypot(points[i][0] - position.x, points[i][2] - position.z) + i * 0.6;
    if (d < nearest) [join, nearest] = [i, d];
  }
  const path = points.slice(clamp(join + 1, 0, points.length));
  const link = (a, b) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
    const out = [];
    for (let i = 0; i < n; i++) {
      const x = lerp(a[0], b[0], i / n);
      const z = lerp(a[1], b[1], i / n);
      out.push([x, heightAt(x, z), z]);
    }
    return out;
  };
  const first = path.length ? [path[0][0], path[0][2]] : [goal.x, goal.z];
  const last = path.length ? [path[path.length - 1][0], path[path.length - 1][2]] : null;
  return [
    ...link([position.x, position.z], first),
    ...path,
    ...(last ? link(last, [goal.x, goal.z]) : []),
    [goal.x, heightAt(goal.x, goal.z), goal.z],
  ];
}
