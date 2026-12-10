import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import type { HeistEndReason, Results as R, ResultRow } from '@shared/types';
import { Avatar, Confetti, Counter, Pip } from '../components/bits';
import { levelFromXp, type MatchReward } from '../lib/profile';
import { sfx } from '../lib/fx';
import { shareResultCard } from '../lib/shareCard';
import { AnimatePresence } from 'motion/react';

const spring = { type: 'spring' as const, stiffness: 300, damping: 22 };

const HEIST_REASON: Record<HeistEndReason, string> = {
  banked: 'The bag made it to the bank',
  eliminated: 'Every Runner was caught',
  time: 'Time ran out',
  noVaults: 'No vaults left to crack',
  abandoned: 'The other team left the match',
};

/** a player's part in a Heist, for the table */
function heistLine(r: ResultRow): string {
  if (r.role === 'hunter') return `🎯 ${r.tagsMade} catch${r.tagsMade === 1 ? '' : 'es'}`;
  const bits = [
    r.cracks ? `🔓 ${r.cracks}` : '',
    r.bagsBanked ? `👜 ${r.bagsBanked}` : '',
    r.reboots ? `🔁 ${r.reboots}` : '',
  ].filter(Boolean);
  return bits.length ? bits.join(' · ') : '—';
}

export function Results({
  results,
  youId,
  reward,
  isHost,
  series,
  onRematch,
  onLeave,
}: {
  results: R;
  youId: string;
  reward: MatchReward | null;
  isHost: boolean;
  series: boolean;
  onRematch: () => void;
  onLeave: () => void;
}) {
  const rows = results.rows;
  const meIdx = rows.findIndex((r) => r.id === youId);
  const me = rows[meIdx];
  const heist = results.heist;
  const myTeam = me?.role === 'hunter' ? 'hunters' : 'runners';
  const won = heist ? !!me && heist.winner === myTeam : meIdx === 0;
  const catches = rows.reduce((n, r) => n + (r.role === 'hunter' ? r.tagsMade : 0), 0);
  const [xpFill, setXpFill] = useState(reward ? levelFromXp(reward.before.xp) : null);

  useEffect(() => {
    if (won) sfx.win();
    if (!reward) return;
    const t = setTimeout(() => setXpFill(levelFromXp(reward.after.xp)), 900);
    return () => clearTimeout(t);
  }, [won, reward]);

  const top3 = [rows[1], rows[0], rows[2]];
  const heights = [110, 150, 86];
  const gapToFirst = !heist && me && meIdx > 0 ? rows[0].score - me.score : 0;
  const levelUp = reward && levelFromXp(reward.after.xp).level > levelFromXp(reward.before.xp).level;
  const share = async () => {
    if (me) await shareResultCard(me, meIdx + 1, rows.length, results.round, heist ? { won, winner: heist.winner } : undefined);
  };
  const [streakOpen, setStreakOpen] = useState(!!reward?.streakUp);
  useEffect(() => {
    if (reward?.streakUp) setStreakOpen(true);
  }, [reward?.streakUp]);

  return (
    <div className="screen light">
      {won && <Confetti />}
      <div className="center-col">
        <div style={{ textAlign: 'center' }}>
          <div className="eyebrow">Round {results.round} · Final</div>
          <motion.h1 className="title-xl" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>
            {heist ? (me ? (won ? 'Your team won! 🏆' : 'Your team lost') : 'Match over') : won ? 'You won! 🏆' : me ? `#${meIdx + 1} place` : 'Match over'}
          </motion.h1>
        </div>

        {heist && (
          <motion.div
            className="card"
            style={{
              textAlign: 'center',
              background: heist.winner === 'runners' ? 'var(--green)' : 'var(--red)',
              color: '#fff',
              border: 'none',
              borderBottom: `4px solid ${heist.winner === 'runners' ? 'var(--green-edge)' : 'var(--red-edge)'}`,
            }}
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...spring, delay: 0.15 }}
          >
            <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: '0.04em' }}>{heist.winner === 'runners' ? '💰 RUNNERS WIN' : '👹 HUNTERS WIN'}</div>
            <div style={{ fontWeight: 800, opacity: 0.9 }}>{HEIST_REASON[heist.reason]}</div>
          </motion.div>
        )}
        {heist && (
          <div className="stat-grid">
            <div className="stat-tile">
              <div className="v num">{heist.vaultsCracked}</div>
              <div className="l">Vaults cracked</div>
            </div>
            <div className="stat-tile">
              <div className="v num">{heist.bagsBanked}</div>
              <div className="l">Bags banked</div>
            </div>
            <div className="stat-tile">
              <div className="v num">{heist.reboots}</div>
              <div className="l">Reboots</div>
            </div>
            <div className="stat-tile">
              <div className="v num">{catches}</div>
              <div className="l">Catches</div>
            </div>
          </div>
        )}

        {!heist && <div className="podium">
          {top3.map((r, i) =>
            r ? (
              <motion.div key={r.id} className="col" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.2 + [1, 0, 2][i] * 0.25 }}>
                <Avatar name={r.name} color={r.role === 'hunter' ? 'var(--red)' : r.color} size={44} />
                <div style={{ fontWeight: 900, fontSize: 14, textAlign: 'center' }}>
                  {r.name}
                  {r.role === 'hunter' ? ' 👹' : ''}
                </div>
                <div className={`block p${[2, 1, 3][i]}`} style={{ height: heights[i] }}>
                  <div style={{ textAlign: 'center' }}>
                    <div>{[2, 1, 3][i]}</div>
                    <div className="num" style={{ fontSize: 16 }}>{r.score}</div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <div key={i} className="col" />
            ),
          )}
        </div>}

        {me && (
          <>
            {me.awards.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                {me.awards.map((a) => (
                  <motion.span key={a} className="award" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 1 }}>
                    🏅 {a}
                  </motion.span>
                ))}
              </div>
            )}
            <div className="eyebrow" style={{ marginTop: 4 }}>Your workout</div>
            <div className="stat-grid">
              <div className="stat-tile">
                <div className="v num"><Counter value={me.distanceM} duration={1200} /> m</div>
                <div className="l">Distance</div>
              </div>
              <div className="stat-tile">
                <div className="v num"><Counter value={me.kcal} duration={1200} /></div>
                <div className="l">kcal (est.)</div>
              </div>
              <div className="stat-tile">
                <div className="v num">{me.sprints}</div>
                <div className="l">Sprints</div>
              </div>
              <div className="stat-tile">
                <div className="v num">{(me.topSpeed * 3.6).toFixed(1)}</div>
                <div className="l">Top km/h</div>
              </div>
            </div>
          </>
        )}

        {reward && xpFill && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, alignItems: 'baseline' }}>
              <h3 style={{ fontSize: 18 }}>
                +<Counter value={reward.xpGained} duration={1200} /> XP {levelUp && <span className="award" style={{ marginLeft: 6 }}>Level up!</span>}
              </h3>
              <span className="sub">Lv {xpFill.level}</span>
            </div>
            <div className="bar violet">
              <i style={{ width: `${(xpFill.into / xpFill.need) * 100}%` }} />
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 10, flexWrap: 'wrap' }}>
              {reward.streakUp && <span className="streak">🔥 {reward.after.streak}-day streak</span>}
              {reward.questsDone.map((q) => (
                <span key={q} className="award">✅ {q}</span>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map((r, i) => (
            <motion.div key={r.id} className={`lb-row ${r.id === youId ? 'me' : ''}`} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ ...spring, delay: 0.6 + i * 0.06 }}>
              <span style={{ fontWeight: 900, width: 22 }}>{i + 1}</span>
              <Avatar name={r.name} color={r.role === 'hunter' ? 'var(--red)' : r.color} size={34} />
              <span style={{ flex: 1, fontWeight: 800 }}>
                {r.name} {r.role === 'hunter' && <span className="sub">· Hunter</span>}
                {heist && (
                  <span className="sub" style={{ display: 'block', fontSize: 12 }}>
                    {heistLine(r)}
                  </span>
                )}
              </span>
              <span className="num" style={{ fontWeight: 900 }}>{r.score}</span>
              {series && <span className="sub num" style={{ fontSize: 12 }}>Σ {r.total}</span>}
            </motion.div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <Pip mood={won ? 'cheer' : 'happy'} size={64} />
          <div style={{ fontWeight: 800 }}>
            {heist
              ? won
                ? 'Teamwork! Run it back?'
                : 'So close. Swap teams and go again?'
              : gapToFirst > 0
                ? `Only ${gapToFirst} points from 1st. One more?`
                : won
                  ? 'Unstoppable. Defend the crown?'
                  : 'Great run. Go again?'}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 'auto' }}>
          <button className="btn ghost" style={{ flex: 1 }} onClick={share}>
            Share
          </button>
          <button className="btn mint" style={{ flex: 2 }} onClick={isHost ? onRematch : onLeave}>
            {isHost ? '↻ Rematch' : 'Leave'}
          </button>
        </div>
        {!isHost && <p className="sub" style={{ textAlign: 'center', margin: 0 }}>Waiting for the host to start a rematch…</p>}
      </div>
      <AnimatePresence>
        {streakOpen && reward && (
          <motion.div className="screen light" style={{ position: 'fixed', zIndex: 70, alignItems: 'center', justifyContent: 'center', textAlign: 'center' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -40 }}>
            <motion.div initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="flame-big">
              🔥
            </motion.div>
            <motion.h1 className="title-xl" style={{ color: 'var(--orange)', fontSize: 72 }} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }}>
              <Counter value={reward.after.streak} duration={900} />
            </motion.h1>
            <h2 className="title-l" style={{ marginBottom: 8 }}>day streak!</h2>
            <p className="sub" style={{ maxWidth: 300, margin: '0 auto 20px' }}>
              {reward.after.streak === 1 ? 'Day one. Come back tomorrow to keep the fire going.' : `You have moved ${reward.after.streak} days in a row. Keep it alive tomorrow!`}
            </p>
            <div className="week" style={{ marginBottom: 28 }}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                <motion.div key={i} className={`d ${i < Math.min(7, reward.after.streak) ? 'on' : ''}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5 + i * 0.07, type: 'spring', stiffness: 500, damping: 20 }}>
                  {d}
                </motion.div>
              ))}
            </div>
            <button className="btn" style={{ width: 'min(100%, 360px)' }} onClick={() => setStreakOpen(false)}>
              Continue
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
