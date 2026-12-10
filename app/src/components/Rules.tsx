import { motion } from 'motion/react';
import { HUNTER_POWER_UPS, POWER_UPS, RULES as R } from '@shared/config';
import type { GameKind } from '@shared/types';
import type { PowerUp } from '@shared/config';
import { POWER_INFO } from '../lib/powerups';
import { HEIST_POWER_LIST, HEIST_RULES } from './HeistRules';

const RULES: { icon: string; title: string; body: string }[] = [
  { icon: '🏃', title: 'Runners collect', body: 'Walk within ~15 m of a coin to grab it. Bronze 10 · Silver 25 · Gold 50. Mystery boxes hide power-ups.' },
  { icon: '🏦', title: 'Bank it', body: 'Loot in your bag is at risk. Stand in a green Vault for 3 s to bank it. Max 10 s inside, no tags there.' },
  { icon: '👹', title: 'The Hunter', body: 'One player hunts. You only see a red circle somewhere around them. A heartbeat means they are within 35 m.' },
  { icon: '👀', title: 'Runners see Runners', body: 'Every Runner sees every other Runner live, all game. The Hunter does not.' },
  { icon: '📡', title: 'Pings every 60 s', body: 'The Hunter sees every Runner for 10 s. The leader wears a crown. Ghost and Decoy dodge a ping.' },
  { icon: '💎', title: 'Public treasure', body: 'Spawns with each ping, worth 100. Runners see it instantly, the Hunter 15 s later. Risky race!' },
  { icon: '🎯', title: 'Tagging', body: 'Hunter touches a Runner, then taps Tag. Steals half their bag (+25% on the leader). Tagged Runners get a 30 s shield.' },
  { icon: '⭕', title: 'Shrinking zone', body: 'The zone shrinks 3 times. Outside it you lose treasure and the Hunter sees you live.' },
  { icon: '🎁', title: 'Power-ups', body: 'Mystery boxes give Runners a power-up (or points). The Hunter gets power-ups from red crates only they can see. Hold one at a time.' },
  { icon: '🚧', title: 'Barricades', body: `A Runner can draw a ${R.barricadeMinM}–${R.barricadeMaxM} m line on the map. Anyone else who crosses it, Hunter included, loses ${R.barricadePenalty} points. Scores can go negative. Draw them across paths, never roads.` },
  { icon: '🔥', title: 'Frenzy', body: 'The final minute: double treasure, pings every 30 s. Most points wins — banked loot plus half your bag.' },
];

RULES.push({ icon: '🚧', title: 'Report a blocked location', body: `Within ${R.locationReportRangeM} m of a Vault, mystery box or Hunter crate, tap “Report location” if it is inaccessible. It moves once to another spot.` });

export function RulesSheet({ onClose, game = 'classic' }: { onClose: () => void; game?: GameKind }) {
  const heist = game === 'heist';
  const rows = heist ? HEIST_RULES : RULES;
  const groups = heist
    ? [{ title: 'Starting power-ups (one each)', list: HEIST_POWER_LIST }]
    : [
        { title: 'Runner power-ups', list: POWER_UPS },
        { title: 'Hunter power-ups', list: HUNTER_POWER_UPS },
      ];
  const spring = { type: 'spring' as const, stiffness: 420, damping: 34 };
  return (
    <>
      <motion.div className="overlay" style={{ background: 'rgba(75,75,75,0.35)', backdropFilter: 'none', WebkitBackdropFilter: 'none' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div className="sheet glass" style={{ maxHeight: '86vh', overflowY: 'auto', background: 'var(--bg)', color: 'var(--text)' }} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={spring}>
        <div className="grab" />
        <h2 className="title-l" style={{ marginBottom: 12 }}>{heist ? 'How to play: Heist' : 'How to play'}</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rows.map((r, i) => (
            <motion.div key={r.title} style={{ display: 'flex', gap: 12 }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.05 * i }}>
              <div className="quest-icon" style={{ background: 'var(--bg-2)' }}>{r.icon}</div>
              <div>
                <div style={{ fontWeight: 900 }}>{r.title}</div>
                <div className="sub" style={{ fontSize: 14, color: 'var(--text-2)' }}>{r.body}</div>
              </div>
            </motion.div>
          ))}
          {groups.map((g) => (
            <div key={g.title}>
              <div style={{ fontWeight: 900, marginBottom: 6 }}>{g.title}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(g.list as readonly PowerUp[]).map((pu) => (
                  <div key={pu} className="sub" style={{ fontSize: 13, color: 'var(--text-2)', margin: 0 }}>
                    {POWER_INFO[pu].icon} <b style={{ color: 'var(--text)' }}>{POWER_INFO[pu].name}</b>: {heist && pu === 'barricade' ? `Draw a short line; a Hunter who crosses it is frozen for ${R.heist.barricadeFreezeS} s.` : POWER_INFO[pu].desc}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div className="sub" style={{ fontSize: 13, color: 'var(--red-edge)', fontWeight: 800 }}>Safety: parks and open spaces only, never roads. Tags are a light touch.</div>
        </div>
        <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>
          Got it
        </button>
      </motion.div>
    </>
  );
}
