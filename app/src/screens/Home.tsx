import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Pip } from '../components/bits';
import { levelFromXp, PLAYER_COLORS, saveProfile, type Profile } from '../lib/profile';
import { sfx, unlockAudio } from '../lib/fx';

const spring = { type: 'spring' as const, stiffness: 420, damping: 30 };

export function Onboarding({ profile, onDone }: { profile: Profile; onDone: (p: Profile) => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(profile.name);
  const [color, setColor] = useState(profile.color);
  const cards = [
    {
      title: 'Grab treasure. Dodge the Hunter.',
      body: 'Race around a real park collecting GPS treasure. One player is the Hunter — they see you only on the minute-by-minute pings.',
      art: <Pip mood="cheer" size={150} />,
    },
    {
      title: 'Play it safe',
      body: 'Parks and open spaces only — never roads. Tags are a light touch. Keep your head up: sounds and buzzes tell you what is happening.',
      art: <div style={{ fontSize: 92 }}>🛡️</div>,
    },
  ];
  const next = () => {
    unlockAudio();
    sfx.tap();
    if (step < cards.length) setStep(step + 1);
    else {
      const p = { ...profile, name: name.trim() || 'Runner', color, onboarded: true };
      saveProfile(p);
      onDone(p);
    }
  };
  return (
    <div className="screen light">
      <div className="center-col" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
          {[0, 1, 2].map((i) => (
            <motion.div key={i} animate={{ width: i === step ? 28 : 10, background: i <= step ? '#58CC02' : '#E5E5E5' }} transition={spring} style={{ height: 10, borderRadius: 99 }} />
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={spring}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18, textAlign: 'center' }}
          >
            {step < cards.length ? (
              <>
                {cards[step].art}
                <h1 className="title-l">{cards[step].title}</h1>
                <p className="sub" style={{ margin: 0 }}>{cards[step].body}</p>
              </>
            ) : (
              <>
                <Pip mood="happy" size={110} />
                <h1 className="title-l">What should we call you?</h1>
                <input className="field" value={name} maxLength={16} placeholder="Your name" onChange={(e) => setName(e.target.value)} autoFocus />
                <div className="swatches" style={{ justifyContent: 'center' }}>
                  {PLAYER_COLORS.map((c) => (
                    <button key={c} className={`swatch ${c === color ? 'on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Colour ${c}`} />
                  ))}
                </div>
                <p className="sub" style={{ margin: 0, fontSize: 13 }}>Next, your browser will ask for location. It is only used during matches.</p>
              </>
            )}
          </motion.div>
        </AnimatePresence>
        <button className="btn block" onClick={next} disabled={step === cards.length && !name.trim()}>
          {step < cards.length ? 'Continue' : "Let's go"}
        </button>
      </div>
    </div>
  );
}

export function Home({
  profile,
  busy,
  error,
  onCreate,
  onPractice,
  onJoin,
  onEditProfile,
}: {
  profile: Profile;
  busy: boolean;
  error: string | null;
  onCreate: () => void;
  onPractice: () => void;
  onJoin: (code: string) => void;
  onEditProfile: () => void;
}) {
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const lvl = levelFromXp(profile.xp);
  const flame = profile.streak >= 30 ? '🔥🔥🔥' : profile.streak >= 7 ? '🔥🔥' : '🔥';

  return (
    <div className="screen light">
      <div className="center-col">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button className="hero-badge" onClick={onEditProfile} style={{ cursor: 'pointer' }}>
            <span className="avatar" style={{ background: profile.color, width: 28, height: 28, fontSize: 13, borderWidth: 2 }}>
              {profile.name.slice(0, 1).toUpperCase()}
            </span>
            {profile.name}
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="hero-badge streak" title="Daily streak">
              {flame} <span className="num">{profile.streak}</span>
            </div>
            <div className="hero-badge" style={{ color: 'var(--purple-edge)' }}>
              ⚡ Lv {lvl.level}
            </div>
          </div>
        </div>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring} style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <Pip mood="happy" size={96} />
          <div>
            <div className="eyebrow">Treasure Rush</div>
            <h1 className="title-xl">Ready to rush, {profile.name}?</h1>
          </div>
        </motion.div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
            <h3 style={{ fontSize: 18 }}>Level {lvl.level}</h3>
            <span className="sub num" style={{ fontSize: 13 }}>
              {lvl.into} / {lvl.need} XP
            </span>
          </div>
          <div className="bar violet">
            <i style={{ width: `${(lvl.into / lvl.need) * 100}%` }} />
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <h3 style={{ fontSize: 18 }}>Daily quests</h3>
            <span className="sub" style={{ fontSize: 13 }}>+25 XP each</span>
          </div>
          {profile.quests.items.map((q) => (
            <div className="quest" key={q.id}>
              <div className="quest-icon">{q.progress >= q.goal ? '✅' : q.icon}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 6 }}>{q.label}</div>
                <div className="bar">
                  <i style={{ width: `${(q.progress / q.goal) * 100}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {error && <div className="toast red">{error}</div>}

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button className="btn block" disabled={busy} onClick={onCreate}>
            🗺️ Create a room
          </button>
          <AnimatePresence initial={false} mode="wait">
            {joining ? (
              <motion.div key="join" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="field code-field"
                  value={code}
                  maxLength={4}
                  placeholder="CODE"
                  autoFocus
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && code.length === 4 && onJoin(code)}
                />
                <button className="btn mint" disabled={code.length !== 4 || busy} onClick={() => onJoin(code)}>
                  Join
                </button>
              </motion.div>
            ) : (
              <motion.div key="btns" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ display: 'flex', gap: 10 }}>
                <button className="btn ghost" style={{ flex: 1 }} onClick={() => setJoining(true)}>
                  🔑 Join
                </button>
                <button className="btn violet" style={{ flex: 1 }} disabled={busy} onClick={onPractice}>
                  Practice
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
