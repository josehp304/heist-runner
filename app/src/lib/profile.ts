import type { ResultRow } from '@shared/types';

/** Local player profile: identity, XP, streak and daily quests (kept on the device). */
export interface Profile {
  deviceId: string;
  name: string;
  color: string;
  onboarded: boolean;
  xp: number;
  streak: number;
  lastPlayed: string | null; // YYYY-MM-DD
  freezeWeek: string | null; // week a freeze was used
  matches: number;
  totalM: number;
  quests: { date: string; items: Quest[] };
}

export interface Quest {
  id: string;
  label: string;
  icon: string;
  goal: number;
  progress: number;
}

export const PLAYER_COLORS = ['#FFB800', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#84CC16'];

const KEY = 'tr-profile-v1';
const today = () => new Date().toISOString().slice(0, 10);

const QUEST_POOL: Omit<Quest, 'progress'>[] = [
  { id: 'walk', label: 'Cover 1 km in matches', icon: '👟', goal: 1000 },
  { id: 'bank', label: 'Bank 300 treasure', icon: '🏦', goal: 300 },
  { id: 'public', label: 'Grab 2 public treasures', icon: '✨', goal: 2 },
  { id: 'survive', label: 'Finish a match untagged', icon: '👻', goal: 1 },
  { id: 'tags', label: 'Tag 3 runners as Hunter', icon: '🎯', goal: 3 },
  { id: 'play', label: 'Play 3 matches', icon: '🎮', goal: 3 },
];

function dailyQuests(date: string): Quest[] {
  // deterministic pick per day so friends share the same quests
  let h = 0;
  for (const c of date) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = [...QUEST_POOL];
  const out: Quest[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = (h >>> (i * 5)) % pool.length;
    out.push({ ...pool.splice(idx, 1)[0], progress: 0 });
  }
  return out;
}

export function loadProfile(): Profile {
  let p: Profile | null = null;
  try {
    p = JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    p = null;
  }
  if (!p) {
    p = {
      deviceId: (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)),
      name: '',
      color: PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)],
      onboarded: false,
      xp: 0,
      streak: 0,
      lastPlayed: null,
      freezeWeek: null,
      matches: 0,
      totalM: 0,
      quests: { date: today(), items: dailyQuests(today()) },
    };
  }
  if (p.quests.date !== today()) p.quests = { date: today(), items: dailyQuests(today()) };
  // streak breaks if a full day was missed (one freeze per week saves it)
  if (p.lastPlayed) {
    const gap = Math.round((Date.parse(today()) - Date.parse(p.lastPlayed)) / 864e5);
    if (gap === 2) {
      const week = weekKey();
      if (p.freezeWeek !== week) {
        p.freezeWeek = week;
        p.lastPlayed = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      } else p.streak = 0;
    } else if (gap > 2) p.streak = 0;
  }
  saveProfile(p);
  return p;
}

function weekKey() {
  const d = new Date();
  const onejan = new Date(d.getFullYear(), 0, 1);
  return `${d.getFullYear()}-${Math.ceil(((d.getTime() - onejan.getTime()) / 864e5 + onejan.getDay() + 1) / 7)}`;
}

export function saveProfile(p: Profile) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

export const levelFromXp = (xp: number) => {
  // each level needs 100 more XP than the last: 100, 200, 300…
  let lvl = 1;
  let need = 100;
  let rest = xp;
  while (rest >= need) {
    rest -= need;
    lvl++;
    need += 100;
  }
  return { level: lvl, into: rest, need };
};

export interface MatchReward {
  xpGained: number;
  before: Profile;
  after: Profile;
  questsDone: string[];
  streakUp: boolean;
}

/** Apply a finished match to the profile: XP, streak, quests. */
export function applyMatch(row: ResultRow, extra: { publicGrabs: number; banked: number }): MatchReward {
  const before = loadProfile();
  const p: Profile = JSON.parse(JSON.stringify(before));
  const xpGained = Math.max(0, Math.round(row.score / 10)) + Math.round(Math.min(row.distanceM, 5000) / 50) + 10;
  p.xp += xpGained;
  p.matches++;
  p.totalM += row.distanceM;
  const t = today();
  let streakUp = false;
  if (p.lastPlayed !== t) {
    p.streak += 1;
    p.lastPlayed = t;
    streakUp = true;
  }
  const questsDone: string[] = [];
  for (const q of p.quests.items) {
    const wasDone = q.progress >= q.goal;
    if (q.id === 'walk') q.progress += row.distanceM;
    if (q.id === 'bank') q.progress += Math.max(0, extra.banked); // banked can be negative after a barricade
    if (q.id === 'public') q.progress += extra.publicGrabs;
    if (q.id === 'survive' && row.role === 'runner' && row.tagsTaken === 0) q.progress += 1;
    if (q.id === 'tags' && row.role === 'hunter') q.progress += row.tagsMade;
    if (q.id === 'play') q.progress += 1;
    q.progress = Math.min(q.progress, q.goal);
    if (!wasDone && q.progress >= q.goal) {
      questsDone.push(q.label);
      p.xp += 25;
    }
  }
  saveProfile(p);
  return { xpGained: p.xp - before.xp, before, after: p, questsDone, streakUp };
}
