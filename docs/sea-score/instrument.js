import {makeChart} from './chart.js';
import {makePlayer} from './player.js';

function mount() {
  if (!window.d3?.contours) return;
  const map = document.getElementById('geography'), needle = document.getElementById('needle');
  const chart = makeChart(map, needle);
  const tide = document.getElementById('tide'), value = document.getElementById('tide-value');
  const marks = document.getElementById('marks'), hand = document.getElementById('playhead');
  let phase = 0;

  function displayPhase(next) {
    phase = next;
    chart.drawHand(phase);
    hand.style.left = (phase * 100) + '%';
  }
  const setScore = makePlayer(document.getElementById('listen'), document.getElementById('status'), displayPhase);

  function draw() {
    chart.drawMap();
    displayPhase(phase);
  }
  function changeTide() {
    const meters = Number(tide.value);
    const signed = String(meters).replace('-', '−');
    const current = (meters > 0 ? '+' : '') + signed;
    value.value = current + ' m';
    tide.setAttribute('aria-valuetext', current + ' 米');
    const score = chart.setTide(meters);
    setScore(score);
    marks.replaceChildren(...score.map(note => {
      const mark = document.createElement('i');
      mark.className = note.entering ? 'land' : 'water';
      mark.style.left = (note.phase * 100) + '%';
      return mark;
    }));
    document.getElementById('hits').textContent = score.length;
    draw();
  }

  const saved = new URL(location.href).searchParams.get('tide');
  const meters = Number(saved);
  if (Number.isInteger(meters) && meters >= Number(tide.min) && meters <= Number(tide.max) && meters % Number(tide.step) === 0) {
    tide.value = meters;
  }
  changeTide();
  tide.addEventListener('input', changeTide);
  function saveTide() {
    const url = new URL(location.href);
    url.searchParams.set('tide', tide.value);
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  tide.addEventListener('change', saveTide);
  // Some touch range controls finish a tap without firing change.
  tide.addEventListener('pointerup', saveTide);
  new ResizeObserver(draw).observe(map.parentElement);
  map.hidden = needle.hidden = false;
  document.querySelector('.print').hidden = true;
  document.getElementById('fallback').hidden = true;
  document.querySelector('.console').hidden = false;
}

// Module imports and the two deferred D3 scripts may fetch at different speeds.
if (document.readyState === 'complete') mount();
else window.addEventListener('DOMContentLoaded', mount, {once: true});
