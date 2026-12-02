import {
  EnvironmentState,
  MonsterSpawnZone,
  SkillDef,
  TimePhase,
  WeatherType,
  WeatherWarning,
  WorldMapDef,
} from '../types';

export interface TimePhaseMeta {
  id: TimePhase;
  name: string;
  mythicTitle: string;
  icon: string;
  summary: string;
}

export interface WeatherMeta {
  id: WeatherType;
  name: string;
  mythicTitle: string;
  icon: string;
  summary: string;
}

export const TIME_PHASE_META: Record<TimePhase, TimePhaseMeta> = {
  dawn: {
    id: 'dawn',
    name: 'Dawn',
    mythicTitle: "Eos's First Light",
    icon: '🌅',
    summary: '+15% HP/MP Regen • +10% EXP',
  },
  day: {
    id: 'day',
    name: 'Day',
    mythicTitle: "Helios's Zenith",
    icon: '☀️',
    summary: 'Radiant Clarity • Solar Skills Empowered',
  },
  dusk: {
    id: 'dusk',
    name: 'Dusk',
    mythicTitle: "Hesperus's Twilight",
    icon: '🌇',
    summary: '+10% Crit Rate • Braziers Ignite',
  },
  night: {
    id: 'night',
    name: 'Night',
    mythicTitle: "Nyx's Starlit Veil",
    icon: '🌙',
    summary: 'Nocturnal Beasts Awaken • +20% EXP & +25% Drachma',
  },
};

export const WEATHER_META: Record<WeatherType, WeatherMeta> = {
  clear: {
    id: 'clear',
    name: 'Clear',
    mythicTitle: 'Serene Skies',
    icon: '🌤️',
    summary: 'Calm Olympian breeze',
  },
  rain: {
    id: 'rain',
    name: 'Rain',
    mythicTitle: "Zeus's Drizzle",
    icon: '🌧️',
    summary: '+15% MP Regen • Naiad Slimes Emerge',
  },
  storm: {
    id: 'storm',
    name: 'Thunderstorm',
    mythicTitle: 'Wrath of Zeus',
    icon: '⛈️',
    summary: '+30% Drachma • Storm Eagles Descend • Wind/Storm Skills Hasted',
  },
  fog: {
    id: 'fog',
    name: 'Mystic Fog',
    mythicTitle: 'Veil of Dodona',
    icon: '🌫️',
    summary: '+12% Crit Rate • Stygian Shades Stir',
  },
  sunbloom: {
    id: 'sunbloom',
    name: 'Sunbloom',
    mythicTitle: "Apollo's Golden Pollen",
    icon: '✨',
    summary: '+25% EXP • Sun Sprites Appear • Solar Skills +25%',
  },
};

export interface GlobalEnvModifiers {
  expMult: number;
  drachmaMult: number;
  critBonus: number;
  hpRegenMult: number;
  mpRegenMult: number;
  monsterSpeedMult: number;
  groundFriction: number;
  summaryBadges: string[];
}

export interface SkillEnvResult {
  empowered: boolean;
  damageMult: number;
  mpCostMult: number;
  cooldownMult: number;
  activeLabel: string | null;
}

export function getPhaseFromHour(hour: number): TimePhase {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

export function formatMythicClock(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.floor((wrapped - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function isSpawnActiveForEnv(
  zone: Pick<MonsterSpawnZone, 'timeFilter' | 'weatherFilter'>,
  env: EnvironmentState
): boolean {
  const hasTime = zone.timeFilter && zone.timeFilter.length > 0;
  const hasWeather = zone.weatherFilter && zone.weatherFilter.length > 0;

  // If both time & weather filters exist, match EITHER if special spirit, OR require both?
  // Clean & intuitive rule: every specified filter must match!
  if (hasTime && !zone.timeFilter!.includes(env.phase)) return false;
  if (hasWeather && !zone.weatherFilter!.includes(env.weather)) return false;
  return true;
}

/**
 * Computes realm-wide gameplay effects from the active Day/Night & Weather state.
 */
export function getGlobalEnvModifiers(env: EnvironmentState): GlobalEnvModifiers {
  let expMult = 1.0;
  let drachmaMult = 1.0;
  let critBonus = 0;
  let hpRegenMult = 1.0;
  let mpRegenMult = 1.0;
  let monsterSpeedMult = 1.0;
  let groundFriction = 0.65;
  const summaryBadges: string[] = [];

  if (env.phase === 'dawn') {
    expMult += 0.1;
    hpRegenMult += 0.15;
    mpRegenMult += 0.15;
    summaryBadges.push('🌅 +10% EXP');
  } else if (env.phase === 'dusk') {
    critBonus += 0.1;
    summaryBadges.push('🌇 +10% Crit');
  } else if (env.phase === 'night') {
    expMult += 0.2;
    drachmaMult += 0.25;
    monsterSpeedMult += 0.08;
    summaryBadges.push('🌙 +20% EXP', '🪙 +25% Drachma');
  }

  if (env.weather === 'rain') {
    mpRegenMult += 0.2;
    groundFriction = 0.78; // slightly slicker rain footing
    summaryBadges.push('🌧️ +20% MP Regen');
  } else if (env.weather === 'storm') {
    drachmaMult += 0.3;
    monsterSpeedMult += 0.12;
    groundFriction = 0.82;
    summaryBadges.push('⛈️ +30% Drachma');
  } else if (env.weather === 'fog') {
    critBonus += 0.12;
    summaryBadges.push('🌫️ +12% Crit');
  } else if (env.weather === 'sunbloom') {
    expMult += 0.25;
    hpRegenMult += 0.25;
    summaryBadges.push('✨ +25% EXP');
  }

  return {
    expMult,
    drachmaMult,
    critBonus,
    hpRegenMult,
    mpRegenMult,
    monsterSpeedMult,
    groundFriction,
    summaryBadges,
  };
}

/**
 * First-class extensible hook so current and future skills automatically
 * gain power, MP discounts, or haste from the Day/Night & Weather cycles!
 */
export function computeSkillEnvModifiers(
  skill: SkillDef,
  env: EnvironmentState
): SkillEnvResult {
  const syn = skill.envSynergy;
  if (!syn) {
    return {
      empowered: false,
      damageMult: 1,
      mpCostMult: 1,
      cooldownMult: 1,
      activeLabel: null,
    };
  }

  const timeMatch = syn.preferredTimes ? syn.preferredTimes.includes(env.phase) : false;
  const weatherMatch = syn.preferredWeathers ? syn.preferredWeathers.includes(env.weather) : false;

  if (!timeMatch && !weatherMatch) {
    return {
      empowered: false,
      damageMult: 1,
      mpCostMult: 1,
      cooldownMult: 1,
      activeLabel: null,
    };
  }

  // Extra resonant bonus if BOTH preferred time AND preferred weather align!
  const doubleResonance = timeMatch && weatherMatch;
  const baseDmg = syn.damageMult ?? 1.2;
  const damageMult = doubleResonance ? baseDmg + 0.15 : baseDmg;
  const mpCostMult = syn.mpCostMult ?? 0.85;
  const cooldownMult = syn.cooldownMult ?? 0.9;

  return {
    empowered: true,
    damageMult,
    mpCostMult,
    cooldownMult,
    activeLabel: doubleResonance ? `${syn.label} ★MAX` : syn.label,
  };
}

export function buildWeatherWarning(weather: WeatherType, countdownSeconds: number): WeatherWarning {
  const details: Record<
    WeatherType,
    { severity: WeatherWarning['severity']; title: string; detail: string }
  > = {
    storm: {
      severity: 'severe',
      title: '⛈️ SEVERE STORM WARNING — Wrath of Zeus',
      detail: 'Lightning strikes incoming! Storm Eagles descending • +30% Drachma • Storm/Wind skills hasted',
    },
    fog: {
      severity: 'caution',
      title: '🌫️ MYSTIC FOG ADVISORY — Veil of Dodona',
      detail: 'Dense mist rolling in! Stygian Shades awakening • +12% Crit Rate • Shadow skills empowered',
    },
    rain: {
      severity: 'caution',
      title: '🌧️ RAINFALL NOTICE — Zeus’s Drizzle',
      detail: 'Showers approaching! Naiad Rain Slimes emerging • +20% MP Regen • Slick terrain',
    },
    sunbloom: {
      severity: 'info',
      title: '✨ GOLDEN SUNBLOOM BLESSING — Apollo’s Light',
      detail: 'Radiant pollen drifting in! Apollo Sun-Fawns appearing • +25% EXP • Solar skills empowered',
    },
    clear: {
      severity: 'info',
      title: '🌤️ SKIES CLEARING — Serene Heavens',
      detail: 'Clouds parting across Aethelia.',
    },
  };
  const info = details[weather];
  return {
    targetWeather: weather,
    secondsRemaining: countdownSeconds,
    totalSeconds: countdownSeconds,
    severity: info.severity,
    title: info.title,
    detail: info.detail,
  };
}

/**
 * Manages live progression of the Mythic Day/Night Clock, Weather Warnings & Biome-weighted Weather.
 */
export class EnvironmentSystem {
  public state: EnvironmentState;
  private nextLightningIn = 4;

  constructor() {
    // Start in bright sunlit morning (10:00 AM, Day 1), 1 full 24h mythic day = 4 real minutes at 1x
    this.state = {
      hour: 10.0,
      dayCount: 1,
      phase: 'day',
      weather: 'clear',
      weatherIntensity: 0,
      weatherTimer: 65,
      lightningFlash: 0,
      timeScale: 24 / 240,
      speedMultiplier: 1,
      pendingWarning: null,
    };
  }

  public update(
    dt: number,
    map: WorldMapDef,
    onPhaseChange: (phase: TimePhase) => void,
    onWeatherChange: (weather: WeatherType) => void,
    onLightning: () => void,
    onWarningStarted?: (warning: WeatherWarning) => void,
    guestSynced = false
  ): void {
    // Advance mythic clock (respecting debug speedMultiplier: 0 = paused, 1x..60x)
    const prevHour = this.state.hour;
    const nextHour = prevHour + dt * this.state.timeScale * this.state.speedMultiplier;
    if (nextHour >= 24) {
      this.state.dayCount += Math.floor(nextHour / 24);
    }
    this.state.hour = nextHour % 24;

    // Smooth weather intensity blend & lightning flash fade
    const targetIntensity = this.state.weather === 'clear' ? 0 : 1;
    this.state.weatherIntensity += (targetIntensity - this.state.weatherIntensity) * Math.min(1, dt * 1.4);
    if (this.state.lightningFlash > 0) {
      this.state.lightningFlash = Math.max(0, this.state.lightningFlash - dt * 2.8);
    }

    // If Guest in a Party, let the Party Leader (Host) drive phase/weather/warning/lightning authoritatively!
    if (guestSynced) {
      if (this.state.pendingWarning) {
        this.state.pendingWarning.secondsRemaining = Math.max(
          0,
          this.state.pendingWarning.secondsRemaining - dt
        );
      }
      return;
    }

    const newPhase = getPhaseFromHour(this.state.hour);
    if (newPhase !== this.state.phase) {
      this.state.phase = newPhase;
      if (newPhase === 'night' && this.state.weather === 'sunbloom') {
        this.state.weather = 'clear';
        onWeatherChange('clear');
      }
      if (newPhase === 'night' && this.state.pendingWarning?.targetWeather === 'sunbloom') {
        this.state.pendingWarning = null;
      }
      onPhaseChange(newPhase);
    }

    // Active Weather Warning countdown -> applies warned weather when countdown hits 0!
    if (this.state.pendingWarning) {
      this.state.pendingWarning.secondsRemaining -= dt;
      if (this.state.pendingWarning.secondsRemaining <= 0) {
        const incoming = this.state.pendingWarning.targetWeather;
        this.state.pendingWarning = null;
        this.state.weather = incoming;
        this.state.weatherTimer = 65 + Math.random() * 45;
        onWeatherChange(incoming);
      }
    } else if (this.state.speedMultiplier > 0) {
      // Natural weather timer -> issues a 14-second warning before non-clear weather strikes!
      this.state.weatherTimer -= dt * Math.min(4, this.state.speedMultiplier);
      if (this.state.weatherTimer <= 0) {
        const next = this.pickNextWeather(map);
        if (next !== 'clear' && next !== this.state.weather) {
          const warning = buildWeatherWarning(next, 14);
          this.state.pendingWarning = warning;
          onWarningStarted?.(warning);
        } else {
          this.state.weatherTimer = 55 + Math.random() * 40;
          if (next !== this.state.weather) {
            this.state.weather = next;
            onWeatherChange(next);
          }
        }
      }
    }

    // Lightning pulse during Thunderstorm
    if (this.state.weather === 'storm') {
      this.nextLightningIn -= dt;
      if (this.nextLightningIn <= 0) {
        this.state.lightningFlash = 1.0;
        this.nextLightningIn = 4.5 + Math.random() * 6.5;
        onLightning();
      }
    }
  }

  /**
   * Synchronizes this client's Mythic Clock, Day/Night Phase, Weather & Weather Warning
   * directly to the Party Leader (Host) so every player shares the exact same world!
   */
  public applyHostSync(
    hostEnv: EnvironmentState,
    onPhaseChange: (phase: TimePhase) => void,
    onWeatherChange: (weather: WeatherType) => void,
    onWarningStarted?: (warning: WeatherWarning) => void
  ): void {
    const prevPhase = this.state.phase;
    const prevWeather = this.state.weather;
    const prevWarnTarget = this.state.pendingWarning?.targetWeather ?? null;

    this.state.hour = hostEnv.hour;
    this.state.dayCount = hostEnv.dayCount;
    this.state.phase = hostEnv.phase;
    this.state.weather = hostEnv.weather;
    this.state.weatherTimer = hostEnv.weatherTimer;
    this.state.speedMultiplier = hostEnv.speedMultiplier;
    this.state.pendingWarning = hostEnv.pendingWarning ? { ...hostEnv.pendingWarning } : null;

    if (hostEnv.phase !== prevPhase) {
      onPhaseChange(hostEnv.phase);
    }
    if (hostEnv.weather !== prevWeather) {
      onWeatherChange(hostEnv.weather);
    }
    if (
      this.state.pendingWarning &&
      this.state.pendingWarning.targetWeather !== prevWarnTarget
    ) {
      onWarningStarted?.(this.state.pendingWarning);
    }
  }

  // === Clock & Weather Debug API ===

  public setHour(
    hour: number,
    onPhaseChange: (phase: TimePhase) => void,
    onWeatherChange: (weather: WeatherType) => void
  ): void {
    this.state.hour = ((hour % 24) + 24) % 24;
    const newPhase = getPhaseFromHour(this.state.hour);
    if (newPhase !== this.state.phase) {
      this.state.phase = newPhase;
      if (newPhase === 'night' && this.state.weather === 'sunbloom') {
        this.state.weather = 'clear';
        onWeatherChange('clear');
      }
      onPhaseChange(newPhase);
    }
  }

  public setSpeedMultiplier(mult: number): void {
    this.state.speedMultiplier = Math.max(0, mult);
  }

  public setWeatherImmediate(
    weather: WeatherType,
    onWeatherChange: (weather: WeatherType) => void
  ): void {
    this.state.pendingWarning = null;
    this.state.weather = weather;
    this.state.weatherTimer = 85;
    onWeatherChange(weather);
  }

  public triggerWeatherWarning(
    weather: WeatherType,
    countdownSeconds: number,
    onWarningStarted?: (warning: WeatherWarning) => void
  ): WeatherWarning {
    const warning = buildWeatherWarning(weather, countdownSeconds);
    this.state.pendingWarning = warning;
    onWarningStarted?.(warning);
    return warning;
  }

  public clearWeatherWarning(): void {
    this.state.pendingWarning = null;
    this.state.weatherTimer = 70;
  }

  public triggerLightningNow(onLightning: () => void): void {
    this.state.lightningFlash = 1.0;
    onLightning();
  }

  /** Returns next phase name and approximate real-time seconds remaining at current speed */
  public getNextPhaseInfo(): { nextPhase: TimePhase; realSeconds: number | null } {
    const h = this.state.hour;
    let targetH = 8;
    let nextPhase: TimePhase = 'day';
    if (h >= 5 && h < 8) {
      targetH = 8;
      nextPhase = 'day';
    } else if (h >= 8 && h < 17) {
      targetH = 17;
      nextPhase = 'dusk';
    } else if (h >= 17 && h < 20) {
      targetH = 20;
      nextPhase = 'night';
    } else {
      targetH = h >= 20 ? 29 : 5;
      nextPhase = 'dawn';
    }
    const diffHours = targetH - h;
    if (this.state.speedMultiplier <= 0) {
      return { nextPhase, realSeconds: null };
    }
    const realSeconds = diffHours / (this.state.timeScale * this.state.speedMultiplier);
    return { nextPhase, realSeconds: Math.max(0, Math.ceil(realSeconds)) };
  }

  private pickNextWeather(map: WorldMapDef): WeatherType {
    const isNight = this.state.phase === 'night';
    const pool: WeatherType[] =
      map.theme === 'world_tree'
        ? isNight
          ? ['fog', 'rain', 'clear', 'storm']
          : ['clear', 'fog', 'rain', 'sunbloom', 'storm']
        : map.theme === 'titan_ruins'
        ? isNight
          ? ['storm', 'fog', 'clear', 'rain']
          : ['clear', 'storm', 'sunbloom', 'rain']
        : map.theme === 'sanctum'
        ? isNight
          ? ['clear', 'rain', 'fog']
          : ['clear', 'sunbloom', 'rain', 'clear']
        : isNight
        ? ['clear', 'rain', 'fog', 'storm']
        : ['clear', 'rain', 'sunbloom', 'fog', 'storm'];

    const candidates = pool.filter((w) => w !== this.state.weather);
    return candidates[Math.floor(Math.random() * candidates.length)] || 'clear';
  }

  /** Manual Chronos Hourglass step so players can explore every time phase anytime */
  public stepTimePhase(
    onPhaseChange: (phase: TimePhase) => void,
    onWeatherChange: (weather: WeatherType) => void
  ): TimePhase {
    const order: { phase: TimePhase; hour: number }[] = [
      { phase: 'dawn', hour: 6.2 },
      { phase: 'day', hour: 12.0 },
      { phase: 'dusk', hour: 18.2 },
      { phase: 'night', hour: 22.5 },
    ];
    const idx = order.findIndex((o) => o.phase === this.state.phase);
    const next = order[(idx + 1) % order.length];
    this.state.hour = next.hour;
    this.state.phase = next.phase;
    if (next.phase === 'night' && this.state.weather === 'sunbloom') {
      this.state.weather = 'clear';
      onWeatherChange('clear');
    }
    onPhaseChange(next.phase);
    return next.phase;
  }

  /** Manual Weather Oracle step so players can test every weather state anytime */
  public stepWeather(onWeatherChange: (weather: WeatherType) => void): WeatherType {
    const order: WeatherType[] =
      this.state.phase === 'night'
        ? ['clear', 'rain', 'storm', 'fog']
        : ['clear', 'rain', 'storm', 'fog', 'sunbloom'];
    const idx = order.indexOf(this.state.weather);
    const next = order[(idx + 1) % order.length];
    this.state.weather = next;
    this.state.weatherTimer = 85;
    onWeatherChange(next);
    return next;
  }

  /**
   * Computes smooth atmospheric color grading tint & darkness alpha for the current hour + weather.
   */
  public getAtmosphereTint(): {
    overlayColor: string;
    nightFactor: number; // 0 = full daylight, 1 = deep starlit night
    warmFactor: number; // dawn / dusk golden warmth
  } {
    const h = this.state.hour;
    let nightFactor = 0;
    let warmFactor = 0;

    if (h >= 21 || h < 4.5) {
      nightFactor = 1;
    } else if (h >= 19 && h < 21) {
      nightFactor = (h - 19) / 2;
      warmFactor = 1 - nightFactor;
    } else if (h >= 4.5 && h < 6.5) {
      nightFactor = 1 - (h - 4.5) / 2;
      warmFactor = 1 - nightFactor;
    } else if (h >= 6.5 && h < 8.5) {
      warmFactor = 1 - (h - 6.5) / 2;
    } else if (h >= 16.5 && h < 19) {
      warmFactor = (h - 16.5) / 2.5;
    }

    // Blend color cleanly
    let r = 20;
    let g = 34;
    let b = 78;
    let a = nightFactor * 0.56;

    if (warmFactor > 0.05 && nightFactor < 0.8) {
      const isDawn = h < 12;
      r = isDawn ? 255 : 235;
      g = isDawn ? 148 : 110;
      b = isDawn ? 120 : 72;
      a = Math.max(a, warmFactor * 0.28);
    }

    // Weather tint additions
    if (this.state.weather === 'storm') {
      r = Math.round(r * 0.6 + 18 * 0.4);
      g = Math.round(g * 0.6 + 28 * 0.4);
      b = Math.round(b * 0.6 + 54 * 0.4);
      a = Math.min(0.68, a + 0.24 * this.state.weatherIntensity);
    } else if (this.state.weather === 'rain') {
      r = Math.round(r * 0.7 + 45 * 0.3);
      g = Math.round(g * 0.7 + 72 * 0.3);
      b = Math.round(b * 0.7 + 108 * 0.3);
      a = Math.min(0.62, a + 0.14 * this.state.weatherIntensity);
    } else if (this.state.weather === 'sunbloom' && nightFactor < 0.3) {
      r = 255;
      g = 216;
      b = 112;
      a = Math.max(a, 0.13 * this.state.weatherIntensity);
    }

    return {
      overlayColor: `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`,
      nightFactor,
      warmFactor,
    };
  }
}
