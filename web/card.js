// Thank-you card drawn on the device: it shows only the amount and the ticket count, never the receipt photo.
const W = 1080;
const H = 1350;
const COLORS = ['#00AEEF', '#0077CC', '#C82A45', '#F8FAFC'];
const dt = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.3);
  g.bezierCurveTo(x, y, x - s / 2, y, x - s / 2, y + s * 0.3);
  g.bezierCurveTo(x - s / 2, y + s * 0.6, x, y + s * 0.8, x, y + s);
  g.bezierCurveTo(x, y + s * 0.8, x + s / 2, y + s * 0.6, x + s / 2, y + s * 0.3);
  g.bezierCurveTo(x + s / 2, y, x, y, x, y + s * 0.3);
  g.fill();
}

function tesserae(g, top, rank) {
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 18; col++) {
      // The ticket count shifts the pattern, so every donor's card is a little different.
      g.fillStyle = COLORS[(col * 7 + row * 5 + rank * 3) % COLORS.length];
      g.globalAlpha = (col + row + rank) % 3 === 0 ? 1 : 0.55;
      g.fillRect(12 + col * 59, top + row * 59, 51, 51);
    }
  }
  g.globalAlpha = 1;
}

function draw({ amount, rank, title }) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.fillStyle = '#0E0868';
  g.fillRect(0, 0, W, H);
  tesserae(g, 12, rank);
  tesserae(g, H - 330, rank + 1);
  g.fillStyle = '#C82A45';
  heart(g, W / 2, 250, 120);
  g.textAlign = 'center';
  g.fillStyle = '#FFFFFF';
  g.font = '700 84px Cairo, sans-serif';
  g.fillText(title, W / 2, 500, W - 120);
  g.fillStyle = '#00AEEF';
  g.font = '600 42px Quicksand, sans-serif';
  g.fillText('Votre don', W / 2, 610);
  g.fillStyle = '#FFFFFF';
  g.font = '700 150px Cairo, sans-serif';
  g.fillText(`${dt(amount)} DT`, W / 2, 770, W - 120);
  g.font = '600 44px Quicksand, sans-serif';
  g.fillText(`Ticket n° ${rank} de la mosaïque collective`, W / 2, 870, W - 120);
  g.fillStyle = '#00AEEF';
  g.fillText('Chaque ticket pose une pierre. Merci !', W / 2, 940, W - 120);
  g.fillStyle = 'rgba(248, 250, 252, 0.8)';
  g.font = '600 30px Quicksand, sans-serif';
  g.fillText('Prototype de hackathon, pas le site officiel de SOS', W / 2, H - 30, W - 80);
  return canvas;
}

export async function shareCard(data) {
  await document.fonts.ready;
  const blob = await new Promise((resolve) => draw(data).toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('card render failed');
  const file = new File([blob], 'merci-operation-1dt.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file], title: 'Merci !', text: 'J’ai posé ma pierre dans la mosaïque de l’opération 1 DT.' });
    } catch (error) {
      if (error.name === 'AbortError') return;
      // Some browsers refuse file sharing at the last moment: the download below still gives the card.
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
