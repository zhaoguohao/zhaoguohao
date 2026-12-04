import {size, orbit, onOrbit, makeSeabed, coastScore} from './coast.mjs';

const mid = size / 2;
const rim = 68;
const turn = 2 * Math.PI;

function contourPath(polygons) {
  const path = new Path2D();
  for (const rings of polygons) {
    for (const ring of rings) {
      path.moveTo(...ring[0]);
      for (let i = 1; i < ring.length; i++) path.lineTo(...ring[i]);
      path.closePath();
    }
  }
  return path;
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, turn);
}

function grid(ctx, start, end, spacing, color) {
  ctx.beginPath();
  for (let n = 0; n <= size; n += spacing) {
    ctx.moveTo(start, n); ctx.lineTo(end, n);
    ctx.moveTo(n, start); ctx.lineTo(n, end);
  }
  ctx.lineWidth = .13;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawDial(ctx) {
  ctx.strokeStyle = '#9bbaac';
  ctx.lineWidth = .17;
  circle(ctx, mid, mid, rim + 1.5);
  ctx.stroke();
  ctx.save();
  ctx.translate(mid, mid);
  ctx.beginPath();
  for (let i = 0; i < 120; i++) {
    const angle = i / 120 * turn;
    const outer = rim + (i % 10 === 0 ? 4.1 : i % 5 === 0 ? 3 : 2.2);
    ctx.moveTo(Math.sin(angle) * (rim + 1.5), -Math.cos(angle) * (rim + 1.5));
    ctx.lineTo(Math.sin(angle) * outer, -Math.cos(angle) * outer);
  }
  ctx.stroke();
  ctx.font = '3.15px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d7e0d0';
  for (const [i, letter] of ['N', 'E', 'S', 'W'].entries()) {
    ctx.fillText(letter, Math.sin(i * Math.PI / 2) * 75.3, -Math.cos(i * Math.PI / 2) * 75.3);
  }
  ctx.restore();
}

const water = ['#103238', '#163b40', '#1c484b', '#255658', '#326667', '#417775', '#568782'];
const earth = ['#e6d6a4', '#d4c798', '#bcbd8f', '#a7b28a', '#90a381', '#7c987e', '#668878'];
function bandColor(relative) {
  if (relative < 0) return water[Math.max(0, water.length - Math.ceil(-relative / 10))];
  return earth[Math.min(earth.length - 1, Math.floor(relative / 20))];
}

export function makeChart(background, needle) {
  const map = background.getContext('2d'), hand = needle.getContext('2d');
  if (!map || !hand) throw new Error('Canvas unavailable');
  const levels = Array.from({length: 53}, (_, i) => -80 + 5 * i);
  const polygons = window.d3.contours().size([size, size]).thresholds(levels)(makeSeabed());
  const layers = polygons.map(({value, coordinates}) => ({
    value, path: contourPath(coordinates),
    score: value >= -25 && value <= 80 ? coastScore(coordinates) : []
  }));
  let tide, coast;

  function setTide(value) {
    tide = value;
    coast = layers.find(layer => layer.value === tide);
    return coast.score;
  }

  function drawMap() {
    const side = background.parentElement.clientWidth;
    const pixels = Math.max(1, Math.round(side * Math.min(devicePixelRatio || 1, 2)));
    for (const ctx of [map, hand]) {
      if (ctx.canvas.width !== pixels || ctx.canvas.height !== pixels) ctx.canvas.width = ctx.canvas.height = pixels;
      ctx.setTransform(pixels / size, 0, 0, pixels / size, 0, 0);
    }
    map.fillStyle = '#123338';
    map.fillRect(0, 0, size, size);
    grid(map, 0, size, 8, '#2b494b');
    map.save();
    circle(map, mid, mid, rim); map.clip();
    map.fillStyle = water[0]; map.fillRect(0, 0, size, size);
    for (const layer of layers) {
      const relative = layer.value - tide;
      if (relative % 10 !== 0 && relative !== -5 && relative !== 5) continue;
      map.fillStyle = bandColor(relative);
      map.fill(layer.path, 'evenodd');
      map.strokeStyle = relative < 0 ? '#93b9a681' : '#596f61a3';
      map.lineWidth = relative % 30 === 0 ? .25 : .14;
      map.stroke(layer.path);
    }
    grid(map, 0, size, 16, '#91a89e5e');
    map.lineWidth = .42; map.strokeStyle = '#f8e9be'; map.stroke(coast.path);
    circle(map, mid, mid, orbit);
    map.lineWidth = .65; map.strokeStyle = '#173f42'; map.stroke();
    map.setLineDash([1.1, 1.35]);
    map.lineWidth = .37; map.strokeStyle = '#f4d7a6'; map.stroke();
    map.setLineDash([]);
    for (const note of coast.score) {
      circle(map, ...onOrbit(note.phase), 1.12);
      map.fillStyle = note.entering ? '#ffb378' : '#1a4141';
      map.strokeStyle = note.entering ? '#493b30' : '#ecf8e8';
      map.lineWidth = .44; map.fill(); map.stroke();
    }
    map.restore();
    drawDial(map);
  }

  function drawHand(phase) {
    hand.clearRect(0, 0, size, size);
    const [x, y] = onOrbit(phase);
    hand.beginPath(); hand.moveTo(mid, mid); hand.lineTo(x, y);
    hand.lineWidth = .85; hand.strokeStyle = '#283936b3'; hand.stroke();
    hand.lineWidth = .42; hand.strokeStyle = '#ffbe80'; hand.stroke();
    circle(hand, x, y, 1.05); hand.fillStyle = '#fff4cf'; hand.fill();
    hand.lineWidth = .35; hand.strokeStyle = '#9b4b2e'; hand.stroke();
    circle(hand, mid, mid, 1.48); hand.fillStyle = '#183b3b'; hand.fill();
    hand.strokeStyle = '#f5b77d'; hand.stroke();
    circle(hand, mid, mid, .45); hand.fillStyle = '#ffcf96'; hand.fill();
  }

  return {setTide, drawMap, drawHand};
}
