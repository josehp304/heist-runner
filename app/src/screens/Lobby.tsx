import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import QRCode from 'qrcode';
import type { ArenaSize, ClientMsg, GameKind, Mode, Snapshot } from '@shared/types';
import { RULES } from '@shared/config';
import { Avatar } from '../components/bits';
import { RulesSheet } from '../components/Rules';
import { sfx } from '../lib/fx';

const spring = { type: 'spring' as const, stiffness: 500, damping: 28 };

export function Lobby({
  snap,
  code,
  youId,
  send,
  simulate,
  setSimulate,
  hasFix,
  locError,
  onLeave,
}: {
  snap: Snapshot | null;
  code: string;
  youId: string;
  send: (m: ClientMsg) => void;
  simulate: boolean;
  setSimulate: (v: boolean) => void;
  hasFix: boolean;
  locError: string | null;
  onLeave: () => void;
}) {
  const [qr, setQr] = useState('');
  const [rules, setRules] = useState(false);
  const link = `${location.origin}/?room=${code}`;
  useEffect(() => {
    QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#4B4B4B', light: '#FFFFFF' } }).then(setQr);
  }, [link]);

  const players = snap?.players.filter((p) => !p.bot) ?? [];
  const me = players.find((p) => p.id === youId);
  const isHost = snap?.hostId === youId;
  const settings = snap?.settings;
  const heist = settings?.game === 'heist';
  // Heist ignores mode, so a leftover Practice setting does not apply
  const practice = !heist && settings?.mode === 'practice';
  const maxHunters = Math.max(RULES.heist.minHunters, players.length - 1);
  const hunters = Math.min(Math.max(settings?.hunters ?? 1, RULES.heist.minHunters), maxHunters);
  const runners = Math.max(0, players.length - hunters);
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const teamLine = `${plural(hunters, 'Hunter')} vs ${plural(runners, 'Runner')}`;
  const paths = snap?.pathsStatus ?? 'none';
  // wait for the path lookup (it takes a few seconds) so loot doesn't land on private ground
  const canStart = isHost && hasFix && paths !== 'loading' && (practice || players.length >= 2);
  const [prevCount, setPrevCount] = useState(players.length);
  useEffect(() => {
    if (players.length > prevCount) sfx.join();
    setPrevCount(players.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [players.length]);

  const setSize = (size: ArenaSize) => send({ t: 'settings', settings: { size } });
  const setMode = (mode: Mode) => send({ t: 'settings', settings: { mode } });
  const setGame = (game: GameKind) => {
    sfx.tap();
    send({ t: 'settings', settings: { game } });
  };
  const setHunters = (n: number) => {
    sfx.tap();
    send({ t: 'settings', settings: { hunters: Math.min(Math.max(n, RULES.heist.minHunters), maxHunters) } });
  };
  const share = async () => {
    sfx.tap();
    if (navigator.share) await navigator.share({ title: 'Treasure Rush', text: `Join my Treasure Rush room ${code}`, url: link }).catch(() => {});
    else await navigator.clipboard?.writeText(link);
  };

  return (
    <div className="screen light">
      <div className="center-col">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button className="btn ghost small" onClick={onLeave}>
            ← Leave
          </button>
          <div className="eyebrow" style={{ color: 'var(--text-3)' }}>
            {heist ? 'Heist room' : practice ? 'Practice room' : 'Room code'}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn ghost small" onClick={() => setRules(true)} aria-label="How to play">
              ?
            </button>
            <button className="btn ghost small" onClick={share}>
              Share
            </button>
          </div>
        </div>

        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="room-code" style={{ color: 'var(--green)', textShadow: '0 4px 0 var(--green-edge)' }}>
          {code}
        </motion.div>
        {!practice && <div className="qr" style={{ border: '2px solid var(--line)', borderBottomWidth: 4 }}>{qr && <img src={qr} alt={`QR code to join room ${code}`} />}</div>}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
          <h3 style={{ fontSize: 18 }}>Players</h3>
          <span className="sub num">{players.length} / 12</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <AnimatePresence>
            {players.map((p) => (
              <motion.div
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.7, y: 10 }}
                animate={{ opacity: p.connected ? 1 : 0.45, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={spring}
                className="player-row"
              >
                <Avatar name={p.name} color={p.color} />
                <div style={{ flex: 1, fontWeight: 800, fontSize: 17 }}>
                  {p.name} {p.id === youId && <span className="sub">(you)</span>}
                </div>
                {p.isHost && <span className="tag-chip host">Host</span>}
                {p.ready && <span className="tag-chip ready">Ready</span>}
              </motion.div>
            ))}
          </AnimatePresence>
          {practice && (
            <div className="player-row" style={{ borderStyle: 'dashed' }}>
              <div className="avatar" style={{ background: 'var(--red)' }}>
                👹
              </div>
              <div style={{ flex: 1, fontWeight: 800 }}>Shade Bot</div>
              <span className="tag-chip" style={{ background: 'var(--red-soft)', color: 'var(--red-edge)' }}>
                Hunter
              </span>
            </div>
          )}
        </div>

        {isHost && settings && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!practice ? (
              <>
                <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Game</div>
                <div className="seg">
                  <button className={!heist ? 'on' : ''} onClick={() => setGame('classic')}>
                    <span style={{ display: 'block' }}>Classic</span>
                    <span style={{ display: 'block', fontSize: 11, opacity: 0.7 }}>grab and bank loot</span>
                  </button>
                  <button className={heist ? 'on' : ''} onClick={() => setGame('heist')}>
                    <span style={{ display: 'block' }}>Heist</span>
                    <span style={{ display: 'block', fontSize: 11, opacity: 0.7 }}>team vs Hunters</span>
                  </button>
                </div>
              </>
            ) : null}
            {heist && (
              <>
                <div className="sub" style={{ fontSize: 13, color: 'var(--text-2)', margin: 0 }}>
                  Runners crack a vault and carry the bag to the bank. Hunters tag them out before they get there.
                </div>
                <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Hunters</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <button className="btn ghost small" aria-label="Fewer Hunters" disabled={hunters <= RULES.heist.minHunters} onClick={() => setHunters(hunters - 1)}>
                    −
                  </button>
                  <div className="num" style={{ fontWeight: 900, fontSize: 22, minWidth: 28, textAlign: 'center', color: 'var(--red)' }}>
                    {hunters}
                  </div>
                  <button className="btn ghost small" aria-label="More Hunters" disabled={hunters >= maxHunters} onClick={() => setHunters(hunters + 1)}>
                    +
                  </button>
                  <div style={{ flex: 1, textAlign: 'right', fontWeight: 800 }}>
                    <span style={{ color: 'var(--red)' }}>{plural(hunters, 'Hunter')}</span> vs <span style={{ color: 'var(--green-ink)' }}>{plural(runners, 'Runner')}</span>
                  </div>
                </div>
              </>
            )}
            <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Arena</div>
            <div className="seg">
              {(['small', 'medium', 'large'] as const).map((s) => (
                <button key={s} className={settings.size === s ? 'on' : ''} onClick={() => setSize(s)}>
                  <span style={{ display: 'block' }}>{s === 'small' ? 'Small' : s === 'medium' ? 'Medium' : 'Large'}</span>
                  <span style={{ display: 'block', fontSize: 11, opacity: 0.7 }}>{s === 'small' ? '200 m' : s === 'medium' ? '300 m' : '450 m'}</span>
                </button>
              ))}
            </div>
            {!practice && !heist && (
              <>
                <div className="eyebrow" style={{ color: 'var(--text-3)' }}>Mode</div>
                <div className="seg">
                  <button className={settings.mode === 'quick' ? 'on' : ''} onClick={() => setMode('quick')}>
                    <span style={{ display: 'block' }}>Quick</span>
                    <span style={{ display: 'block', fontSize: 11, opacity: 0.7 }}>random Hunter</span>
                  </button>
                  <button className={settings.mode === 'series' ? 'on' : ''} onClick={() => setMode('series')}>
                    <span style={{ display: 'block' }}>Series</span>
                    <span style={{ display: 'block', fontSize: 11, opacity: 0.7 }}>everyone hunts once</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {!isHost && heist && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div style={{ fontWeight: 900 }}>🦹 Heist</div>
              <div style={{ fontWeight: 800 }}>
                <span style={{ color: 'var(--red)' }}>{plural(hunters, 'Hunter')}</span> vs <span style={{ color: 'var(--green-ink)' }}>{plural(runners, 'Runner')}</span>
              </div>
            </div>
            <div className="sub" style={{ fontSize: 13, color: 'var(--text-2)', margin: 0 }}>
              Runners crack a vault and carry the bag to the bank. Hunters tag them out. Tap ? for the rules.
            </div>
          </div>
        )}

        {isHost && !practice && (
          <a className="btn ghost small" href={`/?tv=${code}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
            📺 Open TV view for a projector
          </a>
        )}

        <label className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
          <input type="checkbox" checked={simulate} onChange={(e) => setSimulate(e.target.checked)} style={{ width: 22, height: 22, accentColor: 'var(--green)' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800 }}>Demo movement</div>
            <div className="sub" style={{ fontSize: 13 }}>Move with arrow keys / WASD or tap the map instead of GPS</div>
          </div>
        </label>

        {locError && !simulate && <div className="toast red">{locError}</div>}

        {hasFix && paths !== 'none' && (
          <div className="sub" style={{ fontSize: 13, textAlign: 'center', color: paths === 'failed' ? 'var(--orange-edge)' : undefined }}>
            {paths === 'loading' && '🗺️ Finding public paths near the host…'}
            {paths === 'ready' && '✅ Treasure and Vaults will spawn only on public roads and paths'}
            {paths === 'failed' && "⚠️ Couldn't load the paths map — treasure may land off-path. Skip any you can't reach."}
          </div>
        )}

        <div className="sticky-foot">
          {isHost ? (
            <button
              className="btn block mint"
              disabled={!canStart}
              onClick={() => {
                sfx.tap();
                send({ t: 'start' });
              }}
            >
              {!hasFix
                ? 'Finding your location…'
                : paths === 'loading'
                  ? 'Mapping public paths…'
                  : !practice && players.length < 2
                    ? heist
                      ? 'Heist needs 2+ players…'
                      : 'Waiting for players…'
                    : heist
                      ? `▶ Start the heist (${teamLine})`
                      : '▶ Start the hunt'}
            </button>
          ) : (
            <button
              className={`btn block ${me?.ready ? 'ghost' : 'mint'}`}
              onClick={() => {
                sfx.tap();
                send({ t: 'ready', ready: !me?.ready });
              }}
            >
              {me?.ready ? 'Ready ✓ — waiting for host' : "I'm ready"}
            </button>
          )}
        </div>
      </div>
      <AnimatePresence>{rules && <RulesSheet game={heist ? 'heist' : 'classic'} onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
