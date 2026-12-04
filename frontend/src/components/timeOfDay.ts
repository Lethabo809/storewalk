// Time of day -> sky colours, light strength, stars and street lamps.
// Pure maths (no three.js). Hours are 0-24 on the shopper's own clock.

export type SkyState = {
  hour: number;
  top: number; // sky colour straight up
  horizon: number; // sky colour at the horizon (also the fog colour)
  sunColor: number; // colour of the sunlight
  sunIntensity: number; // strength of direct sunlight outside
  hemi: number; // strength of the general outdoor light
  stars: number; // 0 = none, 1 = full night
  lamps: number; // 0 = street lamps off, 1 = fully on
  sunAngle: number; // 0 = sunrise (east), PI/2 = noon, PI = sunset (west)
  moonAngle: number;
  sunVisible: number; // 0..1 how clearly the sun shows
  moonVisible: number; // 0..1 how clearly the moon shows
  label: string;
};

export const SUNRISE = 5.5; // hour the sun reaches the horizon
export const SUNSET = 18.5;

// hour, sky top, horizon, sunlight colour, sun strength, outdoor light, stars, lamps
type Key = [number, number, number, number, number, number, number, number];
const KEYS: Key[] = [
  [0, 0x050a1a, 0x111c35, 0x7f93d0, 0, 0.35, 1, 1],
  [4.5, 0x0a1228, 0x1e2c50, 0x7f93d0, 0, 0.38, 1, 1],
  [5.5, 0x2b3f73, 0xf0a070, 0xffb070, 0.5, 0.7, 0.35, 1], // first light
  [6.5, 0x5b8fd0, 0xffcf9a, 0xffd9a0, 1.0, 1.0, 0, 0.3], // sunrise
  [8, 0x4a90e2, 0xbfe0f5, 0xfff2d6, 1.5, 1.25, 0, 0], // morning
  [12, 0x2f80e8, 0xa9d6f7, 0xffffff, 1.9, 1.4, 0, 0], // midday
  [16, 0x3f88e0, 0xb5d9f2, 0xfff0d0, 1.6, 1.3, 0, 0], // afternoon
  [17.5, 0x4a78c0, 0xf7d9a0, 0xffc080, 1.1, 1.0, 0, 0.1], // golden hour
  [18.5, 0x3b4a85, 0xff9a5a, 0xff9050, 0.6, 0.7, 0.15, 0.8], // sunset
  [19.5, 0x141f45, 0x5b4a7a, 0x6070b0, 0.1, 0.45, 0.8, 1], // dusk
  [21, 0x070d20, 0x16213f, 0x7f93d0, 0, 0.35, 1, 1], // night
  [24, 0x050a1a, 0x111c35, 0x7f93d0, 0, 0.35, 1, 1],
];

export function mixHex(a: number, b: number, t: number): number {
  const ch = (shift: number) => {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    return Math.round(x + (y - x) * t);
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

function labelFor(h: number): string {
  if (h < 5 || h >= 20) return "Night";
  if (h < 7) return "Sunrise";
  if (h < 11) return "Morning";
  if (h < 15) return "Midday";
  if (h < 17.5) return "Afternoon";
  if (h < 19) return "Sunset";
  return "Dusk";
}

export function skyState(hourIn: number): SkyState {
  const h = ((hourIn % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  const num = (k: number) => a[k] + (b[k] - a[k]) * t;

  const day = h >= SUNRISE && h <= SUNSET;
  const sunAngle = clamp((h - SUNRISE) / (SUNSET - SUNRISE), 0, 1) * Math.PI;
  const nightLen = 24 - (SUNSET - SUNRISE);
  const moonHours = h >= SUNSET ? h - SUNSET : h + (24 - SUNSET);
  const moonAngle = clamp(moonHours / nightLen, 0, 1) * Math.PI;

  return {
    hour: h,
    top: mixHex(a[1], b[1], t),
    horizon: mixHex(a[2], b[2], t),
    sunColor: mixHex(a[3], b[3], t),
    sunIntensity: num(4),
    hemi: num(5),
    stars: num(6),
    lamps: num(7),
    sunAngle,
    moonAngle,
    sunVisible: day ? clamp(Math.sin(sunAngle) * 6, 0, 1) : 0,
    moonVisible: day ? 0 : clamp(Math.sin(moonAngle) * 6, 0, 1),
    label: labelFor(h),
  };
}
