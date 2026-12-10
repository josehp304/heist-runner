import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Home, Onboarding } from './screens/Home';
import { Room } from './screens/Room';
import { TV } from './screens/TV';
import { loadProfile, type Profile } from './lib/profile';
import { createRoom, roomExists } from './lib/net';
import { sfx, unlockAudio } from './lib/fx';

type View = { kind: 'home' } | { kind: 'room'; code: string; practice: boolean } | { kind: 'onboarding'; then?: string };

export function App() {
  const tvCode = new URLSearchParams(location.search).get('tv')?.toUpperCase();
  if (tvCode) return <TV code={tvCode} />;
  return <PhoneApp />;
}

function PhoneApp() {
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const initialRoom = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? null;
  const [view, setView] = useState<View>(() =>
    !profile.onboarded ? { kind: 'onboarding', then: initialRoom ?? undefined } : initialRoom ? { kind: 'room', code: initialRoom, practice: false } : { kind: 'home' },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // keep the URL shareable: /?room=CODE while in a room
  useEffect(() => {
    const url = view.kind === 'room' && !view.practice ? `/?room=${view.code}` : '/';
    if (location.pathname + location.search !== url) history.replaceState(null, '', url);
  }, [view]);

  // unlock audio on the first touch anywhere (iOS requires a gesture)
  useEffect(() => {
    const h = () => unlockAudio();
    window.addEventListener('pointerdown', h, { once: true });
    return () => window.removeEventListener('pointerdown', h);
  }, []);

  const go = async (practice: boolean) => {
    unlockAudio();
    sfx.tap();
    setBusy(true);
    setError(null);
    try {
      const code = await createRoom();
      setView({ kind: 'room', code, practice });
    } catch {
      setError('Could not reach the game server. Is it running?');
    } finally {
      setBusy(false);
    }
  };

  const join = async (code: string) => {
    unlockAudio();
    sfx.tap();
    setBusy(true);
    setError(null);
    const ok = await roomExists(code);
    setBusy(false);
    if (!ok) setError(`Room ${code} not found`);
    else setView({ kind: 'room', code, practice: false });
  };

  const onProfile = useCallback((p: Profile) => setProfile(p), []);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={view.kind === 'room' ? `room-${view.code}` : view.kind}
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 1.02 }}
        transition={{ duration: 0.22 }}
        style={{ position: 'absolute', inset: 0 }}
      >
        {view.kind === 'onboarding' && (
          <Onboarding
            profile={profile}
            onDone={(p) => {
              setProfile(p);
              setView(view.then ? { kind: 'room', code: view.then, practice: false } : { kind: 'home' });
            }}
          />
        )}
        {view.kind === 'home' && (
          <Home
            profile={profile}
            busy={busy}
            error={error}
            onCreate={() => go(false)}
            onPractice={() => go(true)}
            onJoin={join}
            onEditProfile={() => setView({ kind: 'onboarding' })}
          />
        )}
        {view.kind === 'room' && (
          <Room
            code={view.code}
            profile={profile}
            practice={view.practice}
            onProfile={onProfile}
            onLeave={(err) => {
              setProfile(loadProfile());
              setError(err ?? null);
              setView({ kind: 'home' });
            }}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}
