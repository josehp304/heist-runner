import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import QRCode from 'qrcode';
import type { GameEvent, Results, ServerMsg, Snapshot } from '@shared/types';
import { GameSocket } from '../lib/net';
import { GameMap } from '../components/GameMap';
import { Avatar, Confetti, fmtTime, Pip } from '../components/bits';
import { sfx, unlockAudio } from '../lib/fx';

const spring = { type: 'spring' as const, stiffness: 420, damping: 32 };

/** Big-screen view for a projector: the safe public view, live leaderboard, join QR. */
export function TV({ code }: { code: string }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [qr, setQr] = useState('');
  const [sock, setSock] = useState<GameSocket | null>(null);
  const [banner, setBanner] = useState<{ id: number; text: string; tone: string } | null>(null);
  const [, tick] = useState(0);
  // Heist: catches per Hunter, counted from 'eliminated' events (results carry the final numbers)
  const [catches, setCatches] = useState<Record<string, number>>({});
  const roundRef = useRef(0);
  const link = `${location.origin}/?room=${code}`;

  useEffect(() => {
    QRCode.toDataURL(link, { margin: 1, width: 480, color: { dark: '#4B4B4B', light: '#FFFFFF' } }).then(setQr);
  }, [link]);

  useEffect(() => {
    const s = new GameSocket(code, { t: 'join', name: 'TV', color: '#fff', deviceId: 'tv', spectate: true });
    setSock(s);
    const show = (text: string, tone: string) => setBanner({ id: Date.now(), text, tone });
    const off = s.on((m: ServerMsg) => {
      if (m.t === 'snap') {
        setSnap(m.s);
        if (m.s.phase === 'headstart' && roundRef.current !== m.s.round) {
          roundRef.current = m.s.round;
          setCatches({});
        }
        if (m.s.phase !== 'ended') setResults(null);
      } else if (m.t === 'results') setResults(m.r);
      else if (m.t === 'ev') {
        const e: GameEvent = m.e;
        if (e.type === 'ping') {
          sfx.ping();
          show('📡 PING — every Runner revealed', 'violet');
        } else if (e.type === 'tagged') {
          sfx.tagMade();
          show('🎯 TAGGED!', 'red');
        } else if (e.type === 'zoneNext') {
          sfx.zoneWarn();
          show('⚠️ The zone shrinks in 30 s', 'red');
        } else if (e.type === 'frenzy') {
          sfx.frenzy();
          show('🔥 FRENZY — double treasure', 'gold');
        } else if (e.type === 'phase' && e.phase === 'playing') {
          sfx.countdown(true);
          show('The hunt is on!', 'red');
        } else if (e.type === 'reveal') show('👹 Hunter caught camping — revealed!', 'red');
        // Heist (none of these carry a Runner position; alerts carry only the objective's)
        else if (e.type === 'heistAlert') {
          sfx.zoneWarn();
          show(e.kind === 'crack' ? '🚨 A vault is being cracked!' : '🚨 A reboot has started!', 'violet');
        } else if (e.type === 'heistCracked') {
          sfx.publicTreasure();
          show('💰 VAULT CRACKED — the bag is out!', 'gold');
        } else if (e.type === 'bagPicked') {
          sfx.collect(true);
          show('👜 A Runner has the bag!', 'gold');
        } else if (e.type === 'eliminated') {
          sfx.tagMade();
          setCatches((c) => ({ ...c, [e.hunterId]: (c[e.hunterId] ?? 0) + 1 }));
          show(e.droppedBag ? '🎯 CAUGHT — the bag is down!' : '🎯 CAUGHT!', 'red');
        } else if (e.type === 'rebooted') {
          sfx.powerup();
          show('🔁 A Runner is back in!', 'mint');
        } else if (e.type === 'heistEnd') {
          sfx.win();
          show(e.winner === 'runners' ? '💰 RUNNERS WIN!' : '👹 HUNTERS WIN!', e.winner === 'runners' ? 'gold' : 'red');
        }
      }
    });
    const t = setInterval(() => tick((x) => x + 1), 500);
    return () => {
      off();
      s.close();
      clearInterval(t);
    };
  }, [code]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3000);
    return () => clearTimeout(t);
  }, [banner]);

  const now = sock?.serverNow() ?? Date.now();
  const players = (snap?.players ?? []).filter((p) => !p.bot || p.role === 'hunter');
  // after the match the final results are the source of truth (same order as every phone)
  const board = results
    ? results.rows.map((r) => ({ id: r.id, name: r.name, color: r.color, role: r.role, score: r.score }))
    : [...players].sort((a, b) => b.score - a.score);
  const live = snap?.phase === 'headstart' || snap?.phase === 'playing';
  const heistResult = results?.heist ?? null;
  const isHeist = !!heistResult || (!!snap?.heist && live);
  const teams = isHeist
    ? (['runner', 'hunter'] as const).map((role) => {
        const members = results
          ? results.rows.filter((r) => r.role === role).map((r) => ({ id: r.id, name: r.name, color: r.color, catches: r.tagsMade }))
          : (snap?.players ?? []).filter((p) => p.role === role).map((p) => ({ id: p.id, name: p.name, color: p.color, catches: catches[p.id] ?? 0 }));
        return { role, members };
      })
    : [];
  const runnerState = (id: string) => snap?.heist?.runners.find((r) => r.id === id);
  const timeLeft = snap ? (snap.phase === 'headstart' ? snap.headstartEndsAt - now : snap.endsAt - now) : 0;

  return (
    <div className="game" style={{ background: 'var(--bg)' }} onClick={unlockAudio}>
      {live && snap && <GameMap snap={snap} myPos={null} myColor="#fff" follow={false} fitZone now={now} />}
      {!live && (
        <div className="screen light" style={{ alignItems: 'center', justifyContent: 'center', right: 420 }}>
          {results ? (
            <div style={{ textAlign: 'center' }}>
              <Confetti />
              <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Round {results.round} · {heistResult ? 'Heist' : 'Winner'}</div>
              {heistResult ? (
                <h1 style={{ fontSize: 96, color: heistResult.winner === 'runners' ? 'var(--green)' : 'var(--red)', textShadow: `0 6px 0 ${heistResult.winner === 'runners' ? 'var(--green-edge)' : 'var(--red-edge)'}` }}>
                  {heistResult.winner === 'runners' ? 'RUNNERS WIN' : 'HUNTERS WIN'}
                </h1>
              ) : (
                <h1 style={{ fontSize: 96, color: 'var(--yellow)', textShadow: '0 6px 0 var(--yellow-edge)' }}>{results.rows[0]?.name}</h1>
              )}
              <p className="sub" style={{ fontSize: 22 }}>
                {heistResult
                  ? `${{ banked: 'The bag was banked', eliminated: 'Every Runner was caught', time: 'Time ran out', noVaults: 'No vaults left to crack', abandoned: 'The other team left the match' }[heistResult.reason]} · ${heistResult.vaultsCracked} vaults cracked · ${heistResult.reboots} reboots`
                  : `${results.rows[0]?.score} points`}{' '}
                · {results.rows.reduce((a, r) => a + r.distanceM, 0)} m run together · {results.rows.reduce((a, r) => a + r.kcal, 0)} kcal
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 48 }}>
              <div style={{ background: 'var(--bg)', padding: 18, borderRadius: 28, width: 340, height: 340, border: '2px solid var(--line)', borderBottomWidth: 4 }}>
                {qr && <img src={qr} alt="Join QR code" style={{ width: '100%', height: '100%' }} />}
              </div>
              <div>
                <Pip mood="cheer" size={120} />
                <div className="eyebrow" style={{ color: 'var(--text-3)', fontSize: 18 }}>Scan to join · or enter code</div>
                <div className="room-code" style={{ fontSize: 120, textAlign: 'left', color: 'var(--green)', textShadow: '0 6px 0 var(--green-edge)' }}>{code}</div>
                <div className="sub" style={{ fontSize: 20 }}>{location.host}</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* sidebar */}
      <div className="glass" style={{ position: 'absolute', top: 16, right: 16, bottom: 16, width: 388, borderRadius: 28, padding: 22, background: 'var(--bg)', color: 'var(--text)', border: '2px solid var(--line)', borderBottomWidth: 4, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', gap: 16, zIndex: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Treasure Rush</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--green)', letterSpacing: '0.1em' }}>{code}</div>
          </div>
          {live && (
            <div style={{ textAlign: 'right' }}>
              <div className="eyebrow" style={{ color: snap?.frenzy ? 'var(--orange)' : 'var(--text-3)' }}>
                {snap?.phase === 'headstart' ? 'Head start' : snap?.frenzy ? 'Frenzy' : 'Time left'}
              </div>
              <div className="num" style={{ fontSize: 44, fontWeight: 900 }}>{fmtTime(timeLeft)}</div>
            </div>
          )}
        </div>
        {live && snap && snap.phase === 'playing' && (
          <div style={{ display: 'flex', gap: 10 }}>
            <div className="card" style={{ flex: 1, padding: 12 }}>
              <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Next ping</div>
              <div className="num" style={{ fontSize: 26, fontWeight: 900, color: 'var(--purple-edge)' }}>{fmtTime(snap.nextPingAt - now)}</div>
            </div>
            <div className="card" style={{ flex: 1, padding: 12 }}>
              <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Zone</div>
              <div className="num" style={{ fontSize: 26, fontWeight: 900, color: 'var(--blue)' }}>{Math.round(snap.zone?.radius ?? 0)} m</div>
            </div>
          </div>
        )}
        {isHeist && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
            {teams.map((t) => {
              const hunters = t.role === 'hunter';
              const winner = heistResult && heistResult.winner === (hunters ? 'hunters' : 'runners');
              const active = hunters ? 0 : t.members.filter((m) => runnerState(m.id)?.status !== 'eliminated').length;
              return (
                <div key={t.role} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="eyebrow" style={{ color: hunters ? 'var(--red)' : 'var(--green-ink)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>
                      {hunters ? '👹 Hunters' : '💰 Runners'}
                      {winner ? ' · WIN' : ''}
                    </span>
                    {!hunters && !results && <span>{active} of {t.members.length} in</span>}
                    {hunters && (
                      <span>
                        {/* from the snapshot, so a reloaded TV is right: every out Runner was caught, and so was every rebooted one */}
                        {results
                          ? t.members.reduce((n, m) => n + m.catches, 0)
                          : (snap?.heist?.runners ?? []).reduce((n, r) => n + (r.status === 'eliminated' ? 1 : 0) + (r.rebooted ? 1 : 0), 0)}{' '}
                        catches
                      </span>
                    )}
                  </div>
                  <AnimatePresence>
                    {t.members.map((m) => {
                      const st = hunters ? undefined : runnerState(m.id);
                      const out = !results && st?.status === 'eliminated';
                      return (
                        <motion.div key={m.id} layout transition={spring} initial={{ opacity: 0, x: 30 }} animate={{ opacity: out ? 0.45 : 1, x: 0 }} className="player-row" style={{ background: hunters ? 'var(--red-soft)' : undefined, borderColor: hunters ? 'var(--red)' : undefined }}>
                          <Avatar name={m.name} color={hunters ? 'var(--red)' : m.color} size={36} />
                          <span style={{ flex: 1, fontWeight: 800, textDecoration: out ? 'line-through' : undefined }}>{m.name}</span>
                          {hunters ? (
                            <span className="num" style={{ fontWeight: 900, fontSize: 20 }}>🎯 {m.catches}</span>
                          ) : (
                            <span style={{ fontWeight: 900, fontSize: 18 }}>
                              {st?.carrying ? '👜 ' : ''}
                              {results ? '' : out ? 'OUT' : 'IN'}
                            </span>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  {t.members.length === 0 && <div className="sub">Nobody yet</div>}
                </div>
              );
            })}
          </div>
        )}
        {!isHeist && <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Leaderboard</div>}
        {!isHeist && <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto' }}>
          <AnimatePresence>
            {board.map((p, i) => (
              <motion.div key={p.id} layout transition={spring} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="player-row" style={{ background: p.role === 'hunter' ? 'var(--red-soft)' : undefined, borderColor: p.role === 'hunter' ? 'var(--red)' : undefined }}>
                <span style={{ fontWeight: 900, width: 24, color: i === 0 ? 'var(--yellow-edge)' : 'var(--text-3)' }}>{i + 1}</span>
                <Avatar name={p.name} color={p.role === 'hunter' ? 'var(--red)' : p.color} size={36} />
                <span style={{ flex: 1, fontWeight: 800 }}>
                  {p.name}
                  {p.role === 'hunter' && live ? ' 👹' : ''}
                </span>
                <span className="num" style={{ fontWeight: 900, fontSize: 20 }}>{p.score}</span>
              </motion.div>
            ))}
          </AnimatePresence>
          {board.length === 0 && <div className="sub">Waiting for players…</div>}
        </div>}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(snap?.feed ?? []).slice(-4).map((f) => (
            <div key={f.at + f.text} className="feed-item" style={{ maxWidth: 'none', fontSize: 14 }}>
              {f.text}
            </div>
          ))}
        </div>
      </div>

      <div style={{ position: 'absolute', top: 28, left: 0, right: 420, display: 'flex', justifyContent: 'center', zIndex: 30, pointerEvents: 'none' }}>
        <AnimatePresence>
          {banner && (
            <motion.div key={banner.id} className={`toast ${banner.tone}`} style={{ fontSize: 32, padding: '18px 32px', borderRadius: 24 }} initial={{ opacity: 0, y: -30, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={spring}>
              {banner.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {snap?.frenzy && <div className="frenzy-glow" />}
    </div>
  );
}
