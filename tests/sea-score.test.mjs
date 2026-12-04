import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {coastScore, lapSeconds, makeSeabed, notesBetween, orbit, size} from '../docs/sea-score/coast.mjs';

const middle = size / 2;
const easternLand = [[middle, 0], [size, 0], [size, size], [middle, size], [middle, middle - orbit], [middle, 0]];

test('counts a crossing on a shared vertex at north once, with the correct voice', () => {
  assert.deepEqual(coastScore([[easternLand]]), [{phase: 0, entering: true}, {phase: .5, entering: false}]);
});

test('reverses the voices for a lagoon and stays silent for tangencies', () => {
  const outer = [[-1, -1], [size + 1, -1], [size + 1, size + 1], [-1, size + 1], [-1, -1]];
  assert.deepEqual(coastScore([[outer, easternLand]]), [{phase: 0, entering: false}, {phase: .5, entering: true}]);
  const east = middle + orbit;
  const tangent = [[east, 0], [size, 0], [size, size], [east, size], [east, 0]];
  assert.deepEqual(coastScore([[tangent]]), []);
  assert.deepEqual(coastScore([]), []);
});

test('the actual zero-tide and high-tide maps produce different paired crossings', () => {
  const scope = vm.createContext({});
  for (const file of ['d3-array-3.2.4.min.js', 'd3-contour-4.0.2.min.js']) {
    vm.runInContext(readFileSync(new URL('../docs/atlas/vendor/' + file, import.meta.url), 'utf8'), scope);
  }
  const contour = scope.d3.contours().size([size, size]);
  const field = makeSeabed();
  const counts = new Map(), islands = new Map();
  for (let tide = -25; tide <= 80; tide += 5) {
    const land = contour.contour(field, tide).coordinates;
    const notes = coastScore(land);
    islands.set(tide, land.length);
    counts.set(tide, notes.length);
    assert.equal(notes.length % 2, 0);
    for (const [i, note] of notes.entries()) {
      assert.ok(note.phase >= 0 && note.phase < 1);
      if (i) assert.ok(note.phase > notes[i - 1].phase);
      assert.notEqual(note.entering, notes[(i + 1) % notes.length].entering);
    }
  }
  assert.deepEqual([counts.get(0), counts.get(30), counts.get(80)], [12, 8, 4]);
  // Two islets disappear on consecutive tide steps, each taking its pair of notes.
  assert.deepEqual([20, 25, 30].map(tide => [islands.get(tide), counts.get(tide)]), [[6, 12], [5, 10], [4, 8]]);
});

test('audio windows schedule the seam and their shared endpoints exactly once', () => {
  const notes = [{phase: 0, entering: true}, {phase: .75, entering: false}];
  const origin = 10;
  const at = (from, until) => notesBetween(notes, origin, from, until).map(event => event.at);
  assert.deepEqual(at(10, 16), [10]);
  assert.deepEqual(at(16, 18), [16]);
  assert.deepEqual(at(18, 18 + lapSeconds), [18, 24]);
  assert.deepEqual(at(25, 25.12), []);
});
