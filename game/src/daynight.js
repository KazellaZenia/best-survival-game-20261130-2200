// EMBERFALL day/night and weather: a 90-second day, a sun/moon dial, dawn
// and dusk light, drifting cloud shadows, night fog and rain squalls that
// slow hunger drain and threaten an unprotected campfire.

import { DAY_SECONDS } from './config.js';
import { makeRng, rngRange } from './random.js';

export function createClock() {
  return {
    time: 0.12, // fraction of the day: 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight
    day: 1,
    rain: 0, // 0 dry .. 1 heavy squall
    rainTarget: 0,
    cloudX: 0,
    fog: 0,
  };
}

export function isNight(clock) {
  const t = clock.time % 1;
  return t > 0.52 && t < 0.96;
}

export function daylight(clock) {
  // 1 at noon, 0 at midnight, smooth through dawn and dusk.
  const t = clock.time % 1;
  if (t < 0.5) return 0.55 + 0.45 * Math.sin((t / 0.5) * Math.PI);
  return 0.55 - 0.55 * Math.sin(((t - 0.5) / 0.5) * Math.PI);
}

export function dayNightCycle(clock, dt, seed) {
  const prev = clock.time % 1;
  clock.time += dt / DAY_SECONDS;
  const now = clock.time % 1;
  clock.day = 1 + Math.floor(clock.time);
  clock.cloudX = (clock.cloudX + dt * 6) % 1400;
  // Rain squalls: slow random walk toward a new target every few seconds.
  clock.rainTargetTimer = (clock.rainTargetTimer || 0) - dt;
  if (clock.rainTargetTimer <= 0) {
    clock.rainTargetTimer = rngRange(makeRng(seed + clock.day * 13 + ((now * 40) | 0)), 4, 11);
    const r = makeRng(seed + clock.day * 977 + ((now * 40) | 0))();
    clock.rainTarget = r < 0.3 ? rngRange(makeRng(seed + 5), 0.35, 0.8) : 0;
  }
  const step = clock.rainTarget > clock.rain ? dt * 0.25 : dt * 0.12;
  clock.rain += Math.sign(clock.rainTarget - clock.rain) * Math.min(Math.abs(clock.rainTarget - clock.rain), step);
  clock.fog = isNight(clock) ? Math.min(1, clock.fog + dt * 0.1) : Math.max(0, clock.fog - dt * 0.2);
  const crossedDawn = prev > 0.96 && now < 0.1;
  const crossedNight = prev < 0.52 && now >= 0.52;
  return { crossedDawn, crossedNight };
}

export function sunMoonAngle(clock) {
  // Dial angle for the HUD: sun across the top by day, moon by night.
  const t = clock.time % 1;
  return t * Math.PI * 2 - Math.PI / 2;
}
