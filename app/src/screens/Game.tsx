import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { bearing, distance, distanceToSegment, type LatLng } from '@shared/geo';
import { POWER_UP_INPUT, RULES } from '@shared/config';
import type { ClientMsg, LocationReportKind, Snapshot } from '@shared/types';
import { POWER_INFO, powerLabel } from '../lib/powerups';
import { GameMap } from '../components/GameMap';
import { Counter, fmtTime } from '../components/bits';
import { haptic, isMuted, setMuted, sfx } from '../lib/fx';

export interface Toast {
  id: number;
  text: string;
  tone: 'gold' | 'red' | 'violet' | 'mint';
}

const spring = { type: 'spring' as const, stiffness: 520, damping: 30 };

export function Game({
  snap,
  myPos,
  myColor,
  send,
  onExit,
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
  onExit: () => void;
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
  /** a power-up that needs a pick from a list */
  const [picker, setPicker] = useState<null | 'runner' | 'nearbyRunner' | 'vault'>(null);
  /** a power-up placed on the map: barricade (2 taps) or bait (1 tap) */
  const [placing, setPlacing] = useState<null | { kind: 'line' | 'point'; pts: LatLng[] }>(null);
  const [trapSeen, setTrapSeen] = useState(0);
  const [confirmExit, setConfirmExit] = useState(false);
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
  const secs = (until: number | undefined) => Math.ceil(((until ?? 0) - now) / 1000);
  const jammed = isHunter && (me?.jammedUntil ?? 0) > now;
  const exposed = !isHunter && (me?.exposedUntil ?? 0) > now;
  const powerUp = me?.powerUp ?? null;

  // nearest barricade that would cost me points (display helper; the server decides crossings)
  const barWarn = (() => {
    if (!myPos || snap.phase !== 'playing') return null;
    let best: number | null = null;
    for (const b of snap.barricades) {
      if (b.ownerId === me?.id) continue;
      const d = distanceToSegment(myPos, b.a, b.b);
      if (d <= RULES.barricadeWarnM && (best == null || d < best)) best = d;
    }
    return best == null ? null : Math.round(best);
  })();
  const warned = barWarn != null;
  useEffect(() => {
    if (!warned) return;
    sfx.zoneWarn();
    haptic('double');
  }, [warned]);

  const activatePower = () => {
    if (!powerUp) return;
    sfx.tap();
    const input = POWER_UP_INPUT[powerUp];
    if (input === 'line' || input === 'point') setPlacing({ kind: input, pts: [] });
    else if (input) setPicker(input);
    else send({ t: 'powerup' });
  };
  const sendPower = (msg: { target?: string; points?: LatLng[] }) => {
    send({ t: 'powerup', ...msg });
    setPicker(null);
    setPlacing(null);
  };
  const addPoint = (p: LatLng) => {
    haptic('light');
    setPlacing((pl) => (pl ? { ...pl, pts: pl.kind === 'point' || pl.pts.length >= 2 ? [p] : [...pl.pts, p] } : pl));
  };
  const placeReady = !!placing && placing.pts.length === (placing.kind === 'line' ? 2 : 1);
  // drop stale UI if the power-up is gone (used, or the match moved on)
  useEffect(() => {
    if (!powerUp) {
      setPicker(null);
      setPlacing(null);
    }
  }, [powerUp]);
  const myRank = leaderboard.findIndex((p) => p.id === me?.id) + 1;

  /* ---------- Heist (only when snap.heist is set) ---------- */
  const heist = snap.heist;
  const heistMe = heist && me ? heist.runners.find((r) => r.id === me.id) ?? null : null;
  const iAmOut = heistMe?.status === 'eliminated';
  const iCarry = !!heistMe?.carrying;
  const heistActive = heist ? heist.runners.filter((r) => r.status === 'active').length : 0;
  const heistOut = heist ? heist.runners.length - heistActive : 0;
  const cracked = heist ? heist.vaults.filter((v) => v.state === 'cracked').length : 0;
  const myAction = heist?.myAction ?? null;
  const actionTotal = myAction ? (myAction.kind === 'crack' ? RULES.heist.crackS : RULES.heist.rebootS) * 1000 * (snap.settings.timeScale || 1) : 1;
  const actionLeft = myAction ? Math.max(0, myAction.endsAt - now) : 0;
  const actionPct = myAction ? Math.min(1, Math.max(0, 1 - actionLeft / actionTotal)) : 0;
  // what I could start right here (display helper only: the server checks the distance again)
  const heistDo = (() => {
    if (!heist || isHunter || !heistMe || iAmOut || myAction || !myPos || snap.phase !== 'playing') return null;
    const R = RULES.heist.objectiveM;
    if (heist.vaults.some((v) => v.state === 'ready' && distance(myPos, v.pos) <= R)) return { action: 'crack' as const, text: '🔓 Crack vault' };
    const canReboot = heist.runners.some((r) => r.status === 'eliminated' && !r.rebooted);
    if (heist.reboot && heist.reboot.endsAt == null && canReboot && distance(myPos, heist.reboot.pos) <= R)
      return { action: 'reboot' as const, text: '♻️ Reboot a teammate' };
    return null;
  })();
  // compass for Runners: the bank when I carry, else the nearest bag on the ground, else the nearest ready vault
  const heistHint = (() => {
    if (!heist || isHunter || !myPos || iAmOut || snap.phase !== 'playing') return null;
    const near = (ps: LatLng[]) => ps.sort((a, b) => distance(myPos, a) - distance(myPos, b))[0] ?? null;
    const mk = (p: LatLng | null, icon: string, color: string) => (p ? { d: Math.round(distance(myPos, p)), b: bearing(myPos, p), icon, color } : null);
    if (iCarry) return mk(heist.bank, '🏦 Bank', 'var(--yellow-ink)');
    const bag = near(heist.bags.filter((b) => !b.carrierId).map((b) => b.pos));
    if (bag) return mk(bag, '💰 Bag', 'var(--yellow-ink)');
    return mk(near(heist.vaults.filter((v) => v.state === 'ready').map((v) => v.pos)), '🔐 Vault', 'var(--green-edge)');
  })();
  const roster = heist
    ? heist.runners.map((r) => ({ ...r, player: snap.players.find((p) => p.id === r.id) }))
    : [];

  const reportTargets: { kind: LocationReportKind; targetId: string; label: string; pos: LatLng; reported: boolean }[] = [];
  if (snap.phase === 'playing') {
    if (heist) {
      for (const v of heist.vaults) {
        if (v.state !== 'cracked' && v.state !== 'cracking') reportTargets.push({ kind: 'heistVault', targetId: v.id, label: 'Vault', pos: v.pos, reported: v.reported });
      }
      if (heist.bank) reportTargets.push({ kind: 'bank', targetId: 'bank', label: 'Bank', pos: heist.bank, reported: heist.bankReported });
      if (heist.reboot && !heist.reboot.endsAt) reportTargets.push({ kind: 'reboot', targetId: 'reboot', label: 'Reboot point', pos: heist.reboot.pos, reported: heist.reboot.reported });
    } else {
      for (const v of snap.vaults) reportTargets.push({ kind: 'vault', targetId: v.id, label: 'Vault', pos: v.pos, reported: !!v.reported });
      for (const t of snap.treasures) {
        if (t.kind === 'mystery') reportTargets.push({ kind: 'power', targetId: t.id, label: 'Power-up', pos: t.pos, reported: !!t.reported });
      }
      if (snap.hunterCrate) reportTargets.push({ kind: 'power', targetId: snap.hunterCrate.id, label: 'Power-up', pos: snap.hunterCrate.pos, reported: snap.hunterCrate.reported });
    }
  }
  const reportTarget = reportTargets
    .filter((target) => !target.reported && myPos && distance(myPos, target.pos) <= RULES.locationReportRangeM)
    .sort((a, b) => distance(myPos!, a.pos) - distance(myPos!, b.pos))[0];

  // compass hints for runners: nearest treasure, and nearest open vault when carrying loot
  const hint = (() => {
    if (!myPos || isHunter || snap.phase !== 'playing' || heist) return null;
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
    <div className={`game ${shaking ? 'shake' : ''} ${iAmOut ? 'heist-out' : ''}`}>
      <GameMap
        now={now}
        snap={blind ? { ...snap, treasures: [], vaults: [], redCircles: [], ping: null, publicTreasure: null, barricades: [], hunterCrate: null } : snap}
        myPos={myPos}
        myColor={myColor}
        onTap={placing ? addPoint : simulate ? onTap : undefined}
        follow={follow && !placing}
        onUserPan={() => setFollow(false)}
        draft={placing}
      />

      <div className={`vignette ${me?.danger && !isHunter ? 'on' : ''}`} />
      {snap.frenzy && <div className="frenzy-glow" />}
      {isHunter && me?.scanBearing != null && <div className="scan-arrow" style={{ transform: `rotate(${me.scanBearing}deg)` }} />}

      {/* top status pill */}
      <div className="hud-top">
        <motion.div layout className={`pill glass ${isHunter ? 'hunter' : 'runner'} ${me?.danger && !isHunter ? 'danger' : ''}`}>
          <span>
            <span className="k">{headstart ? (isHunter ? 'Hunt in' : 'Scatter') : snap.frenzy ? 'Frenzy' : 'Time'}</span>
            <span className="num">{fmtTime(timeLeft)}</span>
          </span>
          <span className="sep" />
          {heist ? (
            <span>
              <span className="k">{isHunter ? 'Caught' : 'Cracked'}</span>
              <span className="num" style={{ color: isHunter ? 'var(--red)' : 'var(--green-edge)' }}>
                {isHunter ? `${heistOut}/${heist.runners.length}` : `${cracked}/${RULES.heist.vaults}`}
              </span>
            </span>
          ) : (
            <span>
              <span className="k">{isHunter ? 'Stolen' : 'Banked'}</span>
              <span className="num" style={{ color: isHunter ? 'var(--red)' : 'var(--green-edge)' }}>
                <Counter value={isHunter ? me?.hunterPoints ?? 0 : me?.banked ?? 0} />
              </span>
            </span>
          )}
          {!headstart && (
            <>
              <span className="sep" />
              <span>
                <span className="k">Ping</span>
                <span className="num" style={{ color: pingIn < 10000 ? 'var(--orange)' : 'var(--blue)' }}>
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
        {iCarry && !iAmOut && <div className="toast gold">💰 You have the bag! Hunters can see you. Get to the bank</div>}
        {me?.outside && <div className="toast red">{snap.heist ? '⚠️ Outside the zone — the Hunters can see you' : '⚠️ Outside the zone — losing treasure, Hunter can see you'}</div>}
        {frozen && <div className="toast red num">❄️ Frozen {Math.ceil(((me?.frozenUntil ?? 0) - now) / 1000)} s</div>}
        {(me?.vehicleUntil ?? 0) > now && <div className="toast red">🚗 Too fast — on foot only</div>}
        {exposed && <div className="toast red num">{me?.exposedWhy === 'bait' ? '🪤' : '🔦'} The Hunter can see you · {secs(me?.exposedUntil)} s</div>}
        {jammed && <div className="toast violet num">📵 Jammed · {secs(me?.jammedUntil)} s</div>}
        {barWarn != null && !placing && (
          <div className="toast red num">🚧 Barricade {barWarn} m away · crossing costs {RULES.barricadePenalty}</div>
        )}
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
        <button className="icon-btn glass" onClick={() => setConfirmExit(true)} aria-label="Exit match" title="Exit match">
          ×
        </button>
      </div>

      {/* bottom dock */}
      <div className="hud-bottom">
        {reportTarget && !placing && (
          <button
            className="btn block ghost"
            onClick={() => send({ t: 'reportLocation', kind: reportTarget.kind, targetId: reportTarget.targetId })}
          >
            Can't reach this {reportTarget.label}? Report location
          </button>
        )}
        {!heist && !isHunter && me && me.bankProgress > 0 && me.carried > 0 && (
          <div className="dock glass" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div style={{ fontWeight: 900 }}>🏦 Banking… stay in the Vault</div>
            <div className="bar">
              <i style={{ width: `${me.bankProgress * 100}%`, background: 'var(--green)' }} />
            </div>
          </div>
        )}
        {heist && iAmOut && (
          <div className="glass heist-banner">
            <div style={{ fontSize: 30 }}>💥</div>
            <div>
              <div style={{ fontWeight: 900 }}>You're out</div>
              <div className="sub" style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>
                {heistMe?.rebooted ? "You're out for this match. Cheer on your team!" : 'A teammate can reboot you at the ♻️ reboot point.'}
              </div>
            </div>
          </div>
        )}
        {myAction && (
          <div className="dock glass heist-hold">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900 }}>
              <span>{myAction.kind === 'crack' ? '🔓 Cracking… stay inside' : '♻️ Rebooting… stay inside'}</span>
              <span className="num">{Math.ceil(actionLeft / 1000)} s</span>
            </div>
            <div className="bar">
              <i style={{ width: `${actionPct * 100}%`, transition: 'width 250ms linear', background: myAction.kind === 'crack' ? 'var(--green)' : 'var(--purple)' }} />
            </div>
          </div>
        )}
        {heistDo && !placing && (
          <motion.button
            key={heistDo.action}
            className={`btn block ${heistDo.action === 'crack' ? 'mint' : 'violet'} pulse-soft`}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={spring}
            onClick={() => {
              sfx.tap();
              haptic('light');
              send({ t: 'heist', action: heistDo.action });
            }}
          >
            {heistDo.text}
          </motion.button>
        )}
        {heistHint && !placing && !myAction && (
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="glass compass" style={{ color: heistHint.color }}>
              <span className="arrow" style={{ transform: `rotate(${heistHint.b}deg)` }}>↑</span>
              <span>{heistHint.icon} {heistHint.d} m</span>
            </div>
          </div>
        )}
        {hint && !placing && (hint.treasure || hint.vault) && (
          <div style={{ display: 'flex', gap: 8 }}>
            {hint.treasure && (
              <div className="glass compass" style={{ color: 'var(--yellow-ink)' }}>
                <span className="arrow" style={{ transform: `rotate(${hint.treasure.b}deg)` }}>↑</span>
                <span>💰 {hint.treasure.d} m</span>
              </div>
            )}
            {hint.vault && (
              <div className="glass compass" style={{ color: 'var(--green-edge)' }}>
                <span className="arrow" style={{ transform: `rotate(${hint.vault.b}deg)` }}>↑</span>
                <span>🏦 {hint.vault.d} m</span>
              </div>
            )}
          </div>
        )}
        {(() => {
          const chips: { k: string; text: string; cls?: string }[] = [];
          if (!isHunter) {
            if (shielded) chips.push({ k: 'sh', text: `🛡️ ${secs(me?.shieldUntil)}s`, cls: 'ready' });
            if (me?.hiddenFromPing) chips.push({ k: 'gh', text: '👻 hidden' });
            if (me?.decoyNext) chips.push({ k: 'de', text: '🎭 decoy set' });
            if ((me?.magnetUntil ?? 0) > now) chips.push({ k: 'mg', text: `🧲 ${secs(me?.magnetUntil)}s`, cls: 'ready' });
            if ((me?.adrenalineUntil ?? 0) > now) chips.push({ k: 'ad', text: `⚡ sprint ×2 · ${secs(me?.adrenalineUntil)}s`, cls: 'ready' });
            if ((me?.spyglassUntil ?? 0) > now) chips.push({ k: 'sp', text: `🔭 ${secs(me?.spyglassUntil)}s`, cls: 'ready' });
            if (me?.quickBank) chips.push({ k: 'qb', text: '🗝️ quick bank', cls: 'ready' });
            if ((me?.trackedPings ?? 0) > 0) chips.push({ k: 'tr', text: `🎯 tracked · ${me?.trackedPings} pings` });
          }
          const mine = snap.barricades.find((b) => b.ownerId === me?.id);
          if (mine) chips.push({ k: 'ba', text: `🚧 ${secs(mine.expiresAt)}s`, cls: 'host' });
          const crate = !heist && isHunter && !powerUp && snap.hunterCrate && myPos ? snap.hunterCrate : null;
          if (placing || (!chips.length && !crate && !(isHunter && powerUp))) return null;
          return (
            <div className="chip-row">
              {chips.map((c) => (
                <span key={c.k} className={`tag-chip ${c.cls ?? ''}`}>{c.text}</span>
              ))}
              {crate && myPos && (
                <div className="glass compass" style={{ color: 'var(--red)' }}>
                  <span className="arrow" style={{ transform: `rotate(${bearing(myPos, crate.pos)}deg)` }}>↑</span>
                  <span>📦 {Math.round(distance(myPos, crate.pos))} m</span>
                </div>
              )}
              {isHunter && powerUp && (
                <motion.button key={powerUp} className="btn small violet" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} disabled={headstart || !!placing} onClick={activatePower}>
                  {powerLabel(powerUp)}
                </motion.button>
              )}
            </div>
          );
        })()}
        {placing && powerUp && (
          <div className="glass place-bar">
            <div style={{ fontWeight: 900 }}>{powerLabel(powerUp)}</div>
            <div className="sub" style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>
              {placing.kind === 'line'
                ? placing.pts.length < 2
                  ? `Tap ${placing.pts.length ? 'the second' : 'two'} point${placing.pts.length ? '' : 's'} on the map to draw a ${RULES.barricadeMinM}–${RULES.barricadeMaxM} m line across a path. Never across a road.`
                  : `Anyone else who crosses it loses ${RULES.barricadePenalty} points. Lasts ${RULES.barricadeS} s.`
                : placing.pts.length
                  ? 'The nearest coin to your tap becomes the trap. Runners will not notice a thing.'
                  : 'Tap a coin on the map to rig it.'}
            </div>
            <div className="row">
              <button className="btn small ghost" onClick={() => setPlacing(null)}>
                Cancel
              </button>
              {placing.pts.length > 0 && (
                <button className="btn small ghost" onClick={() => setPlacing({ ...placing, pts: [] })}>
                  Redo
                </button>
              )}
              <button className="btn small" disabled={!placeReady} onClick={() => sendPower({ points: placing.pts })}>
                Place
              </button>
            </div>
          </div>
        )}
        <div className="dock glass" style={{ gap: isHunter ? 10 : 16 }}>
          {isHunter ? (
            <>
              {/* one stat block: the Tag button needs the room on a 390 px screen */}
              {heist ? (
                <div className="stat">
                  <span className="v num" style={{ color: 'var(--red)' }}>{heistActive}</span>
                  <span className="l">{heistOut} out</span>
                </div>
              ) : (
                <div className="stat">
                  <span className="v num">{me?.hunterPoints ?? 0}</span>
                  <span className="l">Rank #{myRank}</span>
                </div>
              )}
              <div style={{ flex: 1 }} />
              <button className="btn small violet" style={{ padding: '0 12px' }} disabled={scanCd > 0 || headstart || jammed} onClick={() => send({ t: 'ability', ability: 'scan' })}>
                {jammed ? '📵' : `📡 ${scanCd > 0 ? fmtTime(scanCd) : 'Scan'}`}
              </button>
              <button className="btn small ghost" style={{ padding: '0 12px' }} disabled={me?.silentUsed || headstart} onClick={() => send({ t: 'ability', ability: 'silent' })} title="Freeze your red circle for 30 s">
                🤫
              </button>
              <button
                className={`btn crimson ${snap.nearbyRunners.some((r) => r.distance >= 0 && r.distance <= RULES.tagRangeM) ? 'pulse' : ''}`}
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
              {heist ? (
                <div className="roster">
                  {roster.map((r) => (
                    <div key={r.id} className={`ro ${r.status === 'eliminated' ? 'out' : ''} ${r.id === me?.id ? 'me' : ''}`} title={r.player?.name}>
                      <span className="dot" style={{ background: r.player?.color ?? '#fff' }}>
                        {(r.player?.name ?? '?').slice(0, 1).toUpperCase()}
                        {r.carrying && <i className="b">💰</i>}
                        {r.status === 'eliminated' && <i className="x">✕</i>}
                      </span>
                      <span className="st">{r.status === 'eliminated' ? (r.rebooted ? 'gone' : 'out') : r.rebooted ? 'back' : r.id === me?.id ? 'you' : 'in'}</span>
                    </div>
                  ))}
                </div>
              ) : (
              <>
              <div className={`stat ${bagBump ? 'bag-bump' : ''}`} key={bagBump}>
                <span className="v num" style={{ color: 'var(--yellow-ink)' }}>
                  🎒 {me?.carried ?? 0}
                </span>
                <span className="l">In your bag</span>
              </div>
              <div className="stat">
                <span className="v num">#{myRank}</span>
                <span className="l">of {snap.players.length}</span>
              </div>
              </>
              )}
              <div style={{ flex: 1 }} />
              {powerUp ? (
                <motion.button key={powerUp} className="btn small violet" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} disabled={headstart || !!placing || iAmOut} onClick={activatePower}>
                  {powerLabel(powerUp)}
                </motion.button>
              ) : (
                <div className="slot" title={heist ? 'Power-up used' : 'Open a mystery box to get a power-up'}>{heist ? '–' : '?'}</div>
              )}
            </>
          )}
        </div>
      </div>

      {/* hunter tag sheet */}
      <AnimatePresence>
        {tagOpen && isHunter && (
          <>
            <motion.div className="overlay" style={{ background: 'rgba(0,0,0,0.25)', backdropFilter: 'none', WebkitBackdropFilter: 'none' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setTagOpen(false)} />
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
                    {r.name} · {r.distance >= 0 ? `${r.distance} m` : '? m'}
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

      {/* power-up target picker */}
      <AnimatePresence>
        {picker && powerUp && (
          <>
            <motion.div className="overlay" style={{ background: 'rgba(0,0,0,0.25)', backdropFilter: 'none', WebkitBackdropFilter: 'none' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPicker(null)} />
            <motion.div className="sheet glass" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={spring}>
              <div className="grab" />
              <h3 style={{ fontSize: 22, marginBottom: 4 }}>{powerLabel(powerUp)}</h3>
              <p className="sub" style={{ marginTop: 0 }}>{POWER_INFO[powerUp].desc}</p>
              <div className="pick-list">
                {picker === 'runner' &&
                  snap.players
                    .filter((p) => p.role === 'runner' && p.id !== me?.id)
                    .map((p) => {
                      const pos = snap.runnersLive.find((r) => r.id === p.id)?.pos;
                      return (
                        <button key={p.id} className="btn block violet" onClick={() => sendPower({ target: p.id })}>
                          {p.name}
                          {pos && myPos ? ` · ${Math.round(distance(myPos, pos))} m` : ''}
                        </button>
                      );
                    })}
                {picker === 'nearbyRunner' &&
                  (snap.nearbyRunners.filter((r) => r.distance <= RULES.trackerRangeM).length === 0 ? (
                    <div className="sub">No Runners within {RULES.trackerRangeM} m. Get closer.</div>
                  ) : (
                    snap.nearbyRunners.filter((r) => r.distance <= RULES.trackerRangeM).map((r) => (
                      <button key={r.id} className="btn block violet" onClick={() => sendPower({ target: r.id })}>
                        {r.name} · {r.distance >= 0 ? `${r.distance} m` : '? m'}
                      </button>
                    ))
                  ))}
                {picker === 'vault' &&
                  snap.vaults.map((v, i) =>
                    v.open ? (
                      <button key={v.id} className="btn block violet" onClick={() => sendPower({ target: v.id })}>
                        🏦 Vault {i + 1}
                        {myPos ? ` · ${Math.round(distance(myPos, v.pos))} m` : ''}
                      </button>
                    ) : null,
                  )}
              </div>
              <button className="btn block ghost" style={{ marginTop: 8 }} onClick={() => setPicker(null)}>
                Cancel
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* you grabbed the Hunter's bait */}
      <AnimatePresence>
        {exposed && me?.exposedWhy === 'bait' && trapSeen !== me.exposedUntil && (
          <motion.div className="trap-alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setTrapSeen(me.exposedUntil)}>
            <motion.div className="trap-card" initial={{ scale: 0.6, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }}>
              <div className="big">🪤</div>
              <h2 className="title-l" style={{ margin: 0 }}>It was a trap!</h2>
              <p style={{ fontFamily: 'var(--font-body)', lineHeight: 1.45, margin: 0 }}>That coin was fake. The Hunter can see where you are for the next {RULES.baitRevealS} seconds. Move!</p>
              <div className="big-count num">{secs(me.exposedUntil)}</div>
              <button className="btn block crimson" onClick={() => setTrapSeen(me.exposedUntil)}>
                Run!
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* role reveal */}
      <AnimatePresence>
        {headstart && !revealSeen && (
          <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRevealSeen(true)}>
            <motion.div className={`reveal-card ${isHunter ? 'hunter' : 'runner'}`} initial={{ rotateY: 90, scale: 0.8 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.2 }}>
              <div style={{ fontSize: 72 }}>{isHunter ? '👹' : '🏃'}</div>
              <div className="eyebrow" style={{ color: 'rgba(255,255,255,0.85)' }}>
                You are
              </div>
              <h1 className="title-xl">{isHunter ? (heist && hunters.length > 1 ? 'A Hunter' : 'The Hunter') : 'A Runner'}</h1>
              <p style={{ fontFamily: 'var(--font-body)', lineHeight: 1.45, opacity: 0.95 }}>
                {heist
                  ? isHunter
                    ? 'Stay at the start until the hunt begins. Runners show up on every ping, and vaults light up when they start cracking. Touch a Runner, then hit Tag to knock them out.'
                    : `${hunters.map((h) => h.name).join(' & ')} ${hunters.length > 1 ? 'are' : 'is'} hunting. Crack a vault, grab the bag and bring it to the bank. Whoever carries it is visible!`
                  : isHunter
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
            <div className="big-count num" style={{ fontSize: 160, color: isHunter ? 'var(--red)' : 'var(--green)', textShadow: isHunter ? '0 8px 0 var(--red-edge), 0 0 24px #fff' : '0 8px 0 var(--green-edge), 0 0 24px #fff' }}>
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
            <p className="sub" style={{ color: 'rgba(255,255,255,0.7)' }}>Stay at the start point</p>
            <div className="big-count num">{Math.ceil(timeLeft / 1000)}</div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {confirmExit && (
          <>
            <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setConfirmExit(false)} />
            <motion.div className="sheet glass" role="dialog" aria-modal="true" aria-labelledby="exit-title" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={spring}>
              <div className="grab" />
              <h3 id="exit-title" style={{ fontSize: 22, marginBottom: 4 }}>Leave this match?</h3>
              <p className="sub" style={{ marginTop: 0 }}>You’ll return to the home screen. If you’re the last player left, the match will end.</p>
              <button className="btn block crimson" onClick={onExit}>Exit match</button>
              <button className="btn block ghost" style={{ marginTop: 8 }} onClick={() => setConfirmExit(false)}>Keep playing</button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
