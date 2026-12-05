/* ============================================================
   Build-time asset generator untuk kartu anggota EAC.
   Menggunakan @napi-rs/canvas (Node.js) — bukan dipakai di browser.
   Jalankan: node tools/generate-card-assets.js
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const OUT = path.join(__dirname, '..', 'assets');
const W = 1200, H = 675;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

async function drawBackground() {
  const c = createCanvas(W, H);
  const x = c.getContext('2d');

  // Latar belakang yang disediakan_user (sdcard/download/background.jpg)
  const photo = await loadImage(path.join(OUT, 'card-background.jpg'));
  x.drawImage(photo, 0, 0, W, H);

  // Penedup tipis supaya teks kartu tetap terbaca
  const veil = x.createLinearGradient(0, 0, W, 0);
  veil.addColorStop(0, 'rgba(1,2,7,.88)');
  veil.addColorStop(0.48, 'rgba(3,5,12,.62)');
  veil.addColorStop(1, 'rgba(2,3,9,.28)');
  x.fillStyle = veil;
  x.fillRect(0, 0, W, H);

  fs.writeFileSync(path.join(OUT, 'card-blackhole.jpg'), c.toBuffer('image/jpeg', 92));
}

async function drawAvatar() {
  const c = createCanvas(300, 340);
  const x = c.getContext('2d');
  x.fillStyle = '#c9ccd2';
  x.fillRect(0, 0, 300, 340);
  x.fillStyle = '#ffffff';
  x.beginPath(); x.arc(150, 118, 62, 0, Math.PI * 2); x.fill();
  x.beginPath();
  x.ellipse(150, 330, 118, 120, 0, Math.PI, Math.PI * 2);
  x.fill();
  fs.writeFileSync(path.join(OUT, 'avatar-empty.png'), c.toBuffer('image/png'));
}

async function drawTemplate() {
  const c = createCanvas(W, H);
  const x = c.getContext('2d');
  const bg = await loadImage(path.join(OUT, 'card-blackhole.jpg'));
  x.drawImage(bg, 0, 0, W, H);

  // garis tepi
  x.strokeStyle = 'rgba(0,229,255,.45)';
  x.lineWidth = 2;
  x.strokeRect(18, 18, W - 36, H - 36);

  // dekorasi sudut
  x.fillStyle = 'rgba(0,229,255,.20)';
  x.beginPath(); x.moveTo(18, 18); x.lineTo(150, 18); x.lineTo(18, 150); x.fill();
  x.beginPath(); x.moveTo(W - 18, H - 18); x.lineTo(W - 160, H - 18); x.lineTo(W - 18, H - 160); x.fill();

  // pill branding kanan atas
  x.fillStyle = 'rgba(4,8,16,.78)';
  x.strokeStyle = 'rgba(0,229,255,.55)';
  x.lineWidth = 2;
  const rx = W - 430, ry = 42, rw = 380, rh = 78;
  x.beginPath();
  x.moveTo(rx + 39, ry);
  x.arcTo(rx + rw, ry, rx + rw, ry + rh, 39);
  x.arcTo(rx + rw, ry + rh, rx, ry + rh, 39);
  x.arcTo(rx, ry + rh, rx, ry, 39);
  x.arcTo(rx, ry, rx + rw, ry, 39);
  x.closePath(); x.fill(); x.stroke();

  const logo = await loadImage(path.join(OUT, 'favicon-eac.jpg'));
  x.save();
  x.beginPath(); x.arc(rx + 48, ry + 39, 30, 0, Math.PI * 2); x.clip();
  x.drawImage(logo, rx + 18, ry + 9, 60, 60);
  x.restore();
  x.strokeStyle = 'rgba(0,229,255,.7)';
  x.beginPath(); x.arc(rx + 48, ry + 39, 30, 0, Math.PI * 2); x.stroke();

  x.fillStyle = '#ffffff';
  x.font = '600 19px Arial';
  x.fillText('Edukasi Astronomi Creator', rx + 90, ry + 46);
  x.fillStyle = 'rgba(0,229,255,.85)';
  x.font = '500 15px Arial';
  x.fillText('EAC  //  OFFICIAL MEMBER CARD', rx + 92, ry + 68);

  // frame foto
  x.strokeStyle = 'rgba(0,229,255,.75)';
  x.lineWidth = 3;
  x.beginPath(); x.roundRect(70, 170, 300, 340, 18); x.stroke();

  // label kiri atas
  x.fillStyle = 'rgba(0,229,255,.9)';
  x.font = '600 17px Arial';
  x.fillText('EAC // ASTRONOMY CREATOR', 70, 64);

  // judul & kolom kanan (nilai diisi browser)
  x.fillStyle = '#ffffff';
  x.font = 'bold 62px Arial';
  x.fillText('KARTU ANGGOTA', 430, 224);
  x.fillStyle = 'rgba(0,229,255,.9)';
  x.font = 'bold 30px Arial';
  x.fillText('EAC', 430, 269);

  x.fillStyle = 'rgba(255,255,255,.55)';
  x.font = '20px Arial';
  const labels = ['NAMA', 'UMUR', 'STATUS', 'AKUN TIKTOK', 'ALASAN'];
  labels.forEach((t, i) => x.fillText(t, 430, 344 + i * 52));
  x.fillStyle = 'rgba(0,229,255,.45)';
  labels.forEach((_, i) => x.fillText(':', 620, 344 + i * 52));

  fs.writeFileSync(path.join(OUT, 'card-template.png'), c.toBuffer('image/png'));
}

(async () => {
  await drawBackground();
  await drawAvatar();
  await drawTemplate();
  console.log('asset kartu berhasil dibuat');
})();
