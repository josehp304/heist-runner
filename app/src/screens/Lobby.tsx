import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import QRCode from 'qrcode';
import type { ArenaSize, ClientMsg, Mode, Snapshot } from '@shared/types';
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
    QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#0F172A', light: '#FFFFFF' } }).then(setQr);
  }, [link]);

  const players = snap?.players.filter((p) => !p.bot) ?? [];
  const me = players.find((p) => p.id === youId);
  const isHost = snap?.hostId === youId;
  const settings = snap?.settings;
  const practice = settings?.mode === 'practice';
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
  const share = async () => {
    sfx.tap();
    if (navigator.share) await navigator.share({ title: 'Treasure Rush', text: `Join my Treasure Rush room ${code}`, url: link }).catch(() => {});
    else await navigator.clipboard?.writeText(link);
  };

  return (
    <div className="screen dark">
      <div className="center-col">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button className="btn ghost small" onClick={onLeave}>
            ← Leave
          </button>
          <div className="eyebrow" style={{ color: '#94a3b8' }}>
            {practice ? 'Practice room' : 'Room code'}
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

        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="room-code">
          {code}
        </motion.div>
        {!practice && <div className="qr">{qr && <img src={qr} alt={`QR code to join room ${code}`} />}</div>}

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
              <div className="avatar" style={{ background: '#F43F5E' }}>
                👹
              </div>
              <div style={{ flex: 1, fontWeight: 800 }}>Shade Bot</div>
              <span className="tag-chip" style={{ color: '#fda4af' }}>
                Hunter
              </span>
            </div>
          )}
        </div>

        {isHost && settings && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="eyebrow" style={{ color: '#94a3b8' }}>Arena</div>
            <div className="seg" style={{ background: '#0f172a' }}>
              {(['small', 'medium', 'large'] as const).map((s) => (
                <button key={s} className={settings.size === s ? 'on' : ''} onClick={() => setSize(s)}>
                  <span style={{ display: 'block' }}>{s === 'small' ? 'Small' : s === 'medium' ? 'Medium' : 'Large'}</span>
                  <span style={{ display: 'block', fontSize: 11, opacity: 0.7 }}>{s === 'small' ? '200 m' : s === 'medium' ? '300 m' : '450 m'}</span>
                </button>
              ))}
            </div>
            {!practice && (
              <>
                <div className="eyebrow" style={{ color: '#94a3b8' }}>Mode</div>
                <div className="seg" style={{ background: '#0f172a' }}>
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

        {isHost && !practice && (
          <a className="btn ghost small" href={`/?tv=${code}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
            📺 Open TV view for a projector
          </a>
        )}

        <label className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
          <input type="checkbox" checked={simulate} onChange={(e) => setSimulate(e.target.checked)} style={{ width: 22, height: 22, accentColor: '#8B5CF6' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800 }}>Demo movement</div>
            <div className="sub" style={{ fontSize: 13 }}>Move with arrow keys / WASD or tap the map instead of GPS</div>
          </div>
        </label>

        {locError && !simulate && <div className="toast red">{locError}</div>}

        {hasFix && paths !== 'none' && (
          <div className="sub" style={{ fontSize: 13, textAlign: 'center', color: paths === 'failed' ? '#f59e0b' : undefined }}>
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
                    ? 'Waiting for players…'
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
      <AnimatePresence>{rules && <RulesSheet onClose={() => setRules(false)} />}</AnimatePresence>
    </div>
  );
}
