import { SpellProfile, SigilKind, SIGILS } from './runeEngine';
import { drawCastRune, drawSigilSymbol } from './runeDraw';
import { TrialMode } from './atelierLevels';
import { AtelierAudio } from './atelierAudio';

export const TRIAL_W = 960;
export const TRIAL_H = 600;

interface RuneCast { x: number; y: number; t: number; age: number; dur: number; delay: number; spell: SpellProfile; triggered: boolean; echoesLeft: number; echoT: number; powerScale: number; }
interface Proj { x: number; y: number; vx: number; vy: number; r: number; dmg: number; life: number; color: string; homing: number; pierce: number; enemy: boolean; kind: 'bolt' | 'beam' | 'lob' | 'ink'; hitIds: Set<number>; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number; grav?: number; type?: 'spark' | 'rain' | 'petal' | 'steam'; }
interface FloatText { x: number; y: number; text: string; color: string; life: number; }
interface RingWave { x: number; y: number; r: number; maxR: number; color: string; life: number; maxLife: number; }

interface TargetUnit {
  id: number; kind: 'crystal' | 'flame' | 'imp' | 'boss' | 'brazier' | 'bed';
  x: number; y: number; r: number; hp: number; maxHp: number; shield: number; maxShield: number;
  alive: boolean; lit?: boolean; water?: number; bloom?: boolean;
  bindT: number; slowT: number; burnT: number; flashT: number; baseY: number; t: number;
}

export interface TrialSnapshot {
  mode: TrialMode;
  elapsed: number;
  won: boolean;
  lost: boolean;
  casts: number;
  progressLabel: string;
  braziersLit: number;
  targetsLeft: number;
  bloomed: number;
  flamesLeft: number;
  bossHp: number;
  bossMaxHp: number;
  enemiesAlive: number;
  kills: number;
  totalDamage: number;
  playerHp: number;
  playerMaxHp: number;
  playerMp: number;
  playerMaxMp: number;
  infiniteMp: boolean;
  sandboxSub: string;
  skiff: { x: number; y: number; vx: number; vy: number; launched: boolean };
  spellName: string;
  spellPower: number;
  spellCastable: boolean;
  rank: string;
  crystalTargets: { x: number; y: number; hp: number }[];
}

export class AtelierTrialSim {
  mode: TrialMode;
  levelId: number;
  spell: SpellProfile;
  audio: AtelierAudio;
  time = 0;
  elapsed = 0;
  won = false;
  lost = false;
  wonAt = 0;
  casts = 0;
  infiniteMp = false;
  sandboxSub: 'swarm' | 'dummy' | 'crystals' = 'swarm';
  kills = 0;
  totalDamage = 0;
  dmgWindow = 0;
  dps = 0;

  units: TargetUnit[] = [];
  castRunes: RuneCast[] = [];
  projs: Proj[] = [];
  parts: Particle[] = [];
  texts: FloatText[] = [];
  waves: RingWave[] = [];

  player = { x: 120, y: 300, hp: 120, maxHp: 120, mp: 100, maxMp: 100, invulnT: 0 };
  keys = new Set<string>();
  skiff = { x: 125, y: 470, vx: 0, vy: 0, launched: false };
  trail: { x: number; y: number }[] = [];
  shake = 0;
  flashA = 0;
  flashCol = '#ffffff';
  private nextId = 1;
  private spawnT = 0;
  private bossShootT = 1.2;
  private bossRingT = 3.2;
  private impSpawnT = 6;
  private floorCvs: HTMLCanvasElement | null = null;
  private rainClouds: { x: number; y: number; r: number; t: number; spell: SpellProfile }[] = [];

  constructor(mode: TrialMode, levelId: number, spell: SpellProfile, audio: AtelierAudio) {
    this.mode = mode;
    this.levelId = levelId;
    this.spell = spell;
    this.audio = audio;
    this.reset();
  }

  setSpell(spell: SpellProfile) { this.spell = spell; }

  private makeUnit(kind: TargetUnit['kind'], x: number, y: number, hp: number, r: number): TargetUnit {
    return { id: this.nextId++, kind, x, y, r, hp, maxHp: hp, shield: 0, maxShield: 0, alive: true, bindT: 0, slowT: 0, burnT: 0, flashT: 0, baseY: y, t: Math.random() * 10 };
  }

  reset() {
    this.elapsed = 0; this.won = false; this.lost = false; this.wonAt = 0; this.casts = 0;
    this.kills = 0; this.totalDamage = 0; this.dps = 0; this.dmgWindow = 0;
    this.units = []; this.castRunes = []; this.projs = []; this.parts = []; this.texts = []; this.waves = [];
    this.rainClouds = []; this.trail = [];
    this.player = { x: 120, y: 300, hp: 120, maxHp: 120, mp: 100, maxMp: 100, invulnT: 0 };
    this.skiff = { x: 125, y: 470, vx: 0, vy: 0, launched: false };
    this.bossShootT = 1.3; this.bossRingT = 3.4; this.impSpawnT = 6.5; this.spawnT = 0.2;

    if (this.mode === 'ignite') {
      this.units.push(this.makeUnit('brazier', 640, 175, 1, 30));
      this.units.push(this.makeUnit('brazier', 645, 425, 1, 30));
      this.units.push(this.makeUnit('brazier', 830, 300, 1, 30));
    } else if (this.mode === 'shoot') {
      const ys = [105, 202, 300, 398, 495];
      ys.forEach((y, i) => this.units.push(this.makeUnit('crystal', i % 2 === 0 ? 795 : 845, y, 110, 28)));
    } else if (this.mode === 'crystal') {
      const pos = [[700, 125], [765, 300], [700, 475], [530, 300]];
      for (const [x, y] of pos) {
        const u = this.makeUnit('crystal', x!, y!, 290, 34);
        u.shield = 130; u.maxShield = 130;
        this.units.push(u);
      }
    } else if (this.mode === 'rain') {
      const fx = [210, 340, 475, 610, 745, 875];
      fx.forEach((x, i) => this.units.push(this.makeUnit('flame', x, i % 2 === 0 ? 165 : 205, 120, 26)));
      const bx = [235, 370, 505, 640, 775, 890];
      bx.forEach((x, i) => { const u = this.makeUnit('bed', x, i % 2 === 0 ? 445 : 485, 1, 28); u.water = 0; u.bloom = false; this.units.push(u); });
    } else if (this.mode === 'boss') {
      const b = this.makeUnit('boss', 720, 300, 4800, 62);
      this.units.push(b);
      this.spawnImp(810, 180); this.spawnImp(810, 420);
    } else if (this.mode === 'sandbox') {
      this.infiniteMp = true;
      this.setupSandboxSub();
    }
  }

  setSandboxSub(sub: 'swarm' | 'dummy' | 'crystals') {
    this.sandboxSub = sub;
    if (this.mode !== 'sandbox') return;
    this.units = []; this.projs = []; this.castRunes = []; this.rainClouds = [];
    this.won = false; this.lost = false; this.elapsed = 0; this.totalDamage = 0; this.dps = 0;
    this.player.hp = this.player.maxHp; this.player.x = 120; this.player.y = 300;
    this.spawnT = 0.1; this.impSpawnT = 4;
    this.setupSandboxSub();
  }

  private setupSandboxSub() {
    if (this.sandboxSub === 'dummy') {
      const b = this.makeUnit('boss', 720, 300, 999999, 62);
      this.units.push(b);
    } else if (this.sandboxSub === 'crystals') {
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const u = this.makeUnit('crystal', 540 + c * 140, 170 + r * 250, 200, 30);
        u.shield = 60; u.maxShield = 60;
        this.units.push(u);
      }
    }
  }

  private spawnImp(x: number, y: number) {
    this.units.push(this.makeUnit('imp', Math.max(60, Math.min(TRIAL_W - 60, x)), Math.max(60, Math.min(TRIAL_H - 60, y)), this.mode === 'sandbox' ? 85 : 95, 22));
  }

  launchSkiff() {
    if (this.mode !== 'fly') return;
    if (!this.skiff.launched) {
      this.skiff.launched = true;
      this.skiff.vx = 40;
      this.audio.cast('wind');
    }
  }

  // Cast the drawn rune at world coordinates (click). Returns false if blocked (cooldown, MP or not ready).
  castAt(x: number, y: number): boolean {
    if (this.won || this.lost || !this.spell.castable) {
      if (!this.spell.castable) this.text(this.player.x, this.player.y - 45, '法阵未激活（请先闭合外环）', '#fca5a5');
      return false;
    }
    x = Math.max(35, Math.min(TRIAL_W - 35, x));
    y = Math.max(35, Math.min(TRIAL_H - 35, y));

    if (this.mode === 'fly') {
      // Air-boost ink during flight! Pushes skiff toward click direction
      if (!this.skiff.launched) {
        this.launchSkiff();
        return true;
      }
      const dx = x - this.skiff.x, dy = y - this.skiff.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      this.skiff.vx += (dx / d) * 190;
      this.skiff.vy += (dy / d) * 190;
      this.audio.cast(this.spell.sigil?.kind || 'wind');
      this.waves.push({ x: this.skiff.x, y: this.skiff.y, r: 8, maxR: 90, color: this.spell.elemColor, life: 0.45, maxLife: 0.45 });
      this.burstParticles(this.skiff.x, this.skiff.y, 14, this.spell.elemColor, 160);
      this.text(this.skiff.x, this.skiff.y - 35, '空中补墨推进！', this.spell.elemColor);
      return true;
    }

    const cost = 18;
    if (!this.infiniteMp && this.player.mp < cost) {
      this.text(this.player.x, this.player.y - 40, '墨水魔力回复中…', '#93c5fd');
      return false;
    }
    if (!this.infiniteMp) this.player.mp = Math.max(0, this.player.mp - cost);
    this.casts++;
    this.player.mp = this.player.mp; // explicit

    const delay = this.spell.delayCharge > 0 ? 0.75 + this.spell.delayCharge * 0.28 : 0.2;
    const dur = 0.24;
    this.castRunes.push({
      x, y, t: 0, age: 0, dur, delay, spell: this.spell, triggered: false,
      echoesLeft: this.spell.delayCharge > 0 ? 0 : this.spell.repeatWaves - 1,
      echoT: 0.36, powerScale: 1,
    });

    if (this.spell.cleanse) {
      let cleared = 0;
      for (const p of this.projs) {
        if (p.enemy && Math.hypot(p.x - x, p.y - y) < Math.max(200, this.spell.effectRadius * 2)) { p.life = 0; cleared++; }
      }
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 18);
      this.waves.push({ x, y, r: 10, maxR: 240, color: '#fde047', life: 0.6, maxLife: 0.6 });
      this.text(x, y - 30, `净化解封！消弹 ${cleared} · 生命 +18`, '#fde047');
    }

    // Rain mode creates persistent rain clouds instead of raw blasts
    if (this.mode === 'rain') {
      this.audio.cast('water');
      this.rainClouds.push({ x, y, r: Math.max(135, this.spell.effectRadius * 1.15), t: 4.5 + this.spell.homing * 0.4, spell: this.spell });
      this.waves.push({ x, y, r: 10, maxR: Math.max(135, this.spell.effectRadius * 1.15), color: '#38bdf8', life: 0.5, maxLife: 0.5 });
      // Also instant burst on flames in small area
      for (const u of this.units) {
        if (u.kind === 'flame' && u.alive && Math.hypot(u.x - x, u.y - y) < this.spell.effectRadius + u.r) {
          u.hp -= this.spell.power * 0.6;
          this.spawnTextDmg(u.x, u.y - 30, this.spell.power * 0.6, '#38bdf8');
          if (u.hp <= 0) this.extinguish(u);
        }
      }
      return true;
    }

    this.audio.cast(this.spell.sigil ? this.spell.sigil.kind : 'light');
    if (this.spell.delayCharge > 0) this.text(x, y - 35, '蓄能星爆预备…', '#fde047');
    return true;
  }

  private triggerRune(rc: RuneCast, powerScale: number) {
    const s = rc.spell;
    const sig = s.sigil ? s.sigil.kind : null;
    const x = rc.x, y = rc.y;
    const R = Math.max(80, s.effectRadius);

    // Area effect damage around rune
    const aoeScale = s.delayCharge > 0 ? 1.15 : (s.beamCount > 0 && s.burstCount === 0 ? 0.65 : 0.85);
    for (const u of this.units) {
      if (!u.alive || u.kind === 'brazier' || u.kind === 'bed') continue;
      const d = Math.hypot(u.x - x, u.y - y);
      if (d < R + u.r) {
        this.dealDamage(u, s.power * powerScale * aoeScale, sig);
        if (s.bindSeconds > 0 && u.alive) u.bindT = Math.max(u.bindT, s.bindSeconds * (u.kind === 'boss' ? 0.5 : 1));
        if (sig === 'water') u.slowT = Math.max(u.slowT, 2.5);
        if (sig === 'fire') u.burnT = Math.max(u.burnT, 2.5);
      }
      // Repulsion shockwave pushes outward
      if (s.repulseCount > 0 && u.alive && u.kind !== 'boss' && d < R * 1.5 && d > 1) {
        const push = 85 * Math.min(3, s.repulseCount);
        u.x += ((u.x - x) / d) * push;
        u.y += ((u.y - y) / d) * push;
      }
    }

    // Brazier ignition (level 1)
    for (const u of this.units) {
      if (u.kind === 'brazier' && !u.lit && u.alive) {
        if (Math.hypot(u.x - x, u.y - y) < R + 48 || (sig === 'fire' && Math.hypot(u.x - x, u.y - y) < R + 70)) {
          u.lit = true;
          this.burstParticles(u.x, u.y - 20, 34, '#fb923c', 240);
          this.waves.push({ x: u.x, y: u.y - 15, r: 10, maxR: 120, color: '#fbbf24', life: 0.6, maxLife: 0.6 });
          this.text(u.x, u.y - 55, '圣火点燃！', '#fde047');
          this.audio.place();
        }
      }
    }

    // Vortex field from attract sign
    if (s.vortexCount > 0) {
      this.waves.push({ x, y, r: R * 1.4, maxR: 20, color: '#c084fc', life: 2.8, maxLife: 2.8 });
      for (const u of this.units) {
        if (!u.alive || u.kind === 'brazier' || u.kind === 'bed' || u.kind === 'crystal') continue;
        const d = Math.hypot(u.x - x, u.y - y);
        if (d < R * 2.2 && u.kind !== 'boss') {
          const pull = 55 * s.vortexCount;
          u.x += ((x - u.x) / Math.max(1, d)) * pull;
          u.y += ((y - u.y) / Math.max(1, d)) * pull;
        }
      }
    }

    // Repulsion visual ring
    if (s.repulseCount > 0) {
      this.waves.push({ x, y, r: 15, maxR: R * 1.8, color: '#f9a8d4', life: 0.5, maxLife: 0.5 });
      this.burstParticles(x, y, 26, '#f9a8d4', 300);
    }

    // Projectiles
    const dmgBase = s.power * powerScale;
    const speedBase = 680 * s.speedMult * (s.focusBolt ? 1.4 : 1);
    const pierce = Math.max(1, (s.beamCount > 0 || s.focusBolt ? 8 : 1) + s.pierceBonus);

    // Beam/column lances shoot outward from rune along direction from player caster (or skiff) through click
    const nearest = this.findNearestEnemy(x, y);
    const originX = this.mode === 'ignite' ? x : (this.mode === 'boss' || this.mode === 'sandbox' ? this.player.x : x);
    const originY = this.mode === 'ignite' ? y : (this.mode === 'boss' || this.mode === 'sandbox' ? this.player.y : y);
    // Column lances aim from rune toward the nearest enemy (or straight right if no enemy in range)
    let dirAng = nearest && Math.hypot(nearest.x - x, nearest.y - y) < 820
      ? Math.atan2(nearest.y - y, nearest.x - x)
      : Math.atan2(y - originY, x - originX);
    if (s.beamCount > 0 || s.focusBolt) {
      const n = s.focusBolt ? 1 : Math.min(7, Math.max(1, s.beamCount));
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2) * (s.focusBolt ? 0 : 0.11);
        const a = (s.delayCharge > 0 ? Math.atan2(y - originY, x - originX) : dirAng) + off;
        // Spawn beam slightly outside click so clicking directly on a target still shoots along its axis; also add backward-coverage via longer life
        this.projs.push({
          x: s.delayCharge > 0 ? x : x + Math.cos(a) * 8,
          y: s.delayCharge > 0 ? y : y + Math.sin(a) * 8,
          vx: Math.cos(a) * speedBase * 1.45, vy: Math.sin(a) * speedBase * 1.45,
          r: (s.focusBolt ? 26 : 15) * Math.sqrt(s.sizeScale), dmg: dmgBase * (s.focusBolt ? 1.5 : 0.95), life: (s.range / (speedBase * 1.45)) + 0.15,
          color: s.elemColor, homing: 0, pierce, enemy: false, kind: 'beam', hitIds: new Set(),
        });
      }
    }

    // Radial burst dispersion
    if (s.burstCount > 0) {
      for (let i = 0; i < s.burstCount; i++) {
        const a = (i / s.burstCount) * Math.PI * 2 + this.time * 0.7;
        this.projs.push({
          x, y, vx: Math.cos(a) * speedBase * 0.72, vy: Math.sin(a) * speedBase * 0.72,
          r: 10 * Math.sqrt(s.sizeScale), dmg: dmgBase * 0.62, life: 1.4,
          color: s.elemColor, homing: s.homing * 0.5, pierce: Math.max(1, s.pierceBonus + 1), enemy: false, kind: 'bolt', hitIds: new Set(),
        });
      }
    }

    // Default homing elemental bolts toward enemies (unless pure beams already cover or pure explosion)
    if (s.burstCount === 0 && s.beamCount === 0 && !s.pureRingExplosion) {
      const boltNum = s.focusBolt ? 1 : 3;
      for (let i = 0; i < boltNum; i++) {
        const target = this.findNearestEnemy(x, y);
        const baseA = target ? Math.atan2(target.y - y, target.x - x) : Math.atan2(y - originY, x - originX);
        const a = baseA + (i - (boltNum - 1) / 2) * 0.28;
        this.projs.push({
          x, y, vx: Math.cos(a) * speedBase * (s.heavyLob ? 0.45 : 0.85), vy: Math.sin(a) * speedBase * (s.heavyLob ? 0.45 : 0.85) - (s.heavyLob ? 180 : 0),
          r: (s.heavyLob ? 18 : 12) * Math.sqrt(s.sizeScale), dmg: dmgBase * (s.heavyLob ? 1.25 : 0.72), life: s.heavyLob ? 0.85 : 2.2,
          color: s.elemColor, homing: s.heavyLob ? 0 : (s.homing || 3.5), pierce: 1 + s.pierceBonus, enemy: false, kind: s.heavyLob ? 'lob' : 'bolt', hitIds: new Set(),
        });
      }
    }

    // Pure ring explosion!
    if (s.pureRingExplosion) {
      this.audio.explode();
      this.shake = Math.max(this.shake, 18);
      this.flashCol = '#e879f9'; this.flashA = 0.4;
      this.waves.push({ x, y, r: 10, maxR: R * 1.7, color: '#e879f9', life: 0.65, maxLife: 0.65 });
      this.burstParticles(x, y, 55, '#e879f9', 420);
      this.burstParticles(x, y, 35, '#fde047', 340);
      this.text(x, y - 55, '空环暴走大爆裂！', '#f5d0fe');
      for (const u of this.units) {
        if (u.alive && u.kind !== 'brazier' && u.kind !== 'bed' && Math.hypot(u.x - x, u.y - y) < R * 1.6 + u.r) {
          this.dealDamage(u, s.power * powerScale * 1.5, null);
        }
      }
    } else {
      // Standard visual burst & sparks
      this.waves.push({ x, y, r: 10, maxR: R, color: s.elemColor, life: 0.45, maxLife: 0.45 });
      this.burstParticles(x, y, 20, s.elemColor, 240);
      this.shake = Math.max(this.shake, 4);
    }
  }

  private findNearestEnemy(x: number, y: number): TargetUnit | null {
    let best: TargetUnit | null = null, bd = Infinity;
    for (const u of this.units) {
      if (!u.alive || u.kind === 'brazier' || u.kind === 'bed') continue;
      const d = Math.hypot(u.x - x, u.y - y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  private dealDamage(u: TargetUnit, amount: number, elem: SigilKind | null) {
    if (!u.alive) return;
    let dmg = amount;
    if (u.shield > 0) {
      if (elem === 'light') dmg *= 2.0; // light counters magic crystal shields!
      const toShield = Math.min(u.shield, dmg);
      u.shield -= toShield;
      dmg -= toShield * 0.7;
      if (elem === 'light') dmg += toShield * 0.4; // light pierces partially into hull too
    }
    u.hp -= dmg;
    u.flashT = 0.12;
    this.totalDamage += Math.max(0, dmg);
    this.dmgWindow += Math.max(0, dmg);
    this.spawnTextDmg(u.x + (Math.random() - 0.5) * 24, u.y - u.r - 8, dmg, elem === 'light' && u.shield > 0 ? '#fde047' : '#ffffff');
    this.burstParticles(u.x, u.y, 5, u.shield > 0 ? '#fde047' : this.spell.elemColor, 150);
    if (Math.random() < 0.35) this.audio.hit();
    if (u.hp <= 0) {
      u.hp = 0; u.alive = false;
      this.burstParticles(u.x, u.y, 24, u.kind === 'crystal' ? '#7dd3fc' : '#c084fc', 260);
      this.waves.push({ x: u.x, y: u.y, r: 8, maxR: u.r * 2.6, color: '#ffffff', life: 0.4, maxLife: 0.4 });
      if (u.kind !== 'boss') this.kills++;
      if (u.kind === 'boss') {
        if (this.mode === 'boss') this.audio.win();
        else if (this.mode === 'sandbox' && this.sandboxSub === 'dummy') {
          // DPS dummy revives after 1.2s
          u.alive = true; u.hp = u.maxHp = 999999; u.x = 720; u.y = 300;
        }
      }
    }
  }

  private extinguish(u: TargetUnit) {
    if (!u.alive) return;
    u.alive = false; u.hp = 0;
    for (let i = 0; i < 20; i++) {
      this.parts.push({ x: u.x + (Math.random() - 0.5) * 26, y: u.y - Math.random() * 20, vx: (Math.random() - 0.5) * 30, vy: -50 - Math.random() * 60, life: 1.2, maxLife: 1.2, color: '#e0f2fe', size: 12 + Math.random() * 10, type: 'steam' });
    }
    this.text(u.x, u.y - 40, '熄灭！', '#7dd3fc');
  }

  private spawnTextDmg(x: number, y: number, dmg: number, color: string) {
    this.text(x, y, `${Math.round(dmg)}`, color);
  }
  private text(x: number, y: number, text: string, color: string) {
    if (this.texts.length > 60) this.texts.shift();
    this.texts.push({ x, y, text, color, life: 0.9 });
  }
  private burstParticles(x: number, y: number, n: number, color: string, speed: number) {
    for (let i = 0; i < n; i++) {
      if (this.parts.length > 650) break;
      const a = Math.random() * Math.PI * 2, v = (0.25 + Math.random() * 0.75) * speed;
      const life = 0.35 + Math.random() * 0.45;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, color, size: 2.5 + Math.random() * 3.5, type: 'spark' });
    }
  }

  step(dt: number) {
    this.time += dt;
    if (this.won || this.lost) {
      // Keep ambient particles animating on victory screen
      this.stepParticles(dt);
      return;
    }
    this.elapsed += dt;
    this.shake = Math.max(0, this.shake - dt * 30);
    this.flashA = Math.max(0, this.flashA - dt * 1.4);
    this.player.invulnT = Math.max(0, this.player.invulnT - dt);
    if (!this.infiniteMp) this.player.mp = Math.min(this.player.maxMp, this.player.mp + 26 * dt);

    // DPS meter window
    this.dmgWindow = this.dmgWindow * Math.pow(0.2, dt);
    this.dps = Math.round(this.dmgWindow * 3);

    // Player WASD movement in left portion of field
    let mx = 0, my = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (mx || my) {
      const l = Math.hypot(mx, my);
      this.player.x = Math.max(45, Math.min(TRIAL_W * 0.55, this.player.x + (mx / l) * 240 * dt));
      this.player.y = Math.max(55, Math.min(TRIAL_H - 45, this.player.y + (my / l) * 240 * dt));
    }

    // Cast runes lifecycle
    for (let i = this.castRunes.length - 1; i >= 0; i--) {
      const rc = this.castRunes[i]; if (!rc) continue;
      rc.age += dt;
      if (!rc.triggered && rc.age >= rc.delay) {
        rc.triggered = true;
        this.triggerRune(rc, rc.powerScale);
        this.audio.cast(rc.spell.sigil ? rc.spell.sigil.kind : 'light');
      }
      if (rc.triggered && rc.echoesLeft > 0) {
        rc.echoT -= dt;
        if (rc.echoT <= 0) {
          rc.echoesLeft--;
          rc.echoT = 0.36;
          this.triggerRune(rc, 0.85);
          this.audio.cast(rc.spell.sigil ? rc.spell.sigil.kind : 'light');
        }
      }
      if (rc.age > rc.delay + 0.55 && rc.echoesLeft <= 0) this.castRunes.splice(i, 1);
    }

    // Projectiles
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]; if (!p) continue;
      p.life -= dt;
      if (p.life <= 0) {
        if (p.kind === 'lob' && !p.enemy) {
          // Heavy lob explodes on landing!
          const R = this.spell.effectRadius * 1.3;
          this.waves.push({ x: p.x, y: p.y, r: 10, maxR: R, color: p.color, life: 0.5, maxLife: 0.5 });
          this.burstParticles(p.x, p.y, 26, p.color, 260);
          for (const u of this.units) {
            if (u.alive && u.kind !== 'brazier' && u.kind !== 'bed' && Math.hypot(u.x - p.x, u.y - p.y) < R + u.r) this.dealDamage(u, p.dmg * 1.3, this.spell.sigil?.kind || null);
          }
        }
        this.projs.splice(i, 1); continue;
      }
      if (p.homing > 0 && !p.enemy) {
        const t = this.findNearestEnemy(p.x, p.y);
        if (t) {
          const want = Math.atan2(t.y - p.y, t.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const na = cur + diff * Math.min(1, p.homing * dt);
          const spd = Math.hypot(p.vx, p.vy);
          p.vx = Math.cos(na) * spd; p.vy = Math.sin(na) * spd;
        }
      }
      if (p.kind === 'lob') p.vy += 420 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (Math.random() < 0.6) {
        this.parts.push({ x: p.x, y: p.y, vx: -p.vx * 0.05, vy: -p.vy * 0.05, life: 0.25, maxLife: 0.25, color: p.color, size: p.r * 0.45, type: 'spark' });
      }
      if (p.x < -60 || p.x > TRIAL_W + 60 || p.y < -60 || p.y > TRIAL_H + 60) { this.projs.splice(i, 1); continue; }

      if (p.enemy) {
        // Ink bullet vs caster player
        if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < p.r + 18) {
          this.projs.splice(i, 1);
          this.hurtPlayer(10);
          continue;
        }
      } else {
        let dead = false;
        for (const u of this.units) {
          if (!u.alive || u.kind === 'brazier' || u.kind === 'bed' || p.hitIds.has(u.id)) continue;
          if (Math.hypot(u.x - p.x, u.y - p.y) < u.r + p.r) {
            p.hitIds.add(u.id);
            this.dealDamage(u, p.dmg, this.spell.sigil?.kind || null);
            if (p.kind === 'lob') { p.life = 0; break; }
            p.pierce--;
            if (p.pierce <= 0) { dead = true; break; }
          }
        }
        if (dead) { this.projs.splice(i, 1); continue; }
      }
    }

    // Units update
    for (const u of this.units) {
      u.t += dt;
      u.flashT = Math.max(0, u.flashT - dt);
      u.bindT = Math.max(0, u.bindT - dt);
      u.slowT = Math.max(0, u.slowT - dt);
      if (u.burnT > 0 && u.alive) {
        u.burnT -= dt;
        u.hp -= 22 * dt;
        if (Math.random() < 0.2) this.burstParticles(u.x, u.y - 10, 1, '#fb923c', 50);
        if (u.hp <= 0) { u.hp = 0; u.alive = false; }
      }
      if (!u.alive) continue;

      if (u.kind === 'crystal' && this.mode === 'crystal') {
        // Slow float bob
        u.y = u.baseY + Math.sin(u.t * 1.5) * 14;
      } else if (u.kind === 'imp') {
        const dx = this.player.x - u.x, dy = this.player.y - u.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        if (u.bindT <= 0) {
          const spd = 72 * (u.slowT > 0 ? 0.4 : 1);
          u.x += (dx / d) * spd * dt; u.y += (dy / d) * spd * dt;
        }
        if (d < u.r + 20) { this.hurtPlayer(13); u.x -= (dx / d) * 40; }
      } else if (u.kind === 'boss' && !(this.mode === 'sandbox' && this.sandboxSub === 'dummy')) {
        if (u.bindT <= 0) {
          u.y = 300 + Math.sin(u.t * 0.85) * 115;
          u.x += Math.sin(u.t * 0.5) * 20 * dt;
          u.x = Math.max(520, Math.min(860, u.x));
        }
        // Boss attacks
        this.bossShootT -= dt;
        if (this.bossShootT <= 0 && u.bindT <= 0.2) {
          this.bossShootT = 1.45;
          const base = Math.atan2(this.player.y - u.y, this.player.x - u.x);
          for (let k = -1; k <= 1; k++) {
            this.projs.push({ x: u.x - 20, y: u.y, vx: Math.cos(base + k * 0.2) * 245, vy: Math.sin(base + k * 0.2) * 245, r: 12, dmg: 10, life: 5, color: '#e879f9', homing: 0, pierce: 1, enemy: true, kind: 'ink', hitIds: new Set() });
          }
        }
        this.bossRingT -= dt;
        if (this.bossRingT <= 0 && u.bindT <= 0.2) {
          this.bossRingT = 4.4;
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2 + this.time;
            this.projs.push({ x: u.x, y: u.y, vx: Math.cos(a) * 180, vy: Math.sin(a) * 180, r: 10, dmg: 9, life: 5, color: '#a855f7', homing: 0, pierce: 1, enemy: true, kind: 'ink', hitIds: new Set() });
          }
        }
      }
    }

    // Sandbox / boss spawner
    if (this.mode === 'boss') {
      this.impSpawnT -= dt;
      if (this.impSpawnT <= 0) {
        this.impSpawnT = 7.5;
        const aliveImps = this.units.filter((u) => u.alive && u.kind === 'imp').length;
        if (aliveImps < 6) { this.spawnImp(860, 120); this.spawnImp(860, 480); }
      }
    } else if (this.mode === 'sandbox' && this.sandboxSub === 'swarm') {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = 0.75;
        const aliveImps = this.units.filter((u) => u.alive && u.kind === 'imp').length;
        if (aliveImps < 26) {
          this.spawnImp(TRIAL_W - 40, 70 + Math.random() * (TRIAL_H - 140));
          if (Math.random() < 0.5) this.spawnImp(500 + Math.random() * 360, 50);
        }
      }
    }

    // Rain clouds & rain particles
    for (let i = this.rainClouds.length - 1; i >= 0; i--) {
      const c = this.rainClouds[i]; if (!c) continue;
      c.t -= dt;
      // Rain drops
      for (let k = 0; k < 4; k++) {
        if (this.parts.length > 700) break;
        const rx = c.x + (Math.random() - 0.5) * c.r * 1.8;
        this.parts.push({ x: rx, y: c.y - 35 + Math.random() * 25, vx: -15, vy: 420 + Math.random() * 90, life: 0.9, maxLife: 0.9, color: '#7dd3fc', size: 2, type: 'rain' });
      }
      // Wet beds & douse flames
      for (const u of this.units) {
        if (Math.hypot(u.x - c.x, u.y - c.y) < c.r + u.r) {
          if (u.kind === 'flame' && u.alive) {
            u.hp -= (34 + this.spell.power * 0.22) * dt;
            if (u.hp <= 0) this.extinguish(u);
          } else if (u.kind === 'bed' && !u.bloom) {
            u.water = (u.water || 0) + dt;
            if ((u.water || 0) >= 1.5) {
              u.bloom = true;
              this.audio.place();
              this.burstParticles(u.x, u.y, 18, '#bef264', 110);
              for (let p = 0; p < 8; p++) {
                const a = (p / 8) * Math.PI * 2;
                this.parts.push({ x: u.x, y: u.y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 40, life: 1.4, maxLife: 1.4, color: '#fde047', size: 4, type: 'petal' });
              }
              this.text(u.x, u.y - 36, '花田绽放 ✿', '#bef264');
            }
          }
        }
      }
      if (c.t <= 0) this.rainClouds.splice(i, 1);
    }

    // Flight physics (Skysoaring seal)
    if (this.mode === 'fly' && this.skiff.launched) {
      const g = 155;
      const liftNet = this.spell.flightLift * 0.43;
      let ax = this.spell.flightThrustX * 0.65;
      let ay = g - liftNet + this.spell.flightThrustY * 0.65;
      // Slight innate wind assistance to the right so craft drifts forward gently
      ax += 32;
      this.skiff.vx += ax * dt;
      this.skiff.vy += ay * dt;
      const drag = Math.max(0, 1 - 0.38 * dt);
      this.skiff.vx *= drag; this.skiff.vy *= drag;
      this.skiff.x += this.skiff.vx * dt;
      this.skiff.y += this.skiff.vy * dt;
      this.trail.push({ x: this.skiff.x, y: this.skiff.y });
      if (this.trail.length > 50) this.trail.shift();
      if (Math.random() < 0.7) {
        this.parts.push({ x: this.skiff.x - 14, y: this.skiff.y + 8, vx: -60 - Math.random() * 40, vy: (Math.random() - 0.5) * 30, life: 0.45, maxLife: 0.45, color: this.spell.elemColor, size: 3.5, type: 'spark' });
      }
      // Herb pickup
      const hx = 775, hy = 165;
      if (Math.hypot(this.skiff.x - hx, this.skiff.y - hy) < 64) {
        this.winLevel();
        return;
      }
      // Boulder obstacle bounce (gentle deflection rather than hard fail)
      const bx = 440, by = 385 + Math.sin(this.time * 1.3) * 28;
      const bd = Math.hypot(this.skiff.x - bx, this.skiff.y - by);
      if (bd < 42 + 24) {
        const nx = (this.skiff.x - bx) / Math.max(1, bd), ny = (this.skiff.y - by) / Math.max(1, bd);
        this.skiff.x = bx + nx * 68; this.skiff.y = by + ny * 68;
        this.skiff.vx = Math.abs(this.skiff.vx) * 0.5 + 40; this.skiff.vy = ny * 120;
        this.burstParticles(bx, by, 10, '#94a3b8', 120);
      }
      // Fall out of chasm
      if (this.skiff.y > TRIAL_H + 40 || this.skiff.x < -40 || this.skiff.x > TRIAL_W + 60) {
        this.lost = true;
        this.audio.error();
      }
    }

    this.stepParticles(dt);
    this.checkWin();
  }

  private hurtPlayer(amount: number) {
    if (this.player.invulnT > 0 || this.won || this.lost) return;
    this.player.hp = Math.max(0, this.player.hp - amount);
    this.player.invulnT = 0.45;
    this.flashCol = '#ef4444'; this.flashA = 0.22;
    this.shake = 7;
    this.audio.hit();
    if (this.player.hp <= 0) {
      this.lost = true;
      this.audio.error();
    }
  }

  private stepParticles(dt: number) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; if (!p) continue;
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      if (p.type === 'rain') {
        if (p.y > TRIAL_H - 30) { p.life = 0; continue; }
      } else {
        p.vx *= 0.95; p.vy *= 0.95;
        if (p.type === 'steam') p.vy -= 20 * dt;
        else p.vy += 60 * dt;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i]; if (!t) continue;
      t.life -= dt; t.y -= 34 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i]; if (!w) continue;
      w.life -= dt;
      const p = 1 - Math.max(0, w.life) / w.maxLife;
      w.r = w.maxR * (w.life > 1 ? (1 - p * 0.85) : Math.sqrt(Math.max(0, p)));
      if (w.life <= 0) this.waves.splice(i, 1);
    }
  }

  private checkWin() {
    if (this.won || this.lost) return;
    if (this.mode === 'ignite') {
      const lit = this.units.filter((u) => u.kind === 'brazier' && u.lit).length;
      if (lit >= 2) this.winLevel();
    } else if (this.mode === 'shoot' || this.mode === 'crystal') {
      const left = this.units.filter((u) => u.kind === 'crystal' && u.alive).length;
      if (left === 0) this.winLevel();
    } else if (this.mode === 'rain') {
      const flames = this.units.filter((u) => u.kind === 'flame' && u.alive).length;
      const blooms = this.units.filter((u) => u.kind === 'bed' && u.bloom).length;
      if (flames === 0 && blooms >= 4) this.winLevel();
    } else if (this.mode === 'boss') {
      const boss = this.units.find((u) => u.kind === 'boss');
      if (boss && !boss.alive) this.winLevel();
    }
  }

  private winLevel() {
    this.won = true; this.wonAt = this.elapsed;
    this.projs = this.projs.filter((p) => !p.enemy);
    this.audio.win();
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * TRIAL_W, y = -20 - Math.random() * 200;
      this.parts.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: 70 + Math.random() * 90, life: 3.5, maxLife: 3.5, color: ['#fde047', '#5eead4', '#f0abfc', '#93c5fd'][i % 4] || '#fde047', size: 5 + Math.random() * 4, type: 'petal' });
    }
  }

  getRank(): string {
    if (!this.won) return '—';
    if (this.mode === 'ignite') return this.units.filter((u) => u.kind === 'brazier' && u.lit).length >= 3 ? 'S' : 'A';
    if (this.mode === 'shoot') return this.casts <= 7 && this.elapsed < 28 ? 'S' : this.casts <= 13 ? 'A' : 'B';
    if (this.mode === 'crystal') return this.elapsed < 26 ? 'S' : this.elapsed < 45 ? 'A' : 'B';
    if (this.mode === 'fly') return this.elapsed < 6 ? 'S' : this.elapsed < 10 ? 'A' : 'B';
    if (this.mode === 'rain') {
      const blooms = this.units.filter((u) => u.kind === 'bed' && u.bloom).length;
      return blooms >= 6 ? 'S' : 'A';
    }
    if (this.mode === 'boss') return this.player.hp >= 80 && this.elapsed < 65 ? 'S' : this.player.hp >= 40 ? 'A' : 'B';
    return 'S';
  }

  getState(): TrialSnapshot {
    const lit = this.units.filter((u) => u.kind === 'brazier' && u.lit).length;
    const targetsLeft = this.units.filter((u) => u.kind === 'crystal' && u.alive).length;
    const bloomed = this.units.filter((u) => u.kind === 'bed' && u.bloom).length;
    const flamesLeft = this.units.filter((u) => u.kind === 'flame' && u.alive).length;
    const boss = this.units.find((u) => u.kind === 'boss');
    const enemiesAlive = this.units.filter((u) => u.alive && (u.kind === 'imp' || u.kind === 'boss')).length;
    let progressLabel = '';
    if (this.mode === 'ignite') progressLabel = `圣火盆已点燃：${lit} / 3（2 座过关，3 座全亮评 S）`;
    else if (this.mode === 'shoot') progressLabel = `水晶靶剩余：${targetsLeft} / 5 · 已施法 ${this.casts} 次`;
    else if (this.mode === 'crystal') progressLabel = `重装魔晶剩余：${targetsLeft} / 4 · 用时 ${this.elapsed.toFixed(1)}s（光系克制护盾）`;
    else if (this.mode === 'fly') progressLabel = this.skiff.launched ? `飞行中 · 点击画面任意处朝该方向补墨推进！` : '点击「释放光之信使」或画面启动飞行（也可提前点击空中预演路线）';
    else if (this.mode === 'rain') progressLabel = `魔火剩余 ${flamesLeft} / 6 · 苗床绽放 ${bloomed} / 6（需全灭火 + ≥4 块开花）`;
    else if (this.mode === 'boss') progressLabel = `魔墨巨像 HP：${boss ? Math.ceil(boss.hp) : 0} / ${boss ? boss.maxHp : 0} · A/D 左右移动闪避墨弹`;
    else progressLabel = this.sandboxSub === 'swarm' ? `墨灵潮涌 · 累计击杀 ${this.kills}` : this.sandboxSub === 'dummy' ? `巨像 DPS 木桩 · 总伤害 ${Math.round(this.totalDamage)} · 实时 DPS ≈ ${this.dps}` : `魔晶矩阵 · 剩余 ${targetsLeft} 枚`;

    return {
      mode: this.mode, elapsed: this.elapsed, won: this.won, lost: this.lost, casts: this.casts,
      progressLabel, braziersLit: lit, targetsLeft, bloomed, flamesLeft,
      bossHp: boss && boss.maxHp < 50000 ? Math.max(0, Math.ceil(boss.hp)) : (boss ? 1 : 0),
      bossMaxHp: boss && boss.maxHp < 50000 ? boss.maxHp : 1,
      enemiesAlive, kills: this.kills, totalDamage: Math.round(this.totalDamage),
      playerHp: Math.round(this.player.hp), playerMaxHp: this.player.maxHp, playerMp: Math.round(this.player.mp), playerMaxMp: this.player.maxMp,
      infiniteMp: this.infiniteMp, sandboxSub: this.sandboxSub,
      skiff: { x: this.skiff.x, y: this.skiff.y, vx: this.skiff.vx, vy: this.skiff.vy, launched: this.skiff.launched },
      spellName: this.spell.name, spellPower: this.spell.power, spellCastable: this.spell.castable,
      rank: this.getRank(),
      crystalTargets: this.units.filter((u) => u.kind === 'crystal' && u.alive).map((u) => ({ x: u.x, y: u.y, hp: Math.ceil(u.hp) })),
    };
  }

  // ---------------- Canvas Rendering ----------------
  private ensureFloor() {
    if (this.floorCvs) return;
    const c = document.createElement('canvas');
    c.width = TRIAL_W; c.height = TRIAL_H;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, 0, TRIAL_H);
    g.addColorStop(0, '#0f1a33'); g.addColorStop(0.35, '#18274b'); g.addColorStop(1, '#10192e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, TRIAL_W, TRIAL_H);
    // Stone tiles
    for (let r = 0; r < 10; r++) {
      for (let col = -1; col < 14; col++) {
        const x = col * 76 + (r % 2) * 38, y = 60 + r * 56;
        ctx.fillStyle = (r + col) % 2 === 0 ? 'rgba(56, 78, 125, 0.16)' : 'rgba(30, 44, 78, 0.22)';
        ctx.fillRect(x + 2, y + 2, 72, 52);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)'; ctx.lineWidth = 1;
        ctx.strokeRect(x + 2, y + 2, 72, 52);
      }
    }
    // Giant faint background astrolabe
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.08)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(TRIAL_W / 2, TRIAL_H / 2, 230, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(TRIAL_W / 2, TRIAL_H / 2, 190, 0, Math.PI * 2); ctx.stroke();
    // Stars in sky strip
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.15 + (i % 5) * 0.08})`;
      ctx.fillRect((i * 137) % TRIAL_W, (i * 37) % 52, 2, 2);
    }
    this.floorCvs = c;
  }

  draw(ctx: CanvasRenderingContext2D, hoverPt: { x: number; y: number } | null) {
    this.ensureFloor();
    ctx.save();
    ctx.clearRect(0, 0, TRIAL_W, TRIAL_H);
    if (this.shake > 0.2) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    if (this.floorCvs) ctx.drawImage(this.floorCvs, 0, 0);

    // Mode-specific backdrops
    if (this.mode === 'fly') this.drawFlyBackdrop(ctx);

    // Placed cast runes on ground
    for (const rc of this.castRunes) {
      const p = Math.min(1, rc.age / rc.dur);
      const isCharging = !rc.triggered && rc.delay > 0.5;
      const alpha = rc.triggered ? Math.max(0, 1 - (rc.age - rc.delay) / 0.5) : 0.55 + p * 0.45;
      drawCastRune(ctx, rc.spell, rc.x, rc.y, 1, alpha * 0.85, this.time + rc.t * 0, p);
      if (isCharging) {
        const cp = Math.min(1, rc.age / rc.delay);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(rc.x, rc.y, 40 + cp * rc.spell.effectRadius * 0.8, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Rain clouds
    for (const c of this.rainClouds) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, c.t);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r * 0.95, c.r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#334155';
      for (const [ox, oy, rr] of [[-38, 0, 34], [0, -12, 44], [42, 2, 32], [-14, 8, 36]]) {
        ctx.beginPath(); ctx.arc(c.x + ox, c.y - 34 + oy, rr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(c.x, c.y - 10, c.r * 0.72, 24, 0, 0, Math.PI); ctx.stroke();
      ctx.restore();
    }

    // Targets / units
    for (const u of this.units) this.drawUnit(ctx, u);

    // Waves
    for (const w of this.waves) {
      const a = Math.min(1, Math.max(0, w.life / Math.min(w.maxLife, 0.8)));
      ctx.save();
      ctx.strokeStyle = w.color; ctx.globalAlpha = a * 0.85; ctx.lineWidth = 4 * a + 1;
      ctx.shadowColor = w.color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(1, w.r), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Projectiles
    for (const p of this.projs) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const a = Math.atan2(p.vy, p.vx);
      ctx.rotate(a);
      if (p.kind === 'beam') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color; ctx.shadowBlur = 16;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(-p.r * 2.2, -p.r * 1.1, p.r * 4.4, p.r * 2.2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-p.r * 1.8, -p.r * 0.34, p.r * 3.8, p.r * 0.68);
      } else if (p.kind === 'ink') {
        ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 12;
        ctx.fillStyle = '#2e1065';
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = p.color; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#f0abfc'; ctx.beginPath(); ctx.arc(-2, -2, p.r * 0.32, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.shadowColor = p.color; ctx.shadowBlur = 12;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, 0, p.r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Particles
    for (const p of this.parts) {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = a * (p.type === 'steam' ? 0.4 : 0.9);
      ctx.fillStyle = p.color;
      if (p.type === 'rain') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 1, p.y + 13); ctx.stroke();
      } else if (p.type === 'petal') {
        ctx.translate(p.x, p.y); ctx.rotate(this.time * 3 + p.x);
        ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.type === 'steam' ? 1.4 : 1), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Player caster (for shoot/crystal/boss/sandbox)
    if (this.mode !== 'fly' && this.mode !== 'ignite') {
      this.drawCaster(ctx);
    }

    // Hover rune placement preview
    if (hoverPt && !this.won && !this.lost && this.spell.castable) {
      const hx = hoverPt.x, hy = hoverPt.y;
      ctx.save();
      ctx.strokeStyle = this.spell.elemColor; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.6; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(hx, hy, Math.max(45, Math.min(200, this.spell.effectRadius * 0.6)), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Floating texts
    for (const t of this.texts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, t.life * 1.6);
      ctx.font = "bold 20px 'Noto Serif SC', Georgia, serif";
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(5,10,20,0.9)'; ctx.lineWidth = 4;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    if (this.flashA > 0.01) {
      ctx.fillStyle = this.flashCol; ctx.globalAlpha = this.flashA; ctx.fillRect(-30, -30, TRIAL_W + 60, TRIAL_H + 60);
    }
    ctx.restore();
  }

  private drawFlyBackdrop(ctx: CanvasRenderingContext2D) {
    // Deep chasm gradient in lower half
    const g = ctx.createLinearGradient(0, 280, 0, TRIAL_H);
    g.addColorStop(0, 'rgba(30, 27, 75, 0)'); g.addColorStop(0.55, 'rgba(24, 18, 58, 0.72)'); g.addColorStop(1, '#070514');
    ctx.fillStyle = g; ctx.fillRect(0, 280, TRIAL_W, TRIAL_H - 280);

    // Distant floating rock islands with lights
    const islands = [[230, 520, 48], [590, 500, 62], [310, 265, 26], [890, 420, 38]];
    for (const [ix, iy, ir] of islands) {
      ctx.save();
      const bob = Math.sin(this.time * 1.2 + ix) * 5;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(ix! - ir!, iy! + bob!); ctx.lineTo(ix! + ir!, iy! + bob!);
      ctx.lineTo(ix! + ir! * 0.4, iy! + ir! * 1.1 + bob!); ctx.lineTo(ix! - ir! * 0.3, iy! + ir! * 1.2 + bob!); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#475569'; ctx.fillRect(ix! - ir!, iy! - 6 + bob!, ir! * 2, 8);
      ctx.restore();
    }

    // Launch arch on left
    ctx.fillStyle = '#334155'; ctx.fillRect(40, 475, 165, 22);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(58, 497, 24, 103); ctx.fillRect(162, 497, 24, 103);
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(122, 474, 62, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.font = "bold 13px 'Noto Sans SC', sans-serif"; ctx.textAlign = 'center';
    ctx.fillText('起飞台', 122, 532);

    // Floating herb rock & Diadem Herb on right
    const hx = 775, hy = 165;
    const bob = Math.sin(this.time * 1.8) * 4;
    // Beacon light
    const bg = ctx.createLinearGradient(hx, hy - 120, hx, hy + 40);
    bg.addColorStop(0, 'rgba(253,224,71,0)'); bg.addColorStop(1, 'rgba(253,224,71,0.28)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.moveTo(hx - 45, hy - 130); ctx.lineTo(hx + 45, hy - 130); ctx.lineTo(hx + 28, hy); ctx.lineTo(hx - 28, hy); ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.ellipse(hx, hy + 34 + bob, 66, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.moveTo(hx - 58, hy + 34 + bob); ctx.lineTo(hx + 58, hy + 34 + bob); ctx.lineTo(hx + 20, hy + 78 + bob); ctx.lineTo(hx - 24, hy + 78 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx, hy + 30 + bob, 60, 17, 0, 0, Math.PI * 2); ctx.stroke();

    // Herb leaves & crown blossom
    ctx.save();
    ctx.translate(hx, hy + 20 + bob);
    ctx.shadowColor = '#fde047'; ctx.shadowBlur = 22;
    ctx.fillStyle = '#4ade80';
    for (const a of [-0.9, -0.4, 0.4, 0.9]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, -22, 8, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -24); ctx.lineTo(-18, -40); ctx.lineTo(-8, -30); ctx.lineTo(0, -46); ctx.lineTo(8, -30); ctx.lineTo(18, -40); ctx.lineTo(16, -24); ctx.closePath();
    ctx.fillStyle = '#fde047'; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fef08a'; ctx.font = "bold 14px 'Noto Serif SC', serif"; ctx.textAlign = 'center';
    ctx.fillText('王冠香草', hx, hy + 96 + bob);

    // Moving obstacle boulder
    const bx = 440, by = 385 + Math.sin(this.time * 1.3) * 28;
    ctx.save();
    ctx.fillStyle = '#475569'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - 40, by - 14); ctx.lineTo(bx - 18, by - 40); ctx.lineTo(bx + 26, by - 34); ctx.lineTo(bx + 42, by + 6); ctx.lineTo(bx + 14, by + 40); ctx.lineTo(bx - 34, by + 28); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // Flight guide arc & HUD text
    ctx.save();
    ctx.strokeStyle = 'rgba(94,234,212,0.35)'; ctx.setLineDash([6, 8]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(this.skiff.x, this.skiff.y); ctx.lineTo(this.skiff.x + this.spell.flightThrustX * 1.2, this.skiff.y + (155 - this.spell.flightLift * 0.43 + this.spell.flightThrustY * 0.65) * 3); ctx.stroke();
    ctx.restore();

    // Trail & skiff glider
    if (this.trail.length > 1) {
      ctx.strokeStyle = this.spell.elemColor; ctx.lineWidth = 3; ctx.globalAlpha = 0.6;
      ctx.beginPath();
      this.trail.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    const sx = this.skiff.x, sy = this.skiff.launched ? this.skiff.y : this.skiff.y + Math.sin(this.time * 3) * 6;
    ctx.save();
    ctx.translate(sx, sy);
    const tilt = Math.max(-0.45, Math.min(0.45, Math.atan2(this.skiff.vy, Math.max(60, this.skiff.vx)) * 0.6));
    ctx.rotate(tilt);
    ctx.shadowColor = this.spell.elemColor; ctx.shadowBlur = 18;
    // Glowing cape wings
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(-26, -28); ctx.lineTo(-34, -6); ctx.lineTo(-24, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(-28, 22); ctx.lineTo(-34, 8); ctx.lineTo(-22, 2); ctx.closePath(); ctx.fill();
    // Skiff boat hull
    ctx.fillStyle = '#fef3c7'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(12, 12); ctx.lineTo(-28, 12); ctx.lineTo(-34, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Little light mage standing on skiff
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(2, -9, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(12, -12); ctx.lineTo(3, -24); ctx.closePath(); ctx.fill();
    ctx.restore();

    // Flight telemetry small card on top-left inside canvas
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'; ctx.fillRect(14, 14, 268, 66);
    ctx.strokeStyle = 'rgba(94,234,212,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(14, 14, 268, 66);
    ctx.fillStyle = '#7dd3fc'; ctx.font = "12px 'Noto Sans SC', sans-serif"; ctx.textAlign = 'left';
    ctx.fillText(`水平推力 fx = ${Math.round(this.spell.flightThrustX)} · 悬浮力 lift = ${Math.round(this.spell.flightLift)}`, 24, 34);
    ctx.fillText(`速度 vx = ${Math.round(this.skiff.vx)} · vy = ${Math.round(this.skiff.vy)}`, 24, 54);
    ctx.fillStyle = this.spell.flightLift >= 170 ? '#4ade80' : '#fb7185';
    ctx.fillText(this.spell.flightLift >= 170 ? '升力充足（可抵消重力）' : '警告：升力偏弱，会缓慢下坠！', 24, 72);
  }

  private drawUnit(ctx: CanvasRenderingContext2D, u: TargetUnit) {
    ctx.save();
    if (!u.alive) {
      if (u.kind === 'bed') {
        // Empty dry bed
        ctx.fillStyle = 'rgba(120, 53, 15, 0.5)';
        ctx.beginPath(); ctx.ellipse(u.x, u.y + 8, u.r, u.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (u.kind === 'brazier') {
      // Tripod brass brazier
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(u.x - 18, u.y + 28); ctx.lineTo(u.x - 8, u.y); ctx.moveTo(u.x + 18, u.y + 28); ctx.lineTo(u.x + 8, u.y);
      ctx.moveTo(u.x, u.y + 28); ctx.lineTo(u.x, u.y + 2);
      ctx.stroke();
      ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(u.x - 26, u.y - 14); ctx.quadraticCurveTo(u.x, u.y + 14, u.x + 26, u.y - 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = u.lit ? '#fb923c' : '#292524';
      ctx.beginPath(); ctx.ellipse(u.x, u.y - 14, 23, 6, 0, 0, Math.PI * 2); ctx.fill();
      if (u.lit) {
        ctx.save();
        ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 28;
        for (let k = 0; k < 3; k++) {
          const h = 42 + Math.sin(this.time * 11 + k * 2 + u.x) * 10;
          ctx.fillStyle = k === 0 ? '#ea580c' : k === 1 ? '#fb923c' : '#fef08a';
          ctx.beginPath();
          ctx.moveTo(u.x - 18 + k * 5, u.y - 14);
          ctx.quadraticCurveTo(u.x - 14 + k * 4, u.y - 14 - h * 0.6, u.x + Math.sin(this.time * 8 + k) * 6 + k * 3 - 4, u.y - 14 - h);
          ctx.quadraticCurveTo(u.x + 12 - k * 3, u.y - 14 - h * 0.45, u.x + 18 - k * 5, u.y - 14);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      ctx.fillStyle = u.lit ? '#fde047' : '#94a3b8'; ctx.font = "12px 'Noto Sans SC', sans-serif"; ctx.textAlign = 'center';
      ctx.fillText(u.lit ? '圣火燃烧中' : '未点燃', u.x, u.y + 46);
    } else if (u.kind === 'crystal') {
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.rotate(Math.sin(u.t * 1.2) * 0.12);
      // Pedestal shadow
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, u.r + 22, u.r * 0.9, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = u.flashT > 0 ? '#ffffff' : '#38bdf8'; ctx.shadowBlur = u.flashT > 0 ? 26 : 14;
      ctx.fillStyle = u.flashT > 0 ? '#ffffff' : (u.shield > 0 ? '#67e8f9' : '#38bdf8');
      ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -u.r * 1.25); ctx.lineTo(u.r * 0.8, -u.r * 0.25); ctx.lineTo(u.r * 0.58, u.r * 0.95);
      ctx.lineTo(-u.r * 0.58, u.r * 0.95); ctx.lineTo(-u.r * 0.8, -u.r * 0.25); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -u.r * 1.25); ctx.lineTo(0, u.r * 0.95); ctx.moveTo(-u.r * 0.8, -u.r * 0.25); ctx.lineTo(u.r * 0.8, -u.r * 0.25); ctx.stroke();

      if (u.shield > 0) {
        ctx.rotate(-this.time * 1.4);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.globalAlpha = 0.85;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = Math.cos(a) * (u.r + 13), py = Math.sin(a) * (u.r + 13);
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
      // HP mini bar
      const w = 48;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(u.x - w / 2, u.y - u.r - 20, w, 5);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(u.x - w / 2, u.y - u.r - 20, w * (u.hp / u.maxHp), 5);
    } else if (u.kind === 'bed') {
      ctx.fillStyle = '#451a03'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(u.x, u.y + 6, u.r + 4, u.r * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (u.bloom) {
        ctx.save();
        ctx.translate(u.x, u.y - 4);
        ctx.shadowColor = '#a3e635'; ctx.shadowBlur = 18;
        const rot = this.time * 0.5 + u.x;
        for (let k = 0; k < 6; k++) {
          const a = rot + (k / 6) * Math.PI * 2;
          ctx.fillStyle = k % 2 === 0 ? '#f9a8d4' : '#c4b5fd';
          ctx.beginPath(); ctx.ellipse(Math.cos(a) * 11, Math.sin(a) * 11 - 6, 9, 5, a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, -6, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        // Tiny thirsty sprout + water meter
        ctx.strokeStyle = '#84cc16'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(u.x, u.y - 8); ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(u.x - 20, u.y + 18, 40, 4);
        ctx.fillStyle = '#38bdf8'; ctx.fillRect(u.x - 20, u.y + 18, 40 * Math.min(1, (u.water || 0) / 1.5), 4);
      }
    } else if (u.kind === 'flame') {
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.shadowColor = '#f97316'; ctx.shadowBlur = 24;
      const flick = Math.sin(u.t * 14) * 4;
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(-20, 14); ctx.quadraticCurveTo(-24, -12, -4 + flick * 0.5, -34 - flick); ctx.quadraticCurveTo(20, -14, 20, 14); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(-11, 14); ctx.quadraticCurveTo(-10, -6, flick * 0.4, -20); ctx.quadraticCurveTo(11, -4, 11, 14); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#450a0a';
      ctx.beginPath(); ctx.arc(-6, 2, 2.6, 0, Math.PI * 2); ctx.arc(6, 2, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const w = 42;
      ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(u.x - w / 2, u.y - 46, w, 5);
      ctx.fillStyle = '#fb923c'; ctx.fillRect(u.x - w / 2, u.y - 46, w * (u.hp / u.maxHp), 5);
    } else if (u.kind === 'imp') {
      ctx.save();
      ctx.translate(u.x, u.y);
      const squish = 1 + Math.sin(u.t * 8) * 0.08;
      ctx.scale(1 / squish, squish);
      ctx.fillStyle = u.flashT > 0 ? '#f5d0fe' : '#2e1065';
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-u.r, u.r * 0.7);
      ctx.quadraticCurveTo(-u.r * 1.1, -u.r, 0, -u.r);
      ctx.quadraticCurveTo(u.r * 1.1, -u.r, u.r, u.r * 0.7);
      ctx.lineTo(u.r * 0.5, u.r * 0.3); ctx.lineTo(0, u.r * 0.8); ctx.lineTo(-u.r * 0.5, u.r * 0.3); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f0abfc'; ctx.beginPath(); ctx.arc(0, -2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (u.bindT > 0) this.drawBindChains(ctx, u.x, u.y, u.r);
    } else if (u.kind === 'boss') {
      ctx.save();
      ctx.translate(u.x, u.y);
      // Orbiting pen blades
      for (let k = 0; k < 4; k++) {
        const a = this.time * 1.3 + (k * Math.PI) / 2;
        const ox = Math.cos(a) * (u.r + 26), oy = Math.sin(a) * (u.r + 26);
        ctx.save(); ctx.translate(ox, oy); ctx.rotate(a + 1);
        ctx.fillStyle = '#312e81'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, 8); ctx.lineTo(0, 20); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      // Broken rune halo
      ctx.strokeStyle = 'rgba(192,132,252,0.5)'; ctx.lineWidth = 3; ctx.setLineDash([18, 12]); ctx.lineDashOffset = -this.time * 35;
      ctx.beginPath(); ctx.arc(0, 0, u.r + 16, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      // Amorphous ink body
      ctx.shadowColor = '#9333ea'; ctx.shadowBlur = 30;
      ctx.fillStyle = u.flashT > 0 ? '#4c1d95' : '#140b26';
      ctx.beginPath();
      for (let k = 0; k <= 28; k++) {
        const a = (k / 28) * Math.PI * 2;
        const rr = u.r * (1 + Math.sin(a * 5 + u.t * 4) * 0.08 + Math.cos(a * 3 - u.t * 3) * 0.06);
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.shadowBlur = 0;

      // Eye core pentagram
      ctx.fillStyle = '#e879f9'; ctx.shadowColor = '#e879f9'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f5d0fe'; ctx.font = "bold 13px 'Noto Serif SC', serif"; ctx.textAlign = 'center';
      ctx.fillText(this.mode === 'sandbox' ? 'DPS 试炼巨像' : '失控魔墨巨像', 0, -u.r - 26);
      ctx.restore();
      if (u.bindT > 0) this.drawBindChains(ctx, u.x, u.y, u.r + 6);
    }
    ctx.restore();
  }

  private drawBindChains(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.save();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.shadowColor = '#eab308'; ctx.shadowBlur = 8;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath(); ctx.ellipse(x, y + k * (r * 0.55), r * 1.1, r * 0.26, 0.2, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  private drawCaster(ctx: CanvasRenderingContext2D) {
    const { x, y, invulnT } = this.player;
    ctx.save();
    ctx.translate(x, y);
    if (invulnT > 0 && Math.floor(this.time * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    // Witch apprentice circle aura
    ctx.strokeStyle = this.spell.elemColor; ctx.globalAlpha *= 0.5; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 10, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = invulnT > 0 ? 0.7 : 1;
    // Cloak & hat
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath(); ctx.moveTo(-15, 22); ctx.lineTo(15, 22); ctx.lineTo(10, -6); ctx.lineTo(-10, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -11, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-22, -16); ctx.quadraticCurveTo(0, -22, 22, -16); ctx.lineTo(6, -38); ctx.lineTo(-6, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Silver pen wand pointing toward mouse
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(26, -10); ctx.stroke();
    ctx.fillStyle = this.spell.elemColor; ctx.beginPath(); ctx.arc(26, -10, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
