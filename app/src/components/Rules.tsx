import { motion } from 'motion/react';

const RULES: { icon: string; title: string; body: string }[] = [
  { icon: '🏃', title: 'Runners collect', body: 'Walk within ~15 m of a coin to grab it. Bronze 10 · Silver 25 · Gold 50. Mystery boxes hide power-ups.' },
  { icon: '🏦', title: 'Bank it', body: 'Loot in your bag is at risk. Stand in a green Vault for 3 s to bank it. Max 10 s inside, no tags there.' },
  { icon: '👹', title: 'The Hunter', body: 'One player hunts. You only see a red circle somewhere around them. A heartbeat means they are within 35 m.' },
  { icon: '📡', title: 'Pings every 60 s', body: 'Every Runner’s position flashes for everyone. The leader wears a crown. Ghost and Decoy power-ups dodge a ping.' },
  { icon: '💎', title: 'Public treasure', body: 'Spawns with each ping, worth 100. Runners see it instantly, the Hunter 15 s later. Risky race!' },
  { icon: '🎯', title: 'Tagging', body: 'Hunter touches a Runner, then taps Tag. Steals half their bag (+25% on the leader). Tagged Runners get a 30 s shield.' },
  { icon: '⭕', title: 'Shrinking zone', body: 'The zone shrinks 3 times. Outside it you lose treasure and the Hunter sees you live.' },
  { icon: '🔥', title: 'Frenzy', body: 'The final minute: double treasure, pings every 30 s. Most points wins — banked loot plus half your bag.' },
];

export function RulesSheet({ onClose }: { onClose: () => void }) {
  const spring = { type: 'spring' as const, stiffness: 420, damping: 34 };
  return (
    <>
      <motion.div className="overlay" style={{ background: 'rgba(15,23,42,0.5)' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.div className="sheet glass" style={{ maxHeight: '86vh', overflowY: 'auto' }} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={spring}>
        <div className="grab" />
        <h2 className="title-l" style={{ marginBottom: 12 }}>How to play</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {RULES.map((r, i) => (
            <motion.div key={r.title} style={{ display: 'flex', gap: 12 }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.05 * i }}>
              <div className="quest-icon" style={{ background: 'rgba(255,255,255,0.1)' }}>{r.icon}</div>
              <div>
                <div style={{ fontWeight: 900 }}>{r.title}</div>
                <div className="sub" style={{ fontSize: 14, color: '#cbd5e1' }}>{r.body}</div>
              </div>
            </motion.div>
          ))}
          <div className="sub" style={{ fontSize: 13, color: '#fda4af' }}>Safety: parks and open spaces only, never roads. Tags are a light touch.</div>
        </div>
        <button className="btn block" style={{ marginTop: 14 }} onClick={onClose}>
          Got it
        </button>
      </motion.div>
    </>
  );
}
