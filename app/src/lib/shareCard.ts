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

  // palette (mirrors the tokens in styles.css; a canvas can't read CSS variables)
  const C = {
    bg: '#FFFFFF', line: '#E5E5E5', text: '#4B4B4B', text2: '#777777', text3: '#AFAFAF',
    green: '#58CC02', greenEdge: '#46A302', greenInk: '#2B7A00',
    red: '#FF4B4B', redEdge: '#EA2B2B', yellow: '#FFC800', yellowEdge: '#E5A400',
    purple: '#CE82FF', purpleEdge: '#A568CC',
  };

  // background: white with a green (red for the Hunter) band along the top
  g.fillStyle = C.bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = hunter ? C.red : C.green;
  g.fillRect(0, 0, W, 24);

  // map-ish rings
  g.strokeStyle = hunter ? 'rgba(255,75,75,0.12)' : 'rgba(88,204,2,0.14)';
  g.lineWidth = 4;
  for (let r = 160; r < 900; r += 140) {
    g.beginPath();
    g.arc(W / 2, 520, r, 0, Math.PI * 2);
    g.stroke();
  }

  const font = (w: number, s: number) => `${w} ${s}px Nunito, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.fillStyle = C.green;
  g.font = font(900, 40);
  g.fillText('TREASURE RUSH', W / 2, 120);

  // medal: a flat disc with a darker bottom edge, like the app's chunky buttons
  const [medal, medalEdge] = heist
    ? heist.won
      ? [C.green, C.greenEdge]
      : [C.purple, C.purpleEdge]
    : rank === 1
      ? [C.yellow, C.yellowEdge]
      : rank === 2
        ? ['#CFD8E3', '#A5B1C2']
        : rank === 3
          ? ['#E3A15F', '#B5743A']
          : [C.purple, C.purpleEdge];
  g.beginPath();
  g.arc(W / 2, 372, 150, 0, Math.PI * 2);
  g.fillStyle = medalEdge;
  g.fill();
  g.beginPath();
  g.arc(W / 2, 360, 150, 0, Math.PI * 2);
  g.fillStyle = medal;
  g.fill();
  if (heist) {
    g.fillStyle = '#fff';
    g.font = font(900, 96);
    g.fillText(heist.won ? 'WIN' : 'LOSS', W / 2, 395);
  } else {
    g.fillStyle = rank <= 3 ? C.text : '#fff';
    g.font = font(900, 150);
    g.fillText(`#${rank}`, W / 2, 410);
  }

  g.fillStyle = C.text;
  g.font = font(900, 92);
  g.fillText(heist ? (heist.winner === 'runners' ? 'RUNNERS WIN' : 'HUNTERS WIN') : `${row.score} pts`, W / 2, 640);
  g.fillStyle = hunter ? C.redEdge : C.greenInk;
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
    // white card with a 2px border and a 4px bottom edge
    g.fillStyle = C.line;
    roundRect(g, x, y, 430, 170, 36);
    g.fill();
    g.fillStyle = C.bg;
    roundRect(g, x + 4, y + 4, 422, 156, 32);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = C.text;
    g.font = font(900, 72);
    g.fillText(v, x + 36, y + 96);
    g.fillStyle = C.text3;
    g.font = font(800, 30);
    g.fillText(l, x + 36, y + 142);
  });

  g.textAlign = 'center';
  if (row.awards.length) {
    g.fillStyle = C.yellowEdge;
    g.font = font(900, 44);
    g.fillText(`🏅 ${row.awards.join(' · ')}`, W / 2, 1250);
  } else {
    g.fillStyle = C.text2;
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
