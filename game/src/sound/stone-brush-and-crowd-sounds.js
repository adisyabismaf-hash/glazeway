// What you hear on the rink, all of it made here with WebAudio and none of it recorded: the rumble of stones, higher the faster they
// run, the tock of granite on granite, the scrub of the brushes and the crowd when an end is counted. M turns it off and on.

/** Feet per second at which the rumble plays at its own pitch, and strokes of the brushes a second, back and forth. */
const CRUISING = 5;
const STROKES = 6.8;
/** Seconds in which a sound follows what it belongs to. */
const FOLLOWS = 0.06;
/** The rings of a struck stone: pitch in Hz, loudness, seconds until it is gone. */
const RINGS = [[410, 0.9, 0.16], [873, 0.6, 0.1], [1630, 0.35, 0.06], [2790, 0.16, 0.035]];
/** The vowels of a crowd: pitch in Hz, how narrow, loudness. */
const VOWELS = [[480, 1.6, 0.8], [980, 2.2, 1], [1750, 2.4, 0.5]];

function setUpTheSounds() {
  const audio = new AudioContext();
  const { sampleRate, destination } = audio;
  const out = audio.createGain();
  const limit = audio.createDynamicsCompressor();
  out.connect(limit).connect(destination);

  /** Three seconds of hiss, and of the same hiss worn down to a growl. Each ends as it began, so that it can go round. */
  const [hiss, growl] = [0, 1].map(() => audio.createBuffer(1, 3 * sampleRate, sampleRate));
  const [white, brown] = [hiss, growl].map((buffer) => buffer.getChannelData(0));
  let low = 0;
  for (let i = 0; i < white.length; i++) {
    white[i] = Math.random() * 2 - 1;
    low = low * 0.985 + white[i] * 0.06;
    brown[i] = low;
  }
  const seam = Math.floor(sampleRate / 20);
  for (let i = 0; i < seam; i++) {
    const at = brown.length - seam + i;
    brown[at] += (brown[0] - brown[at]) * (i / seam);
  }

  const filter = (type, frequency, Q) => new BiquadFilterNode(audio, { type, frequency, Q });
  const gain = (value = 0) => new GainNode(audio, { gain: value });
  /** A noise through some filters, on its way out: { source, level }. */
  function noise(buffer, ...through) {
    const source = new AudioBufferSourceNode(audio, { buffer, loop: true });
    const level = gain();
    [...through, level, out].reduce((from, to) => from.connect(to), source);
    source.start(0, Math.random() * 3);
    return { source, level };
  }

  const rumble = noise(growl, filter('lowpass', 620, 0.7), filter('peaking', 150, 1.2));
  const hum = noise(growl, filter('bandpass', 92, 7));
  const stroke = gain(0.5);
  const scrub = noise(hiss, filter('bandpass', 2600, 0.9), stroke);
  const arm = new OscillatorNode(audio, { frequency: STROKES });
  arm.connect(gain(0.5)).connect(stroke.gain);
  arm.start();
  const follow = (param, value, time = FOLLOWS) => param.setTargetAtTime(value, audio.currentTime, time);

  /** A sound that is there at once and dies away. */
  function strike(source, loud, lasts, start = audio.currentTime) {
    const level = gain();
    level.gain.setValueAtTime(loud, start);
    level.gain.exponentialRampToValueAtTime(0.0001, start + lasts);
    source.connect(level).connect(out);
    return level;
  }

  function tock({ speed }) {
    const loud = Math.min(1, 0.12 + speed / 7);
    for (const [frequency, share, lasts] of RINGS) {
      const ring = new OscillatorNode(audio, { frequency: frequency * (0.98 + Math.random() * 0.04) });
      strike(ring, loud * share * 0.5, lasts);
      ring.start();
      ring.stop(audio.currentTime + lasts);
    }
    const click = new AudioBufferSourceNode(audio, { buffer: hiss });
    strike(click.connect(filter('bandpass', 1900, 0.8)), loud * 0.8, 0.025);
    click.start(0, Math.random() * 2, 0.03);
  }

  /** The crowd: a roar that swells and sinks, and hands that clap over it, thinner towards the end. */
  function cheer(loud, seconds) {
    const start = audio.currentTime;
    for (const [frequency, narrow, share] of VOWELS) {
      const voices = new AudioBufferSourceNode(audio, { buffer: hiss, loop: true, playbackRate: 0.7 + Math.random() * 0.2 });
      const vowel = filter('bandpass', frequency * 0.85, narrow);
      vowel.frequency.linearRampToValueAtTime(frequency * 1.12, start + 0.7);
      vowel.frequency.linearRampToValueAtTime(frequency * 0.9, start + seconds);
      const level = gain();
      level.gain.setValueAtTime(0, start);
      level.gain.linearRampToValueAtTime(loud * share * 0.8, start + 0.45);
      level.gain.setTargetAtTime(0, start + 0.9, seconds / 4);
      voices.connect(vowel).connect(level).connect(out);
      voices.start(start, Math.random() * 2);
      voices.stop(start + seconds * 1.6);
    }
    for (let i = 0; i < 26 * seconds; i++) {
      const at = start + 0.25 + seconds * Math.random() ** 1.5;
      const hands = new AudioBufferSourceNode(audio, { buffer: hiss });
      strike(hands.connect(filter('bandpass', 1000 + Math.random() * 900, 1.6)), loud * (0.25 + 0.4 * Math.random()), 0.05, at);
      hands.start(at, Math.random() * 2, 0.06);
    }
  }

  return {
    audio, tock, cheer,
    setTheVolume: (loud) => follow(out.gain, loud, 0.02),
    /** speed is that of the fastest stone, in feet per second; slow is how much slow motion lowers every pitch. */
    slide(speed, isSwept, slow) {
      const near = Math.min(1, speed / CRUISING);
      const pitch = (0.45 + 0.55 * (speed / CRUISING)) * slow;
      follow(rumble.level.gain, 0.4 * near ** 0.9);
      follow(hum.level.gain, 0.9 * near ** 0.7);
      for (const { source } of [rumble, hum]) follow(source.playbackRate, Math.max(0.2, pitch));
      follow(scrub.level.gain, isSwept ? 0.6 : 0, isSwept ? 0.03 : 0.05);
      follow(arm.frequency, STROKES * slow);
    },
  };
}

/** Listens to the match that is on screen. It has to come before the frost, which takes the tocks away. */
export function playTheRink() {
  let sounds = null;
  let isMuted = false;
  let [heard, counted] = [null, 0];

  /** A browser lets a page be heard only after the first key or click. */
  function wake({ code }) {
    if (!sounds && navigator.userActivation?.hasBeenActive !== false) sounds = setUpTheSounds();
    if (code === 'KeyM') isMuted = !isMuted;
    sounds?.setTheVolume(isMuted ? 0 : 0.8);
  }
  window.addEventListener('keydown', (event) => { if (!event.repeat) wake(event); });
  window.addEventListener('pointerup', wake);
  document.addEventListener('visibilitychange', () => sounds?.audio[document.hidden ? 'suspend' : 'resume']());

  return {
    update({ match }, seconds) {
      const { stones, sweeping, isSlow, tocks, endResults } = match;
      if (heard !== match) [heard, counted] = [match, endResults.length];
      const isPlaying = seconds > 0 && document.documentElement.dataset.screen === 'match';
      const speed = isPlaying ? Math.max(0, ...stones.map(({ vx, vy }) => Math.hypot(vx, vy))) : 0;
      sounds?.slide(speed, speed > 0 && sweeping, isSlow ? 0.7 : 1);
      if (isPlaying) tocks.forEach((tock) => sounds?.tock(tock));
      if (endResults.length > counted) {
        const { team, points } = endResults.at(-1);
        if (team) sounds?.cheer(team === 'red' ? Math.min(1, 0.6 + 0.15 * points) : 0.35, team === 'red' ? 2.6 + 0.4 * points : 2);
      }
      counted = endResults.length;
    },
  };
}
