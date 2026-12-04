// Shop sound: silent, music, or music + voices. Everything is made by code (no files).
export type SoundMode = "silent" | "music" | "voices";

const KEY = "storewalk-sound";
const BTN_POS = { top: "12px", right: "12px" }; // move the button here
const MUSIC_VOL = 0.5; // overall loudness
const OUTSIDE_VOL = 0.3; // how loud the shop sounds from the car park

// Slow, soft shop chords (frequencies in Hz)
const CHORDS = [
  [130.81, 261.63, 329.63, 392.0, 493.88],
  [110.0, 220.0, 261.63, 329.63, 392.0],
  [87.31, 174.61, 261.63, 329.63, 440.0],
  [98.0, 196.0, 246.94, 293.66, 329.63],
];

let ctx: AudioContext | null = null;
let master!: GainNode;
let music!: GainNode;
let crowd!: GainNode;
let mode: SoundMode = "silent";
let outside = false;
let chord = 0;
let musicTimer: number | null = null;
let talkTimer: number | null = null;

function ensure(): AudioContext {
  if (ctx) return ctx;
  const AC = window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const c = new AC();
  ctx = c;
  master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);
  music = c.createGain();
  music.connect(master);
  crowd = c.createGain();
  crowd.gain.value = 0;
  crowd.connect(master);
  buildCrowd(c);
  return c;
}

// Murmur of shoppers: noise squeezed into the pitch range of voices, rising and falling
function buildCrowd(c: AudioContext) {
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  for (const [f, q, base] of [[450, 2, 0.5], [1400, 3, 0.25], [2600, 4, 0.1]]) {
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = f;
    bp.Q.value = q;
    const g = c.createGain();
    g.gain.value = base;
    src.connect(bp);
    bp.connect(g);
    g.connect(crowd);
    window.setInterval(() => {
      g.gain.setTargetAtTime(base * (0.3 + Math.random() * 1.4), c.currentTime, 0.2);
    }, 300 + Math.random() * 400);
  }
  src.start();
}

function pluck(c: AudioContext, f: number, when: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = "triangle";
  o.frequency.value = f * 2;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(0.1, when + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, when + 1.8);
  o.connect(g);
  g.connect(music);
  o.start(when);
  o.stop(when + 2);
}

function playChord() {
  const c = ctx!;
  if (c.state !== "running") return;
  const t = c.currentTime;
  const notes = CHORDS[chord++ % CHORDS.length];
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = i === 0 ? "sine" : "triangle";
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 8;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.06, t + 1.2);
    g.gain.linearRampToValueAtTime(0, t + 5);
    o.connect(g);
    g.connect(music);
    o.start(t);
    o.stop(t + 5.1);
  });
  for (let k = 0; k < 3; k++) {
    if (Math.random() < 0.7) pluck(c, notes[1 + Math.floor(Math.random() * 4)], t + 0.8 + k * 1.1);
  }
}

// Edit these lines to say whatever you like. The device's own voice reads them.
const ANNOUNCEMENTS = [
  "Attention shoppers. Fresh bread is coming out of the oven at the bakery.",
  "Attention shoppers. New fruit and vegetables have just been put out in the produce aisle.",
  "Attention shoppers. The butchery has fresh meat packs, ready now.",
  "Attention shoppers. Ice cream is on special in the frozen aisle.",
  "Attention shoppers. When you are ready to pay, please take your trolley to the till.",
  "Welcome to StoreWalk. Please take a trolley at the entrance.",
];
let lastLine = -1;

function chime(c: AudioContext) {
  [[880, 0], [660, 0.35]].forEach(([f, dt]) => {
    const o = c.createOscillator();
    const g = c.createGain();
    const t = c.currentTime + dt;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 1.3);
  });
}

function schedule() {
  talkTimer = window.setTimeout(announce, 35000 + Math.random() * 35000);
}

function announce() {
  if (mode !== "voices") return;
  const c = ensure();
  if (!document.hidden && "speechSynthesis" in window) {
    chime(c);
    let i = Math.floor(Math.random() * ANNOUNCEMENTS.length);
    if (i === lastLine) i = (i + 1) % ANNOUNCEMENTS.length;
    lastLine = i;
    const u = new SpeechSynthesisUtterance(ANNOUNCEMENTS[i]);
    u.rate = 0.95;
    u.pitch = 1.1;
    u.volume = outside ? 0.25 : 0.7;
    window.setTimeout(() => window.speechSynthesis.speak(u), 1200);
  }
  schedule();
}


// Called every frame: quieter when the shopper is standing outside
export function setOutside(o: boolean) {
  if (o === outside) return;
  outside = o;
  if (ctx && mode !== "silent") {
    master.gain.setTargetAtTime(MUSIC_VOL * (o ? OUTSIDE_VOL : 1), ctx.currentTime, 0.6);
  }
}

export const SOUND_LABELS: Record<SoundMode, string> = {
  silent: "🔇 Silent",
  music: "🎵 Music",
  voices: "🎵🗣️ Music + voices",
};
let button: HTMLButtonElement | null = null;
let ready = false;

export function setSoundMode(m: SoundMode) {
  mode = m;
  if (button) button.textContent = SOUND_LABELS[m];
  if (m === "voices") startBabble();
  else stopBabble();
  apply();
}

export function initShopSound(onButton: () => void) {
  if (ready || typeof window === "undefined") return;
  ready = true;
  loadPlaylist();
  document.getElementById("sw-sound")?.remove();
  const btn = document.createElement("button");
  btn.id = "sw-sound";
  btn.textContent = SOUND_LABELS[mode];
  Object.assign(btn.style, {
    position: "fixed", ...BTN_POS, zIndex: "1000", padding: "8px 14px", border: "none",
    borderRadius: "999px", background: "rgba(20,20,20,0.7)", color: "#fff",
    font: "600 14px system-ui, sans-serif", cursor: "pointer",
  });
  btn.onclick = onButton;
  button = btn;
  document.body.appendChild(btn);
  document.addEventListener("visibilitychange", () => {
    if (!ctx || mode === "silent") return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}
// ---- Songs: mp3 files in frontend/public/music, listed in playlist.json ----
let tracks: string[] = [];
let song: HTMLAudioElement | null = null;
let songIndex = -1;

function loadPlaylist() {
  fetch("/music/playlist.json")
    .then((r) => (r.ok ? r.json() : []))
    .then((list: unknown) => {
      if (Array.isArray(list)) tracks = list.filter((t): t is string => typeof t === "string");
    })
    .catch(() => {});
}

function nextSong() {
  if (!tracks.length || !song) return;
  let i = Math.floor(Math.random() * tracks.length);
  if (tracks.length > 1 && i === songIndex) i = (i + 1) % tracks.length;
  songIndex = i;
  song.src = "/music/" + encodeURIComponent(tracks[i]);
  void song.play().catch(() => {});
}

function startSongs(): boolean {
  if (!tracks.length) return false;
  const c = ensure();
  if (!song) {
    song = new Audio();
    song.addEventListener("ended", nextSong);
    song.addEventListener("error", () => window.setTimeout(nextSong, 2000));
    c.createMediaElementSource(song).connect(music);
  }
  if (song.paused) {
    if (!song.src) nextSong();
    else void song.play().catch(() => {});
  }
  return true;
}

function stopSongs() {
  song?.pause();
}

export const hasSongs = () => tracks.length > 0;

// A crowd of people talking in a big, echoey shop. No words, just the sound of voices.
const PEOPLE = 10; // how many people
const BABBLE_VOL = 2; // how loud the crowd is (raise it if you can't hear it)
const VOWELS: [number, number][] = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870]];
let babbleGain: GainNode | null = null;
let babbleOn = false;
let babbleRun = 0;
const babbleSteps: ((id: number) => void)[] = [];

function echoBuffer(c: AudioContext, seconds: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
  }
  return buf;
}

function buildBabble(c: AudioContext) {
  const out = c.createGain();
  out.gain.value = 0;
  out.connect(master);
  babbleGain = out;
  const bus = c.createGain();
  const dry = c.createGain();
  dry.gain.value = 0.4;
  const wet = c.createGain();
  const verb = c.createConvolver();
  verb.buffer = echoBuffer(c, 2.5);
  const dl = c.createDelay(1);
  dl.delayTime.value = 0.23;
  const fb = c.createGain();
  fb.gain.value = 0.35;
  bus.connect(dry); dry.connect(out);
  bus.connect(verb); verb.connect(wet); wet.connect(out);
  bus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(verb);

  for (let p = 0; p < PEOPLE; p++) {
    const f0 = 85 + Math.random() * 150; // deep to high voices
    const scale = 0.85 + ((f0 - 85) / 150) * 0.4;
    const osc = c.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = f0;
    const f1 = c.createBiquadFilter();
    f1.type = "bandpass";
    f1.Q.value = 6;
    const f2 = c.createBiquadFilter();
    f2.type = "bandpass";
    f2.Q.value = 8;
    const g2 = c.createGain();
    g2.gain.value = 0.6;
    const amp = c.createGain();
    amp.gain.value = 0;
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 2 - 1;
    osc.connect(f1); f1.connect(amp);
    osc.connect(f2); f2.connect(g2); g2.connect(amp);
    amp.connect(pan); pan.connect(bus);
    osc.start();

    let talking = Math.random() < 0.6;
    let left = 1 + Math.random() * 10;
    const step = (id: number) => {
      if (!babbleOn || id !== babbleRun) return;
      const t = c.currentTime;
      left -= 1;
      if (left <= 0) {
        talking = !talking;
        left = talking ? 6 + Math.random() * 14 : 4 + Math.random() * 12;
      }
      if (talking) {
        const v = VOWELS[Math.floor(Math.random() * VOWELS.length)];
        f1.frequency.setTargetAtTime(v[0] * scale, t, 0.05);
        f2.frequency.setTargetAtTime(v[1] * scale, t, 0.05);
        osc.frequency.setTargetAtTime(f0 * (0.9 + Math.random() * 0.25), t, 0.08);
        amp.gain.setTargetAtTime(0.15 + Math.random() * 0.2, t, 0.03);
        amp.gain.setTargetAtTime(0.04, t + 0.12, 0.03);
      } else {
        amp.gain.setTargetAtTime(0, t, 0.15);
      }
      window.setTimeout(() => step(id), 170 + Math.random() * 200);
    };
    babbleSteps.push(step);
  }
}

function startBabble() {
  const c = ensure();
  if (!babbleGain) buildBabble(c);
  if (babbleOn) return;
  babbleOn = true;
  babbleRun++;
  babbleSteps.forEach((f) => f(babbleRun));
}
function stopBabble() {
  babbleOn = false;
}

function apply() {
  if (mode === "silent") {
    if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    stopSongs();
    if (musicTimer !== null) clearInterval(musicTimer);
    if (talkTimer !== null) clearTimeout(talkTimer);
    musicTimer = talkTimer = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    return;
  }
  const c = ensure();
  void c.resume();
  master.gain.setTargetAtTime(MUSIC_VOL * (outside ? OUTSIDE_VOL : 1), c.currentTime, 0.4);
  crowd.gain.setTargetAtTime(mode === "voices" ? 0.12 : 0, c.currentTime, 0.4);
  babbleGain?.gain.setTargetAtTime(mode === "voices" ? BABBLE_VOL : 0, c.currentTime, 0.4);
  if (startSongs()) {
    if (musicTimer !== null) { clearInterval(musicTimer); musicTimer = null; }
  } else if (musicTimer === null) {
    window.setTimeout(playChord, 300);
    musicTimer = window.setInterval(playChord, 4000);
  }
  if (mode === "voices") {
    // announcements are switched off
  } else {
    if (talkTimer !== null) clearTimeout(talkTimer);
    talkTimer = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
}
