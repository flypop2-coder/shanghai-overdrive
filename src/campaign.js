import { cars } from './ui.js';

export const divisions = [
  '街头赛',
  '专业',
  '精英赛',
  '国赛',
  '世界锦标赛',
  '绝世战神',
  '胜天半子',
];
export const routeIds = [
  'north-suzhou',
  'bund-lujiazui',
  'xintiandi-jingan',
  'yuyuan-changle-huashan',
  'yanan-central',
  'outer-ring',
  'dishu-disney',
  'pudong-airport',
  'shanghai-circuit',
];
export const totalLevels = 252;

export function levelAt(tier, route, round = 0) {
  const rounds = tier + 1;
  const local = route * rounds + round + 1;
  return {
    tier,
    route,
    round,
    number: (9 * tier * rounds) / 2 + local,
    local,
    routeId: routeIds[route],
  };
}

export function levelByNumber(n) {
  if (!Number.isInteger(n) || n < 1 || n > totalLevels) return levelAt(0, 0);
  let tier = 0;
  let preceding = 0;
  while (n > preceding + 9 * (tier + 1)) {
    preceding += 9 * (tier + 1);
    tier++;
  }
  const index = n - preceding - 1;
  return levelAt(tier, Math.floor(index / (tier + 1)), index % (tier + 1));
}

// Each grid position receives a continuously rising straight-line cap, launch
// acceleration and corner speed. Upper classes also draw from faster stock cars.
export function campaignGrid(player, level) {
  const p = (level.number - 1) / (totalLevels - 1);
  const starters = cars
    .filter((c) => c.id !== player.id && !c.twoWheeler && !c.aircraft)
    .sort((a, b) => a.top - b.top);
  const first = Math.min(starters.length - 3, Math.floor(p * (starters.length - 2)));
  const low = Math.min(150, player.top * 0.79);
  return [
    player,
    ...starters.slice(first, first + 3).map((car, i) => ({
      ...car,
      rival: {
        speed: low * (0.92 + 0.04 * i) * (1 - p) + (345 + 12 * i) * p,
        acceleration:
          Math.min(5.4, ((player.accelTo ?? 100) / (3.6 * player.accel)) * 0.78) +
          i * 0.13 +
          7 * p,
        corner: 0.64 + 0.025 * i + 0.4 * p,
      },
    })),
  ];
}
