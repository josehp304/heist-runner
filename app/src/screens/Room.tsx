import { useCallback, useEffect, useRef, useState } from 'react';
import type { LatLng } from '@shared/geo';
import type { ClientMsg, GameEvent, Results as R, ServerMsg, Snapshot } from '@shared/types';
import { GameSocket } from '../lib/net';
import { LocationSource, getOnce, type Fix } from '../lib/location';
import { haptic, sfx, startMusic, stopMusic } from '../lib/fx';
import { applyMatch, type MatchReward, type Profile } from '../lib/profile';
import { POWER_INFO, powerLabel } from '../lib/powerups';
import { RULES } from '@shared/config';
import { Lobby } from './Lobby';
import { Game, type Toast } from './Game';
import { Results } from './Results';

const isTouch = () => matchMedia('(pointer: coarse)').matches;

export function Room({
  code,
  profile,
  practice,
  onLeave,
  onProfile,
}: {
  code: string;
  profile: Profile;
  practice: boolean;
  onLeave: (err?: string) => void;
  onProfile: (p: Profile) => void;
}) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [results, setResults] = useState<R | null>(null);
  const [reward, setReward] = useState<MatchReward | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [simulate, setSimulate] = useState(practice || !isTouch());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [bagBump, setBagBump] = useState(0);
  const [gain, setGain] = useState<{ id: number; value: number } | null>(null);
  const [shake, setShake] = useState(0);
  const [connection, setConnection] = useState('connecting');

  const sock = useRef<GameSocket | null>(null);
  const loc = useRef<LocationSource | null>(null);
  const snapRef = useRef<Snapshot | null>(null);
  const roundStats = useRef({ round: 0, publicGrabs: 0, rewarded: 0 });
  const toastId = useRef(0);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'gold', ms = 2600) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), ms);
  }, []);

  /** when I last asked to crack/reboot: tells my own heist alert apart from a nearby teammate's */
  const heistAskedAt = useRef(0);
  const send = useCallback((m: ClientMsg) => {
    if (m.t === 'heist') heistAskedAt.current = Date.now();
    sock.current?.send(m);
  }, []);
  if (import.meta.env.DEV) (window as unknown as { __trSend: typeof send }).__trSend = send; // dev/test hook

  /* ---------- socket ---------- */
  useEffect(() => {
    const s = new GameSocket(code, { t: 'join', name: profile.name, color: profile.color, deviceId: profile.deviceId });
    sock.current = s;
    s.onStatus = setConnection;
    const off = s.on((msg: ServerMsg) => {
      if (msg.t === 'snap') {
        snapRef.current = msg.s;
        setSnap(msg.s);
        if (msg.s.phase === 'headstart' && roundStats.current.round !== msg.s.round) {
          roundStats.current = { round: msg.s.round, publicGrabs: 0, rewarded: roundStats.current.rewarded };
          setResults(null);
          setReward(null);
          sfx.reveal();
          haptic('heavy');
        }
        if (msg.s.phase === 'lobby') setResults(null);
      } else if (msg.t === 'results') {
        setResults(msg.r);
      } else if (msg.t === 'error') {
        if (/not found/i.test(msg.message)) onLeave('That room does not exist');
        else if (/in progress/i.test(msg.message)) onLeave(msg.message);
        else {
          toast(msg.message, 'red');
          sfx.error();
        }
      } else if (msg.t === 'ev') onEvent(msg.e);
    });
    if (practice) {
      // first message after join: switch the fresh room into practice mode
      const t = setTimeout(() => s.send({ t: 'settings', settings: { mode: 'practice' } }), 400);
      return () => {
        clearTimeout(t);
        off();
        s.close();
      };
    }
    return () => {
      off();
      s.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  /* ---------- location ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let start: LatLng | null = loc.current?.current?.pos ?? null;
      loc.current?.stop();
      if (simulate && !start) start = await getOnce(3000);
      if (cancelled) return;
      loc.current = new LocationSource(simulate ? 'practice' : 'gps', (f) => setFix(f), start);
    })();
    const poll = setInterval(() => setLocError(loc.current?.error ?? null), 1000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [simulate]);
  useEffect(() => () => loc.current?.stop(), []);

  // send position at most ~1.4 times per second
  const fixRef = useRef<Fix | null>(null);
  fixRef.current = fix;
  useEffect(() => {
    const t = setInterval(() => {
      const f = fixRef.current;
      if (f) send({ t: 'pos', lat: f.pos.lat, lng: f.pos.lng, acc: f.acc, ts: f.at });
    }, 700);
    return () => clearInterval(t);
  }, [send]);

  /* ---------- events → sound, haptics, toasts ---------- */
  function onEvent(e: GameEvent) {
    const s = snapRef.current;
    const meId = s?.me?.id ?? profile.deviceId;
    const name = (id: string) => s?.players.find((p) => p.id === id)?.name ?? 'Someone';
    switch (e.type) {
      case 'collected':
        if (e.playerId !== meId) break;
        sfx.collect(e.kind === 'gold' || e.kind === 'public');
        haptic('light');
        setBagBump((x) => x + 1);
        if (e.value > 0) setGain({ id: Date.now(), value: e.value });
        if (e.kind === 'public') {
          roundStats.current.publicGrabs++;
          toast(`💎 Public treasure! +${e.value}`, 'gold');
        } else if (e.kind !== 'mystery') toast(`+${e.value}`, 'gold', 1200);
        break;
      case 'banked':
        if (e.playerId === meId) {
          sfx.bank();
          haptic('success');
          toast(`🏦 Banked ${e.amount}!`, 'mint');
        }
        break;
      case 'tagged':
        if (e.runnerId === meId) {
          sfx.tagged();
          haptic('heavy');
          setShake((x) => x + 1);
          toast(`Tagged by ${name(e.hunterId)}! −${e.stolen}`, 'red', 3500);
        } else if (e.hunterId === meId) {
          sfx.tagMade();
          haptic('success');
          toast(`🎯 Tagged ${name(e.runnerId)}! +${e.stolen + e.bounty + 30}${e.bounty ? ' (leader bounty)' : ''}`, 'gold', 3500);
        }
        break;
      case 'ping':
        sfx.ping();
        haptic('double');
        toast(s?.me?.role === 'hunter' ? '📡 Ping! Runners revealed' : s?.heist ? '📡 Ping! The Hunters can see you' : '📡 Ping! Everyone can see you', 'violet', 2000);
        break;
      case 'zoneNext':
        sfx.zoneWarn();
        toast('⚠️ Zone shrinks in 30 s — head for the dashed circle', 'red', 3500);
        break;
      case 'publicTreasure':
        sfx.publicTreasure();
        toast(s?.me?.role === 'hunter' ? '💎 Public treasure revealed!' : '💎 Public treasure! You have 15 s before the Hunter sees it', 'violet', 3500);
        break;
      case 'frenzy':
        sfx.frenzy();
        haptic('double');
        toast('🔥 FRENZY! Double treasure, pings every 30 s', 'gold', 3500);
        break;
      case 'powerup':
        sfx.powerup();
        if (e.powerUp) toast(`🎁 ${powerLabel(e.powerUp)}: ${POWER_INFO[e.powerUp].desc}`, 'violet', 4200);
        else toast(`🎁 Mystery box: +${e.points}`, 'violet');
        break;
      case 'barricade':
        if (e.ownerId === meId) toast('🚧 Barricade up!', 'gold');
        else {
          sfx.zoneWarn();
          toast(`🚧 ${name(e.ownerId)} put up a barricade — don't cross it`, 'red', 3000);
        }
        break;
      case 'barricadeHit':
        if (e.frozenS) {
          // Heist: a barricade freezes the Hunter who crosses it instead of costing points
          if (e.playerId === meId) {
            sfx.tagged();
            haptic('heavy');
            setShake((x) => x + 1);
            toast(`🚧 You hit ${name(e.ownerId)}'s barricade — frozen for ${e.frozenS} s!`, 'red', 4000);
          } else if (e.ownerId === meId) {
            sfx.tagMade();
            haptic('success');
            toast(`🚧 ${name(e.playerId)} is frozen for ${e.frozenS} s by your barricade!`, 'gold', 3500);
          }
          break;
        }
        if (e.playerId === meId) {
          sfx.tagged();
          haptic('heavy');
          setShake((x) => x + 1);
          toast(`🚧 You crossed ${name(e.ownerId)}'s barricade! −${e.penalty}`, 'red', 4000);
        } else if (e.ownerId === meId) {
          sfx.tagMade();
          haptic('success');
          toast(`🚧 ${name(e.playerId)} crashed into your barricade! −${e.penalty}`, 'gold', 3500);
        }
        break;
      case 'flared':
        if (e.runnerId === meId) {
          sfx.zoneWarn();
          haptic('heavy');
          toast(`🔦 ${name(e.byId)} flared you — the Hunter sees you for ${RULES.flareS} s!`, 'red', 4000);
        } else if (e.byId === meId) toast(`🔦 ${name(e.runnerId)} is lit up for the Hunter`, 'gold');
        else toast(`🔦 ${name(e.runnerId)} was flared — go get them!`, 'gold', 3000);
        break;
      case 'baited':
        if (e.runnerId === meId) {
          sfx.tagged();
          haptic('heavy');
          setShake((x) => x + 1);
        } else {
          sfx.tagMade();
          haptic('success');
          toast(`🪤 ${name(e.runnerId)} took the bait! Visible for ${RULES.baitRevealS} s`, 'gold', 3500);
        }
        break;
      case 'jammed':
        if (e.byId === meId) toast('📵 The Hunter is jammed!', 'gold');
        else {
          sfx.error();
          toast(`📵 ${name(e.byId)} jammed your Scan!`, 'red', 3000);
        }
        break;
      case 'lockdown': {
        const i = (s?.vaults ?? []).findIndex((v) => v.id === e.vaultId);
        toast(`🔒 Vault ${i + 1} is locked for ${RULES.lockdownS} s`, s?.me?.role === 'hunter' ? 'gold' : 'red', 3000);
        break;
      }
      case 'tracked':
        if (e.runnerId === meId) {
          sfx.zoneWarn();
          toast(`🎯 You are tracked: Ghost and Decoy fail for the next ${RULES.trackerPings} pings`, 'red', 4000);
        } else toast(`🎯 Tracking ${name(e.runnerId)} for ${RULES.trackerPings} pings`, 'gold');
        break;
      case 'reveal':
        toast(`👹 ${name(e.hunterId)} camped a Vault — revealed for 10 s!`, 'red', 3500);
        break;
      /* ---------- Heist ---------- */
      case 'heistAlert': {
        const hunter = s?.me?.role === 'hunter';
        const mine = !hunter && Date.now() - heistAskedAt.current < 3000;
        if (hunter) {
          sfx.zoneWarn();
          haptic('double');
          toast(e.kind === 'crack' ? "🚨 Vault being cracked — it's on your map!" : "🚨 Reboot started — it's on your map!", 'violet', 3500);
        } else if (mine) {
          sfx.powerup();
          haptic('light');
          toast(
            e.kind === 'crack'
              ? `🔓 Cracking… stay inside for ${RULES.heist.crackS} s. The Hunters know!`
              : `🔁 Rebooting… stay inside for ${RULES.heist.rebootS} s. The Hunters know!`,
            'violet',
            3500,
          );
        } else {
          sfx.ping();
          toast(e.kind === 'crack' ? '🔓 A teammate is cracking a vault' : '🔁 A teammate is rebooting someone', 'violet', 3000);
        }
        break;
      }
      case 'heistCracked':
        if (e.byId === meId) {
          sfx.bank();
          haptic('success');
          toast('💰 Vault cracked! Grab the bag', 'mint', 3500);
        } else if (s?.me?.role === 'hunter') {
          sfx.zoneWarn();
          toast('💰 A vault was cracked — stop the bag!', 'red', 3500);
        } else {
          sfx.collect(true);
          toast(`💰 ${name(e.byId)} cracked a vault! Grab the bag`, 'mint', 3500);
        }
        break;
      case 'heistCancelled':
        if (e.playerId !== meId) break;
        sfx.error();
        haptic('heavy');
        toast(e.kind === 'crack' ? 'Crack cancelled — you left the vault' : 'Reboot cancelled — you left the reboot point', 'red', 3000);
        break;
      case 'bagPicked':
        if (e.runnerId === meId) {
          sfx.collect(true);
          haptic('success');
          setBagBump((x) => x + 1); // the Game screen shows a persistent "you have the bag" banner
        } else if (s?.me?.role === 'hunter') {
          sfx.zoneWarn();
          haptic('double');
          toast(`👜 ${name(e.runnerId)} has the bag — they're on your map!`, 'red', 3500);
        } else {
          sfx.collect(false);
          toast(`👜 ${name(e.runnerId)} has the bag — cover them!`, 'gold', 3500);
        }
        break;
      case 'eliminated': {
        const bag = e.droppedBag ? ' The bag is down!' : '';
        if (e.runnerId === meId) {
          sfx.tagged();
          haptic('heavy');
          setShake((x) => x + 1);
          const usedReboot = !!s?.heist?.runners.find((r) => r.id === meId)?.rebooted;
          toast(usedReboot ? `You're out! Cheer on your team.${bag}` : `You're out! A teammate can reboot you.${bag}`, 'red', 4500);
        } else if (e.hunterId === meId) {
          sfx.tagMade();
          haptic('success');
          toast(`🎯 Caught ${name(e.runnerId)}! +${RULES.heist.score.catch}${bag}`, 'gold', 3500);
        } else if (s?.me?.role === 'hunter') {
          sfx.tagMade();
          toast(`🎯 ${name(e.hunterId)} caught ${name(e.runnerId)}!${bag}`, 'gold', 3000);
        } else {
          sfx.zoneWarn();
          haptic('double');
          toast(`😱 ${name(e.runnerId)} was caught!${bag}`, 'red', 3500);
        }
        break;
      }
      case 'rebooted':
        if (e.runnerId === meId) {
          sfx.powerup();
          haptic('success');
          toast(`🔁 You're back in! Shielded for ${RULES.heist.rebootShieldS} s`, 'mint', 4000);
        } else if (e.byId === meId) {
          sfx.bank();
          haptic('success');
          toast(`🔁 You rebooted ${name(e.runnerId)}! +${RULES.heist.score.reboot}`, 'mint', 3500);
        } else if (s?.me?.role === 'hunter') {
          sfx.zoneWarn();
          toast(`🔁 ${name(e.runnerId)} is back in the game`, 'red', 3000);
        } else {
          sfx.powerup();
          toast(`🔁 ${name(e.runnerId)} is back in!`, 'mint', 3000);
        }
        break;
      case 'heistEnd': {
        const myTeam = s?.me?.role === 'hunter' ? 'hunters' : 'runners';
        const won = e.winner === myTeam;
        const why = { banked: 'The bag was banked!', eliminated: 'Every Runner was caught!', time: 'Time is up!', noVaults: 'No vaults left to crack!', abandoned: 'The other team left the match!' }[e.reason];
        if (won) {
          sfx.win();
          haptic('success');
        } else {
          sfx.tagged();
          haptic('heavy');
        }
        toast(`${e.winner === 'runners' ? '💰 RUNNERS WIN' : '👹 HUNTERS WIN'} — ${why}`, won ? 'mint' : 'red', 5000);
        break;
      }
      case 'locationMoved': {
        const label = { vault: 'Vault', heistVault: 'Vault', bank: 'Bank', reboot: 'Reboot point', power: 'Power-up' }[e.kind];
        toast(`${label} moved. Thanks for reporting!`, 'mint', 3500);
        break;
      }
      case 'phase':
        if (e.phase === 'playing') {
          sfx.countdown(true);
          haptic('heavy');
          toast('The hunt is on!', 'red');
        }
        break;
      case 'error':
        toast(e.message, 'red', 3500);
        sfx.error();
        break;
    }
  }

  // background music during the hunt, faster in Frenzy
  const playing = snap?.phase === 'playing';
  const frenzy = !!snap?.frenzy;
  useEffect(() => {
    if (!playing) return;
    startMusic(frenzy ? 148 : 112);
    return () => stopMusic();
  }, [playing, frenzy]);

  // heartbeat loop while the Hunter is close
  const danger = !!snap?.me?.danger && snap.me.role === 'runner' && snap.phase === 'playing';
  useEffect(() => {
    if (!danger) return;
    sfx.heartbeat();
    haptic('double');
    const t = setInterval(() => sfx.heartbeat(), 800);
    return () => clearInterval(t);
  }, [danger]);

  // countdown beeps in the last 3 s of the head start
  useEffect(() => {
    if (snap?.phase !== 'headstart') return;
    const beeped = new Set<number>();
    const t = setInterval(() => {
      const left = Math.ceil((snap.headstartEndsAt - (sock.current?.serverNow() ?? Date.now())) / 1000);
      if (left >= 1 && left <= 3 && !beeped.has(left)) {
        beeped.add(left);
        sfx.countdown();
      }
    }, 100);
    return () => clearInterval(t);
  }, [snap?.phase, snap?.headstartEndsAt]);

  // apply XP/streak/quests once per finished round
  useEffect(() => {
    if (!results || roundStats.current.rewarded === results.round) return;
    const row = results.rows.find((r) => r.id === profile.deviceId);
    if (!row) return;
    roundStats.current.rewarded = results.round;
    const banked = row.role === 'runner' ? snapRef.current?.me?.banked ?? 0 : 0;
    const rw = applyMatch(row, { publicGrabs: roundStats.current.publicGrabs, banked });
    setReward(rw);
    onProfile(rw.after);
  }, [results, profile.deviceId, onProfile]);

  const walkTo = useCallback((p: LatLng) => loc.current?.walkTo(p), []);
  // dev/test hooks used by video/capture (stripped from production builds)
  if (import.meta.env.DEV) {
    const w = window as unknown as { __trState: () => unknown; __trWalkTo: (p: LatLng) => void };
    w.__trState = () => ({ snap: snapRef.current, results, fix: loc.current?.current ?? null });
    w.__trWalkTo = walkTo;
  }
  const serverNow = useCallback(() => sock.current?.serverNow() ?? Date.now(), []);

  const leave = () => {
    sock.current?.close();
    onLeave();
  };

  const exitMatch = () => {
    send({ t: 'leave' });
    leave();
  };

  if (!snap) {
    return (
      <div className="screen dark" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="sub">Connecting to room {code}…</div>
      </div>
    );
  }

  if (snap.phase === 'ended' && results) {
    return (
      <Results
        results={results}
        youId={profile.deviceId}
        reward={reward}
        isHost={snap.hostId === profile.deviceId}
        series={snap.settings.mode === 'series'}
        onRematch={() => send({ t: 'rematch' })}
        onLeave={leave}
      />
    );
  }

  if (snap.phase === 'headstart' || snap.phase === 'playing') {
    return (
      <Game
        snap={snap}
        myPos={fix?.pos ?? snap.me?.pos ?? null}
        myColor={profile.color}
        send={send}
        onExit={exitMatch}
        serverNow={serverNow}
        onTap={walkTo}
        toasts={toasts}
        bagBump={bagBump}
        gain={gain}
        shake={shake}
        simulate={simulate}
        connection={connection}
      />
    );
  }

  return (
    <Lobby
      snap={snap}
      code={code}
      youId={profile.deviceId}
      send={send}
      simulate={simulate}
      setSimulate={setSimulate}
      hasFix={!!fix}
      locError={locError}
      onLeave={leave}
    />
  );
}
