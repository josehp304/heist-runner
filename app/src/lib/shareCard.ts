import type { HeistWinner, ResultRow } from '@shared/types';

/** Draws a 1080×1350 result card (story-friendly) and shares or downloads it. */
export async function shareResultCard(
  row: ResultRow,
  rank: number,
  players: number,
  round: number,
  /** Heist: show the team result instead of a rank */
  heist?: { won: boolean; winner: HeistWinner },
) {
  await document.fonts?.ready;
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const hunter = row.role === 'hunter';

  // background
  const bg = g.createRadialGradient(W / 2, 0, 100, W / 2, H * 0.4, H);
  bg.addColorStop(0, hunter ? '#4c0519' : '#1e293b');
  bg.addColorStop(1, '#0f172a');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // map-ish rings
  g.strokeStyle = 'rgba(56,189,248,0.18)';
  g.lineWidth = 4;
  for (let r = 160; r < 900; r += 140) {
    g.beginPath();
    g.arc(W / 2, 520, r, 0, Math.PI * 2);
    g.stroke();
  }

  const font = (w: number, s: number) => `${w} ${s}px Nunito, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = '#94a3b8';
  g.font = font(800, 40);
  g.fillText('TREASURE RUSH', W / 2, 120);

  // medal
  const medal = heist ? (heist.won ? '#FFB800' : '#8B5CF6') : rank === 1 ? '#FFB800' : rank === 2 ? '#CBD5E1' : rank === 3 ? '#CD7F32' : '#8B5CF6';
  g.beginPath();
  g.arc(W / 2, 360, 150, 0, Math.PI * 2);
  g.fillStyle = medal;
  g.shadowColor = medal;
  g.shadowBlur = 80;
  g.fill();
  g.shadowBlur = 0;
  if (heist) {
    g.fillStyle = heist.won ? '#3b2a00' : '#fff';
    g.font = font(900, 96);
    g.fillText(heist.won ? 'WIN' : 'LOSS', W / 2, 395);
  } else {
    g.fillStyle = rank <= 3 ? '#3b2a00' : '#fff';
    g.font = font(900, 150);
    g.fillText(`#${rank}`, W / 2, 410);
  }

  g.fillStyle = '#fff';
  g.font = font(900, 92);
  g.fillText(heist ? (heist.winner === 'runners' ? 'RUNNERS WIN' : 'HUNTERS WIN') : `${row.score} pts`, W / 2, 640);
  g.fillStyle = hunter ? '#fda4af' : '#34d399';
  g.font = font(800, 44);
  g.fillText(
    heist ? `${row.name} · ${hunter ? 'Hunter' : 'Runner'} · Heist · ${row.score} pts` : `${row.name} · ${hunter ? 'The Hunter' : 'Runner'} · ${rank} of ${players}`,
    W / 2,
    712,
  );

  // stat tiles
  const stats = [
    [`${row.distanceM} m`, 'DISTANCE'],
    [`${row.kcal}`, 'KCAL'],
    [`${row.sprints}`, 'SPRINTS'],
    [`${(row.topSpeed * 3.6).toFixed(1)}`, 'TOP KM/H'],
  ];
  stats.forEach(([v, l], i) => {
    const x = 90 + (i % 2) * 470;
    const y = 790 + Math.floor(i / 2) * 200;
    g.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(g, x, y, 430, 170, 36);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.font = font(900, 72);
    g.fillText(v, x + 36, y + 96);
    g.fillStyle = '#94a3b8';
    g.font = font(800, 30);
    g.fillText(l, x + 36, y + 142);
  });

  g.textAlign = 'center';
  if (row.awards.length) {
    g.fillStyle = '#FFB800';
    g.font = font(900, 44);
    g.fillText(`🏅 ${row.awards.join(' · ')}`, W / 2, 1250);
  } else {
    g.fillStyle = '#94a3b8';
    g.font = font(800, 36);
    g.fillText(`Round ${round} · Can you beat me?`, W / 2, 1250);
  }

  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
  const file = new File([blob], 'treasure-rush.png', { type: 'image/png' });
  const text = heist
    ? `${heist.won ? 'My team won' : 'We lost'} a Treasure Rush Heist — ${row.distanceM} m run, ${row.kcal} kcal 🏃💰`
    : `I scored ${row.score} in Treasure Rush — ${row.distanceM} m run, ${row.kcal} kcal 🏃💎`;
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], text }).catch(() => {});
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'treasure-rush.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
