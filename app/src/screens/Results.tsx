import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import type { Results as R } from '@shared/types';
import { Avatar, Confetti, Counter, Pip } from '../components/bits';
import { levelFromXp, type MatchReward } from '../lib/profile';
import { sfx } from '../lib/fx';

const spring = { type: 'spring' as const, stiffness: 300, damping: 22 };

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
  const won = meIdx === 0;
  const [xpFill, setXpFill] = useState(reward ? levelFromXp(reward.before.xp) : null);

  useEffect(() => {
    if (won) sfx.win();
    if (!reward) return;
    const t = setTimeout(() => setXpFill(levelFromXp(reward.after.xp)), 900);
    return () => clearTimeout(t);
  }, [won, reward]);

  const top3 = [rows[1], rows[0], rows[2]];
  const heights = [140, 190, 110];
  const gapToFirst = me && meIdx > 0 ? rows[0].score - me.score : 0;
  const levelUp = reward && levelFromXp(reward.after.xp).level > levelFromXp(reward.before.xp).level;
  const share = async () => {
    if (!me) return;
    const text = `I scored ${me.score} in Treasure Rush as ${me.role === 'hunter' ? 'the Hunter' : 'a Runner'} — ${me.distanceM} m covered, ${me.kcal} kcal burned. 🏃💎`;
    if (navigator.share) await navigator.share({ title: 'Treasure Rush', text }).catch(() => {});
    else await navigator.clipboard?.writeText(text);
  };

  return (
    <div className="screen light">
      {won && <Confetti />}
      <div className="center-col">
        <div style={{ textAlign: 'center' }}>
          <div className="eyebrow">Round {results.round} · Final</div>
          <motion.h1 className="title-xl" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring}>
            {won ? 'You won! 🏆' : me ? `#${meIdx + 1} place` : 'Match over'}
          </motion.h1>
        </div>

        <div className="podium">
          {top3.map((r, i) =>
            r ? (
              <motion.div key={r.id} className="col" initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ ...spring, delay: 0.2 + [1, 0, 2][i] * 0.25 }}>
                <Avatar name={r.name} color={r.role === 'hunter' ? '#F43F5E' : r.color} size={44} />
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
        </div>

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
              <Avatar name={r.name} color={r.role === 'hunter' ? '#F43F5E' : r.color} size={34} />
              <span style={{ flex: 1, fontWeight: 800 }}>
                {r.name} {r.role === 'hunter' && <span className="sub">· Hunter</span>}
              </span>
              <span className="num" style={{ fontWeight: 900 }}>{r.score}</span>
              {series && <span className="sub num" style={{ fontSize: 12 }}>Σ {r.total}</span>}
            </motion.div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <Pip mood={won ? 'cheer' : 'happy'} size={64} />
          <div style={{ fontWeight: 800 }}>
            {gapToFirst > 0 ? `Only ${gapToFirst} points from 1st. One more?` : won ? 'Unstoppable. Defend the crown?' : 'Great run. Go again?'}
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
    </div>
  );
}
