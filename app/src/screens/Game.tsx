import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { bearing, distance, type LatLng } from '@shared/geo';
import type { ClientMsg, Snapshot } from '@shared/types';
import { GameMap } from '../components/GameMap';
import { Counter, fmtTime } from '../components/bits';
import { haptic, isMuted, setMuted, sfx } from '../lib/fx';

export interface Toast {
  id: number;
  text: string;
  tone: 'gold' | 'red' | 'violet' | 'mint';
}

const POWER_LABEL: Record<string, string> = { ghost: '👻 Ghost', decoy: '🎭 Decoy', magnet: '🧲 Magnet', shield: '🛡️ Shield' };
const spring = { type: 'spring' as const, stiffness: 520, damping: 30 };

export function Game({
  snap,
  myPos,
  myColor,
  send,
  serverNow,
  onTap,
  toasts,
  bagBump,
  gain,
  shake,
  simulate,
  connection,
}: {
  snap: Snapshot;
  myPos: LatLng | null;
  myColor: string;
  send: (m: ClientMsg) => void;
  serverNow: () => number;
  onTap: (p: LatLng) => void;
  toasts: Toast[];
  bagBump: number;
  gain: { id: number; value: number } | null;
  shake: number;
  simulate: boolean;
  connection: string;
}) {
  const [, force] = useState(0);
  const [follow, setFollow] = useState(true);
  const [tagOpen, setTagOpen] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [revealSeen, setRevealSeen] = useState(false);
  const [shaking, setShaking] = useState(false);
  useEffect(() => {
    if (!shake) return;
    setShaking(true);
    const t = setTimeout(() => setShaking(false), 320);
    return () => clearTimeout(t);
  }, [shake]);

  // keep the screen awake during a match; the lock drops when the tab hides, so re-request it
  useEffect(() => {
    type WL = { release: () => Promise<void> };
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WL> } };
    let lock: WL | null = null;
    const req = () => {
      if (document.visibilityState === 'visible') nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    };
    req();
    document.addEventListener('visibilitychange', req);
    return () => {
      document.removeEventListener('visibilitychange', req);
      void lock?.release().catch(() => {});
    };
  }, []);

  // tick the clock for countdowns
  useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 250);
    return () => clearInterval(t);
  }, []);

  const now = serverNow();
  const me = snap.me;
  const isHunter = me?.role === 'hunter';
  const headstart = snap.phase === 'headstart';
  const hunters = snap.players.filter((p) => p.role === 'hunter');
  const timeLeft = headstart ? snap.headstartEndsAt - now : snap.endsAt - now;
  const pingIn = snap.nextPingAt - now;
  const shielded = (me?.shieldUntil ?? 0) > now;
  const frozen = (me?.frozenUntil ?? 0) > now;
  const scanCd = Math.max(0, (me?.scanReadyAt ?? 0) - now);
  const pt = snap.publicTreasure;
  const leaderboard = [...snap.players].sort((a, b) => b.score - a.score);
  const myRank = leaderboard.findIndex((p) => p.id === me?.id) + 1;

  // compass hints for runners: nearest treasure, and nearest open vault when carrying loot
  const hint = (() => {
    if (!myPos || isHunter || snap.phase !== 'playing') return null;
    const items = [...snap.treasures.map((t) => t.pos), ...(pt?.pos ? [pt.pos] : [])];
    let best: LatLng | null = null;
    for (const p of items) if (!best || distance(myPos, p) < distance(myPos, best)) best = p;
    const vault = snap.vaults.filter((v) => v.open).sort((a, b) => distance(myPos, a.pos) - distance(myPos, b.pos))[0];
    return {
      treasure: best ? { d: Math.round(distance(myPos, best)), b: bearing(myPos, best) } : null,
      vault: vault && (me?.carried ?? 0) > 0 ? { d: Math.round(distance(myPos, vault.pos)), b: bearing(myPos, vault.pos) } : null,
    };
  })();

  // during the head start the Hunter sees a dark screen
  const blind = headstart && isHunter;

  return (
    <div className={`game ${shaking ? 'shake' : ''}`}>
      <GameMap snap={blind ? { ...snap, treasures: [], vaults: [], redCircles: [], ping: null, publicTreasure: null } : snap} myPos={myPos} myColor={myColor} onTap={simulate ? onTap : undefined} follow={follow} onUserPan={() => setFollow(false)} />

      <div className={`vignette ${me?.danger && !isHunter ? 'on' : ''}`} />
      {snap.frenzy && <div className="frenzy-glow" />}
      {isHunter && me?.scanBearing != null && <div className="scan-arrow" style={{ transform: `rotate(${me.scanBearing}deg)` }} />}

      {/* top status pill */}
      <div className="hud-top">
        <motion.div layout className={`pill glass ${me?.danger && !isHunter ? 'danger' : ''}`} style={isHunter ? { background: 'rgba(159,18,57,0.8)' } : undefined}>
          <span>
            <span className="k">{headstart ? (isHunter ? 'Hunt in' : 'Scatter') : snap.frenzy ? 'Frenzy' : 'Time'}</span>
            <span className="num">{fmtTime(timeLeft)}</span>
          </span>
          <span className="sep" />
          <span>
            <span className="k">{isHunter ? 'Stolen' : 'Banked'}</span>
            <span className="num" style={{ color: isHunter ? '#fda4af' : '#34d399' }}>
              <Counter value={isHunter ? me?.hunterPoints ?? 0 : me?.banked ?? 0} />
            </span>
          </span>
          {!headstart && (
            <>
              <span className="sep" />
              <span>
                <span className="k">Ping</span>
                <span className="num" style={{ color: pingIn < 10000 ? '#FFB800' : '#fff' }}>
                  {fmtTime(pingIn)}
                </span>
              </span>
            </>
          )}
        </motion.div>
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} className={`toast ${t.tone}`} initial={{ opacity: 0, y: -14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring}>
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
        {connection !== 'open' && <div className="toast red">Reconnecting…</div>}
        {pt && isHunter && !pt.pos && (
          <div className="toast violet num">💎 Public treasure location in {Math.ceil((pt.revealAt - now) / 1000)} s</div>
        )}
        {me?.outside && <div className="toast red">⚠️ Outside the zone — losing treasure, Hunter can see you</div>}
        {frozen && <div className="toast red num">❄️ Frozen {Math.ceil(((me?.frozenUntil ?? 0) - now) / 1000)} s</div>}
        {(me?.vehicleUntil ?? 0) > now && <div className="toast red">🚗 Too fast — on foot only</div>}
      </div>

      {/* event feed */}
      <div className="feed">
        <AnimatePresence initial={false}>
          {snap.feed.filter((f) => now - f.at < 7000).slice(-2).map((f) => (
            <motion.div key={f.at + f.text} className="feed-item" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={spring}>
              {f.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* side buttons */}
      <div className="side-btns">
        <button
          className="icon-btn glass"
          onClick={() => {
            setMuted(!muted);
            setMutedState(!muted);
          }}
          aria-label="Toggle sound"
        >
          {muted ? '🔇' : '🔊'}
        </button>
        {!follow && (
          <button className="icon-btn glass" onClick={() => setFollow(true)} aria-label="Recenter">
            🎯
          </button>
        )}
      </div>

      {/* bottom dock */}
      <div className="hud-bottom">
        {!isHunter && me && me.bankProgress > 0 && me.carried > 0 && (
          <div className="dock glass" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div style={{ fontWeight: 900 }}>🏦 Banking… stay in the Vault</div>
            <div className="bar">
              <i style={{ width: `${me.bankProgress * 100}%`, background: 'linear-gradient(180deg,#34d399,#10b981)' }} />
            </div>
          </div>
        )}
        {hint && (hint.treasure || hint.vault) && (
          <div style={{ display: 'flex', gap: 8 }}>
            {hint.treasure && (
              <div className="glass compass">
                <span className="arrow" style={{ transform: `rotate(${hint.treasure.b}deg)` }}>↑</span>
                <span>💰 {hint.treasure.d} m</span>
              </div>
            )}
            {hint.vault && (
              <div className="glass compass" style={{ color: '#34d399' }}>
                <span className="arrow" style={{ transform: `rotate(${hint.vault.b}deg)` }}>↑</span>
                <span>🏦 {hint.vault.d} m</span>
              </div>
            )}
          </div>
        )}
        <div className="dock glass" style={{ gap: isHunter ? 10 : 16 }}>
          {isHunter ? (
            <>
              {/* one stat block: the Tag button needs the room on a 390 px screen */}
              <div className="stat">
                <span className="v num">{me?.hunterPoints ?? 0}</span>
                <span className="l">Rank #{myRank}</span>
              </div>
              <div style={{ flex: 1 }} />
              <button className="btn small violet" style={{ padding: '0 12px' }} disabled={scanCd > 0 || headstart} onClick={() => send({ t: 'ability', ability: 'scan' })}>
                📡 {scanCd > 0 ? fmtTime(scanCd) : 'Scan'}
              </button>
              <button className="btn small ghost" style={{ padding: '0 12px' }} disabled={me?.silentUsed || headstart} onClick={() => send({ t: 'ability', ability: 'silent' })} title="Freeze your red circle for 30 s">
                🤫
              </button>
              <button
                className={`btn crimson ${snap.nearbyRunners.some((r) => r.distance <= 25) ? 'pulse' : ''}`}
                disabled={headstart || frozen}
                onClick={() => {
                  sfx.tap();
                  haptic('light');
                  setTagOpen(true);
                }}
              >
                Tag
              </button>
            </>
          ) : (
            <>
              <div className={`stat ${bagBump ? 'bag-bump' : ''}`} key={bagBump}>
                <span className="v num" style={{ color: '#FFB800' }}>
                  🎒 {me?.carried ?? 0}
                </span>
                <span className="l">In your bag</span>
              </div>
              <div className="stat">
                <span className="v num">#{myRank}</span>
                <span className="l">of {snap.players.length}</span>
              </div>
              <div style={{ flex: 1 }} />
              {shielded && <span className="tag-chip ready">🛡️ {Math.ceil(((me?.shieldUntil ?? 0) - now) / 1000)}s</span>}
              {me?.hiddenFromPing && <span className="tag-chip">👻 hidden</span>}
              {me?.powerUp ? (
                <motion.button className="btn small violet" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} disabled={headstart} onClick={() => send({ t: 'powerup' })}>
                  {POWER_LABEL[me.powerUp]}
                </motion.button>
              ) : (
                <div className="slot" title="Open a mystery box to get a power-up">?</div>
              )}
            </>
          )}
        </div>
      </div>

      {/* hunter tag sheet */}
      <AnimatePresence>
        {tagOpen && isHunter && (
          <>
            <motion.div className="overlay" style={{ background: 'rgba(15,23,42,0.4)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setTagOpen(false)} />
            <motion.div className="sheet glass" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={spring}>
              <div className="grab" />
              <h3 style={{ fontSize: 22, marginBottom: 4 }}>Who did you tag?</h3>
              <p className="sub" style={{ marginTop: 0 }}>Touch them first, then pick their name. The server checks you are within 25 m.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '40vh', overflowY: 'auto' }}>
                {snap.nearbyRunners.length === 0 && <div className="sub">No runners within 50 m.</div>}
                {snap.nearbyRunners.map((r) => (
                  <button
                    key={r.id}
                    className="btn block crimson"
                    onClick={() => {
                      send({ t: 'tag', target: r.id });
                      setTagOpen(false);
                    }}
                  >
                    {r.name} · {r.distance} m
                  </button>
                ))}
              </div>
              <button className="btn block ghost" style={{ marginTop: 8 }} onClick={() => setTagOpen(false)}>
                Cancel
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* role reveal */}
      <AnimatePresence>
        {headstart && !revealSeen && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRevealSeen(true)}>
            <motion.div className={`reveal-card ${isHunter ? 'hunter' : 'runner'}`} initial={{ rotateY: 90, scale: 0.8 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.2 }}>
              <div style={{ fontSize: 72 }}>{isHunter ? '👹' : '🏃'}</div>
              <div className="eyebrow" style={{ color: 'rgba(255,255,255,0.8)' }}>
                You are
              </div>
              <h1 className="title-xl">{isHunter ? 'The Hunter' : 'A Runner'}</h1>
              <p style={{ fontFamily: 'var(--font-body)', lineHeight: 1.45, opacity: 0.95 }}>
                {isHunter
                  ? 'Stay at the start until the hunt begins. Runners show up on every ping. Touch them, then hit Tag to steal half their bag.'
                  : `${hunters.map((h) => h.name).join(' & ')} is hunting. Grab treasure, bank it at a Vault, and stay out of the red circle.`}
              </p>
              <div className="big-count num" style={{ fontSize: 64 }}>
                {fmtTime(timeLeft)}
              </div>
              <button className="btn block ghost" onClick={() => setRevealSeen(true)}>
                Got it
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {gain && Date.now() - gain.id < 1200 && (
        <div key={gain.id} className="burst" style={{ left: '22%', bottom: 'calc(130px + var(--safe-bottom))' }}>
          +{gain.value}
        </div>
      )}

      {/* 3-2-1 before the hunt starts */}
      <AnimatePresence>
        {headstart && timeLeft <= 3000 && timeLeft > 0 && (
          <motion.div key={Math.ceil(timeLeft / 1000)} className="overlay" style={{ background: 'transparent', backdropFilter: 'none', pointerEvents: 'none', zIndex: 50 }} initial={{ opacity: 0, scale: 2.2 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ type: 'spring', stiffness: 380, damping: 20 }}>
            <div className="big-count num" style={{ fontSize: 160, color: isHunter ? '#F43F5E' : '#FFB800', textShadow: '0 8px 0 rgba(0,0,0,0.35)' }}>
              {Math.ceil(timeLeft / 1000)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {blind && revealSeen && timeLeft > 3000 && (
        <div className="overlay" style={{ background: 'rgba(2,6,23,0.92)' }}>
          <div style={{ textAlign: 'center', color: '#fff' }}>
            <div style={{ fontSize: 64 }}>🙈</div>
            <h2 className="title-l">Runners are scattering</h2>
            <p className="sub">Stay at the start point</p>
            <div className="big-count num">{Math.ceil(timeLeft / 1000)}</div>
          </div>
        </div>
      )}
    </div>
  );
}
