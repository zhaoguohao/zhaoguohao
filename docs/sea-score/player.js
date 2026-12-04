import {lapSeconds, notesBetween} from './coast.mjs';

export function makePlayer(button, status, drawPhase) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const label = button.querySelector('span');
  let context, run, score = [], phase = 0;

  function strike(session, note, at) {
    const pitch = [220, 261.63, 293.66, 329.63, 392][Math.floor(note.phase * 5)];
    const bell = !note.entering;
    const pitchHz = bell ? pitch * 2 : pitch;
    for (const [ratio, level, decay] of bell ? [[1, .29, .35], [2.71, .075, .17]] : [[1, .38, .12], [1.52, .1, .055]]) {
      const source = context.createOscillator(), gain = context.createGain();
      source.type = bell ? 'sine' : 'triangle';
      source.frequency.setValueAtTime(pitchHz * ratio * (bell ? 1 : 1.35), at);
      source.frequency.exponentialRampToValueAtTime(pitchHz * ratio, at + decay * .6);
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(level, at + .004);
      gain.gain.exponentialRampToValueAtTime(.0001, at + decay);
      source.connect(gain).connect(session.bus);
      session.voices.set(source, at);
      source.onended = () => { source.disconnect(); gain.disconnect(); session.voices.delete(source); };
      source.start(at);
      source.stop(at + decay + .01);
    }
  }

  function schedule(session) {
    const now = context.currentTime;
    const until = now + .12;
    for (const {note, at} of notesBetween(score, session.origin, Math.max(session.until, now), until)) {
      strike(session, note, at);
    }
    session.until = until;
  }

  function readPhase(session) {
    if (context.state === 'closed') return phase;
    return ((context.currentTime - session.origin) / lapSeconds) % 1;
  }

  function animate(session) {
    phase = readPhase(session);
    drawPhase(phase);
    session.frame = requestAnimationFrame(() => animate(session));
  }

  function suspendIfIdle() {
    if (!run && context?.state === 'running') context.suspend().catch(() => {});
  }

  function stop(message = '') {
    const session = run;
    if (!session) return;
    run = null;
    clearInterval(session.timer);
    cancelAnimationFrame(session.frame);
    if (session.bus) {
      phase = readPhase(session);
      drawPhase(phase);
      session.bus.gain.setTargetAtTime(.0001, context.currentTime, .003);
      setTimeout(() => { session.bus.disconnect(); suspendIfIdle(); }, 25);
    } else {
      suspendIfIdle();
    }
    button.setAttribute('aria-pressed', 'false');
    label.textContent = '继续试听';
    status.textContent = message;
  }

  function audioChanged(event) {
    if (event.currentTarget !== context) return;
    if (context.state === 'running') suspendIfIdle();
    else if (run && (run.bus || context.state === 'closed' || context.state === 'interrupted')) {
      stop('声音已中断，点按可继续试听。');
    }
  }

  async function start() {
    const session = {voices: new Map()};
    run = session;
    status.textContent = '';
    label.textContent = '取消启动';
    try {
      if (!context || context.state === 'closed') {
        context = new Audio();
        context.addEventListener('statechange', audioChanged);
      }
      await context.resume();
      if (run !== session) { suspendIfIdle(); return; }
      if (document.hidden) { stop(); return; }
      if (context.state !== 'running') { stop('点按可重新启动声音。'); return; }
      session.until = context.currentTime;
      session.origin = session.until - phase * lapSeconds;
      const bus = context.createGain();
      bus.gain.value = .65;
      bus.connect(context.destination);
      session.bus = bus;
      button.setAttribute('aria-pressed', 'true');
      label.textContent = '暂停试听';
      schedule(session);
      session.timer = setInterval(() => schedule(session), 25);
      animate(session);
    } catch {
      if (run === session) stop('声音暂时无法启动，可再次试听或继续调潮。');
    }
  }

  if (!Audio) {
    button.disabled = true;
    status.textContent = '此浏览器可调潮、查看声谱。试听需要 Web Audio。';
  }
  button.addEventListener('click', () => { if (run) stop(); else start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', () => stop());

  return function setScore(notes) {
    score = notes;
    if (!run?.bus) return;
    const now = context.currentTime;
    // Keep the decay of an audible strike, discard pending strikes from the old coast.
    for (const [voice, at] of run.voices) {
      if (at >= now) { voice.disconnect(); voice.stop(now); run.voices.delete(voice); }
    }
    run.until = now;
    schedule(run);
  };
}
