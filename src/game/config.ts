export const WORLD_W = 2200;
export const WORLD_H = 1600;

export const BUDGET = {
  maxEnemies: 95,
  maxPlayerBullets: 420,
  maxEnemyBullets: 520,
  maxParticles: 360,
  maxPickups: 220,
  fixedStep: 1 / 60,
};

export const WITCH_STATS = {
  elaina: {
    name: '伊蕾娜',
    title: '灰之魔女',
    speed: 305,
    fireInterval: 0.25,
    damage: 14,
    specialCd: 6.5,
    color: '#f0b929',
    accent: '#b197fc',
  },
  frieren: {
    name: '芙莉莲',
    title: '葬送的芙莉莲',
    speed: 248,
    fireInterval: 0.36,
    damage: 28,
    specialCd: 8.0,
    color: '#5eead4',
    accent: '#38bdf8',
  },
} as const;

export const COLORS = {
  bg: 0x101318,
  gold: 0xd69900,
  goldBright: 0xf0b929,
  cyan: 0x5eead4,
  purple: 0xa855f7,
  danger: 0xef4444,
};

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/?$/, '/')}${path.replace(/^\//, '')}`;
}
