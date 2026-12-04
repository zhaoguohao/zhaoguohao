export const size = 160;
export const orbit = 49;
export const lapSeconds = 8;
const center = size / 2;
const turn = 2 * Math.PI;

// Each shoal has a different summit. The two lowest islets vanish first.
const relief = [
  [52, 43, 19, 11, -.66, 159], [45, 54, 11, 8, -.55, 57], [65, 38, 11, 7, -.5, 48],
  [37, 44, 7.5, 4.4, -.2, 42], [58, 49, 3, 5.5, -.6, -42],
  [94.2, 36.3, 7.5, 6, .55, 79],
  [125, 66, 11, 20, -.39, 173], [133, 80, 9, 10, .1, 65], [120, 53, 7, 7, 0, 36],
  [116, 70, 7, 4, -.65, 42], [122, 79, 4, 6, .4, -55],
  [113.4, 112.2, 9, 7, -.7, 98],
  [80, 128, 20, 10, .15, 153], [65, 123, 11, 8, .45, 69], [96, 125, 9, 7, -.43, 38],
  [88, 138, 7, 4, .1, 45], [76, 119, 5, 3, .5, -38],
  [32, 91, 10, 13, .4, 127], [36, 83, 7, 6, -.5, 47]
].map(([x, y, width, height, rotation, peak]) => ({
  x, y, width, height, cos: Math.cos(rotation), sin: Math.sin(rotation), peak
}));

export function makeSeabed() {
  const heights = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = col + .5, y = row + .5;
      const u = x + 2.2 * Math.sin(y * .12 + x * .04) + 1.4 * Math.sin((x + y) * .18);
      const v = y + 2.5 * Math.sin(x * .11 - y * .06) + 1.3 * Math.cos(y * .2);
      let height = -61 + 7 * Math.sin(x * .069) * Math.cos(y * .092) + 7 * Math.cos((x + y) * .043);
      for (const hill of relief) {
        const dx = u - hill.x, dy = v - hill.y;
        const a = (dx * hill.cos + dy * hill.sin) / hill.width;
        const b = (dy * hill.cos - dx * hill.sin) / hill.height;
        height += hill.peak * Math.exp(-(a * a + b * b));
      }
      heights[row * size + col] = height;
    }
  }
  return heights;
}

// Fractions of a clockwise turn, starting at north, are both map and score coordinates.
export function onOrbit(phase) {
  return [center + orbit * Math.sin(turn * phase), center - orbit * Math.cos(turn * phase)];
}

function containsLand(polygons, [x, y]) {
  return polygons.some(rings => {
    let inside = false;
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
        if ((ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay)) inside = !inside;
      }
    }
    return inside;
  });
}

export function coastScore(polygons) {
  const angles = [];
  for (const rings of polygons) {
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
        const dx = bx - ax, dy = by - ay, x = ax - center, y = ay - center;
        const length2 = dx * dx + dy * dy;
        if (!length2) continue;
        const dot = x * dx + y * dy;
        const discriminant = dot * dot - length2 * (x * x + y * y - orbit * orbit);
        if (discriminant < 0) continue;
        const root = Math.sqrt(discriminant);
        for (const t of [(-dot - root) / length2, (-dot + root) / length2]) {
          if (t < -1e-9 || t > 1 + 1e-9) continue;
          const phase = Math.atan2(x + t * dx, -(y + t * dy)) / turn;
          angles.push((phase + 1) % 1);
        }
      }
    }
  }
  angles.sort((a, b) => a - b);
  const cuts = angles.filter((p, i) => !i || p - angles[i - 1] > 1e-8);
  if (cuts.length > 1 && 1 + cuts[0] - cuts[cuts.length - 1] < 1e-8) cuts.pop();
  // Classify the arcs between intersections so a touch at a tangent never rings.
  const landAfter = cuts.map((p, i) => {
    const next = cuts[i + 1] ?? cuts[0] + 1;
    return containsLand(polygons, onOrbit((p + next) / 2));
  });
  return cuts.flatMap((phase, i) =>
    landAfter[i] === landAfter[(i + cuts.length - 1) % cuts.length] ? [] : [{phase, entering: landAfter[i]}]
  );
}

// Half-open windows let adjacent audio lookaheads share an edge without repeating a note.
export function notesBetween(score, origin, from, until) {
  const notes = [];
  for (let lap = Math.floor((from - origin) / lapSeconds); lap <= Math.floor((until - origin) / lapSeconds); lap++) {
    for (const note of score) {
      const at = origin + (lap + note.phase) * lapSeconds;
      if (at >= from && at < until) notes.push({note, at});
    }
  }
  return notes;
}
