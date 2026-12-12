"use strict";

const VERI = window.AFIS_VERI || { gunler: [] };
const ADIMLAR = ["Gün seç", "Arka plan seç", "İçerik seç", "Yazı seç", "Afişin hazır"];
const $ = (id) => document.getElementById(id);

const durum = {
  adim: 0,
  gun: null, cerceve: null, icerik: null, yazi: null,
  metin: "",                             // seçilen yazının son sayfada elle düzenlenmiş hali
  zoom: 1, kx: 0, ky: 0,                 // içerik boyutu / kayması (afiş genişliğine/yüksekliğine oranla)
  yerlesim: null,                        // son sayfada sabit yerleşim (bkz. yaziSec)
  aci: 0,                                // içeriğin dönüş açısı (radyan, iki parmakla döndürülür)
  yaziAci: 0,                            // yazının dönüş açısı (başlıklarınki her başlıkta: b.aci)
  tx: 0, ty: 0,                          // yazı kayması (afiş genişliğine/yüksekliğine oranla)
  yaziBoyut: 4.6, yaziKonum: "otomatik", yaziRenk: "#d32f2f", font: "Lobster", yaziStil: "kabartma",
  kutular: {},                           // son çizimde içerik ve yazının kapladığı alan (sürükleme için)
  logoBoyut: 1, lx: 0, ly: 0,            // logo boyutu ve sağ alt köşeden kayması
  basliklar: [],
  secili: null,                          // boyutlandırma için seçilen öğe ("icerik", "yazi", "b0".."b2", "logo")                         // son sayfadaki 3 başlık (BASLIK_VARSAYILAN'dan kurulur)
  kaydedildi: true,                      // son afiş indirildi mi
  cikisIzni: false,
};

// ---------- görsel yükleme ----------
const onbellek = new Map();
function yukle(src) {
  if (!onbellek.has(src)) {
    onbellek.set(src, new Promise((ok, hata) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => hata(new Error("Yüklenemedi: " + decodeURIComponent(src)));
      img.src = src;
    }));
  }
  return onbellek.get(src);
}

// ---------- çizim ----------
function boyutAl(cerceveImg) {
  return cerceveImg ? [cerceveImg.naturalWidth || 1080, cerceveImg.naturalHeight || 1080] : [1080, 1080];
}

// Arka planın ortasındaki alan (oran olarak). İçerik ve yazı bu alana yerleşir.
const ALAN = { x: 0.2, y: 0.16, w: 0.6, h: 0.68 };

// İçerik kutusu: yazı varsa alanın üst kısmı, yoksa tamamı
function icerikKutusu(W, H, yaziVar) {
  const h = ALAN.h * (yaziVar ? 0.6 : 1);
  return { x: ALAN.x * W, y: ALAN.y * H, w: ALAN.w * W, h: h * H };
}

function icerikYerlestir(ctx, img, W, H, ayar, yaziVar) {
  const k = icerikKutusu(W, H, yaziVar);
  const s = Math.min(k.w / img.naturalWidth, k.h / img.naturalHeight) * ayar.zoom;
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  const x = k.x + (k.w - w) / 2 + ayar.kx * W, y = k.y + (k.h - h) / 2 + ayar.ky * H;
  const aci = ayar.aci || 0;
  if (!aci) { ctx.drawImage(img, x, y, w, h); return { x, y, w, h }; }
  // Döndürülmüş içerik merkezinin etrafında çizilir; kutu döndürülmemiş halidir, açısı ayrıca tutulur
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(aci);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return { x, y, w, h, aci };
}

function sigdir(ctx, img, W, H) {
  const s = Math.min(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

// Yazı fontları (Türkçe karakter destekli Google Fonts). index.html'deki font bağlantısıyla aynı olmalı.
const FONTLAR = [
  { ad: "El yazısı (Dancing Script)", aile: "Dancing Script", kalinlik: 700 },
  { ad: "Zarif (Great Vibes)", aile: "Great Vibes", kalinlik: 400, carpan: 1.25 },
  { ad: "Eğlenceli (Pacifico)", aile: "Pacifico", kalinlik: 400, carpan: 0.9 },
  { ad: "Kalın el yazısı (Lobster)", aile: "Lobster", kalinlik: 400 },
  { ad: "Sade el yazısı (Courgette)", aile: "Courgette", kalinlik: 400 },
  { ad: "Klasik (Playfair Display)", aile: "Playfair Display", kalinlik: 700 },
  { ad: "Modern (Montserrat)", aile: "Montserrat", kalinlik: 700 },
];
const fontBul = (aile) => FONTLAR.find((f) => f.aile === aile) || FONTLAR[0];
const fontYazisi = (f, boyut) => `${f.kalinlik} ${boyut}px "${f.aile}", system-ui, sans-serif`;

// Rengi açar (oran > 0, beyaza doğru) ya da koyulaştırır (oran < 0, siyaha doğru)
function tonla(hex, oran) {
  const n = parseInt(hex.slice(1), 16);
  const k = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(oran >= 0 ? c + (255 - c) * oran : c * (1 + oran)));
  return `rgb(${k.join(",")})`;
}

// Kabartmalı (3D) yazı: koyu derinlik katmanı, degrade ön yüz, parlama ve gölge.
// beyazKenar: harflerin etrafına kalın beyaz kenar (çıkartma görünümü)
function kabartmaYaz(ctx, satirlar, x, y0, ara, boyut, renk, beyazKenar) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const derinlik = Math.max(2, Math.round(boyut * 0.09));
  const satirY = (i) => y0 + i * ara;
  ctx.lineJoin = "round";

  // 1) Beyaz kenar (derinlik dahil) + yere düşen gölge
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = boyut * 0.25;
  ctx.shadowOffsetY = boyut * 0.08;
  if (beyazKenar) {
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = boyut * 0.24;
    satirlar.forEach((s, i) => ctx.strokeText(s, x, satirY(i) + derinlik));
    ctx.shadowColor = "transparent";
    satirlar.forEach((s, i) => ctx.strokeText(s, x, satirY(i)));
  } else {
    ctx.fillStyle = tonla(renk, -0.65);
    satirlar.forEach((s, i) => ctx.fillText(s, x, satirY(i) + derinlik));
  }
  ctx.restore();

  // 2) Derinlik: alt alta koyu katmanlar
  for (let d = derinlik; d >= 1; d--) {
    ctx.fillStyle = tonla(renk, -0.55 + 0.25 * (1 - d / derinlik));
    satirlar.forEach((s, i) => ctx.fillText(s, x, satirY(i) + d));
  }

  // 3) Ön yüz: ayrı tuvalde degrade + üstten parlama, sonra ana tuvale
  const on = document.createElement("canvas");
  on.width = W; on.height = H;
  const o = on.getContext("2d");
  o.font = ctx.font; o.textAlign = "center"; o.textBaseline = "middle";
  satirlar.forEach((s, i) => {
    const y = satirY(i);
    const g = o.createLinearGradient(0, y - boyut * 0.5, 0, y + boyut * 0.5);
    g.addColorStop(0, tonla(renk, 0.3));
    g.addColorStop(0.45, renk);
    g.addColorStop(1, tonla(renk, -0.25));
    o.fillStyle = g;
    o.fillText(s, x, y);
  });
  o.globalCompositeOperation = "source-atop";
  satirlar.forEach((s, i) => {
    const y = satirY(i);
    const p = o.createLinearGradient(0, y - boyut * 0.5, 0, y);
    p.addColorStop(0, "rgba(255,255,255,.6)");
    p.addColorStop(0.5, "rgba(255,255,255,.2)");
    p.addColorStop(1, "rgba(255,255,255,0)");
    o.fillStyle = p;
    o.fillRect(0, y - boyut * 0.6, W, boyut * 0.6);
  });
  o.globalCompositeOperation = "source-over";
  o.strokeStyle = tonla(renk, -0.45);
  o.lineWidth = Math.max(1, boyut * 0.018);
  satirlar.forEach((s, i) => o.strokeText(s, x, satirY(i)));
  ctx.drawImage(on, 0, 0);
}

function metinYaz(ctx, metin, W, H, ayar) {
  const f = fontBul(ayar.font);
  const stil = ayar.yaziStil || "duz";
  const aralik = stil === "duz" ? 1.25 : 1.32;
  const maxW = W * 0.92;                 // yazı afişin soldan sağa tüm genişliğine yayılır (kenarlarda küçük pay)
  // Verilen harf boyutunda metni satırlara böler
  const sar = (b) => {
    ctx.font = fontYazisi(f, b);
    const satirlar = [];
    for (const paragraf of metin.split(/\n/)) {
      let satir = "";
      for (const kelime of paragraf.split(/\s+/).filter(Boolean)) {
        const dene = satir ? satir + " " + kelime : kelime;
        if (ctx.measureText(dene).width > maxW && satir) { satirlar.push(satir); satir = kelime; }
        else satir = dene;
      }
      satirlar.push(satir);
    }
    return satirlar;
  };
  // Uzun yazı kendine ayrılan yüksekliğe sığacak kadar küçültülür (varsayılan boyuta göre ölçülür,
  // böylece "Yazı boyutu" ayarı yine orantılı çalışır)
  const temel = W * VARSAYILAN_AYAR.yaziBoyut / 100 * (f.carpan || 1);
  const enFazla = H * ALAN.h * (ayar.icerikVar ? 0.42 : 0.9);
  let k = 1;
  while (k > 0.55 && sar(temel * k).length * temel * k * aralik > enFazla) k -= 0.05;
  const boyut = Math.round(W * ayar.yaziBoyut / 100 * (f.carpan || 1) * k);
  const satirlar = sar(boyut);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const ara = boyut * aralik;
  const toplam = ara * satirlar.length;
  const ust = ALAN.y * H, alt = (ALAN.y + ALAN.h) * H;
  // "otomatik": içerik varsa altta, yoksa ortada
  const konum = ayar.yaziKonum === "otomatik" ? (ayar.icerikVar ? "alt" : "orta") : ayar.yaziKonum;
  const x = W / 2 + (ayar.tx || 0) * W;
  const y0 = (konum === "ust" ? ust + ara / 2
    : konum === "orta" ? (ust + alt - toplam) / 2 + ara / 2
    : alt - toplam + ara / 2) + (ayar.ty || 0) * H;
  const genis = Math.max(...satirlar.map((s) => ctx.measureText(s).width));
  const kutu = { x: x - genis / 2, y: y0 - ara / 2, w: genis, h: toplam };   // sürükleme için yazının kutusu
  aciliCiz(ctx, kutu, ayar.yaziAci, () => stilliYaz(ctx, satirlar, x, y0, ara, boyut, ayar.yaziRenk, stil));
  return kutu;
}

// Çizimi kutunun merkezi etrafında verilen açıyla döndürür; kutuya açıyı ekler (seçim çerçevesi ve dokunma için)
function aciliCiz(ctx, kutu, aci, ciz) {
  if (!aci) { ciz(); return; }
  const cx = kutu.x + kutu.w / 2, cy = kutu.y + kutu.h / 2;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(aci); ctx.translate(-cx, -cy);
  ciz();
  ctx.restore();
  kutu.aci = aci;
}

// Satırları seçilen stilde basar (düz, kabartmalı, kabartmalı + beyaz kenar)
function stilliYaz(ctx, satirlar, x, y0, ara, boyut, renk, stil) {
  if (stil === "duz") {
    ctx.save();
    ctx.fillStyle = renk;
    ctx.shadowColor = "rgba(255,255,255,.8)";
    ctx.shadowBlur = boyut * 0.3;
    satirlar.forEach((s, i) => ctx.fillText(s, x, y0 + i * ara));
    ctx.restore();
  } else {
    kabartmaYaz(ctx, satirlar, x, y0, ara, boyut, renk, stil === "kabartma-kenar");
  }
}

// Son sayfadaki 3 başlık: her birinin kendi metni, fontu, stili, rengi ve boyutu var; sürüklenerek taşınır.
// y: varsayılan dikey yeri (afiş yüksekliğine oranla)
const BASLIK_VARSAYILAN = [
  { metin: "", font: "Lobster", stil: "kabartma", renk: "#d32f2f", boyut: 7, y: 0.09 },
  { metin: "", font: "Montserrat", stil: "kabartma-kenar", renk: "#0d47a1", boyut: 4.5, y: 0.19 },
  { metin: "", font: "Dancing Script", stil: "kabartma-kenar", renk: "#1b5e20", boyut: 4.5, y: 0.91 },
];
const baslikSifirla = () => BASLIK_VARSAYILAN.map((b) => ({ ...b, tx: 0, ty: 0, aci: 0 }));

function baslikYaz(ctx, b, W, H) {
  const f = fontBul(b.font);
  const satirlar = b.metin.split(/\n/).map((s) => s.trim()).filter(Boolean);
  let boyut = W * b.boyut / 100 * (f.carpan || 1);
  ctx.font = fontYazisi(f, boyut);
  // Afişin genişliğine sığmayan başlık küçültülür
  const enGenis = Math.max(...satirlar.map((s) => ctx.measureText(s).width));
  if (enGenis > W * 0.94) { boyut *= W * 0.94 / enGenis; ctx.font = fontYazisi(f, boyut); }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const ara = boyut * (b.stil === "duz" ? 1.25 : 1.32);
  const toplam = ara * satirlar.length;
  const x = W / 2 + b.tx * W;
  const y0 = b.y * H - toplam / 2 + ara / 2 + b.ty * H;
  const genis = Math.max(...satirlar.map((s) => ctx.measureText(s).width));
  const kutu = { x: x - genis / 2, y: y0 - ara / 2, w: genis, h: toplam };
  aciliCiz(ctx, kutu, b.aci, () => stilliYaz(ctx, satirlar, x, y0, ara, boyut, b.renk, b.stil));
  return kutu;
}

// Her afişte bulunan logo (en üst katman). Varsayılan yeri sağ alt köşe; sürüklenip büyütülüp küçültülebilir.
const LOGO = { dosya: "logo.png", genislik: 0.21, bosluk: 0.015 };

function logoCiz(ctx, img, W, H, ayar) {
  const w = W * LOGO.genislik * (ayar.logoBoyut || 1), h = w * img.naturalHeight / img.naturalWidth, p = W * LOGO.bosluk;
  const icerde = (v, ust) => Math.max(0, Math.min(ust, v));   // afişin dışına taşmasın
  const x = icerde(W - w - p + (ayar.lx || 0) * W, W - w), y = icerde(H - h - p + (ayar.ly || 0) * H, H - h);
  ctx.drawImage(img, x, y, w, h);
  return { x, y, w, h };
}

async function ciz(canvas, { cerceve, icerik, yazi }, ayar, hedefGenislik) {
  const [lImg, cImg, iImg, yImg] = await Promise.all([
    yukle(LOGO.dosya),
    cerceve ? yukle(cerceve.dosya) : null,
    icerik ? yukle(icerik.dosya) : null,
    yazi && yazi.dosya ? yukle(yazi.dosya) : null,
  ]);
  if (yazi?.metin) {
    try { await document.fonts.load(fontYazisi(fontBul(ayar.font), 40), yazi.metin); } catch { /* yedek font kullanılır */ }
  }
  const basliklar = (ayar.basliklar || []).map((b, i) => ({ ...b, i })).filter((b) => b.metin.trim());
  await Promise.all(basliklar.map((b) => document.fonts.load(fontYazisi(fontBul(b.font), 40), b.metin).catch(() => {})));
  const [W0, H0] = boyutAl(cImg);
  // Küçük arka planlar indirilen afişte en az 1080 piksel genişliğe büyütülür
  const olcek = hedefGenislik ? hedefGenislik / W0 : Math.max(1, AFIS_EN_AZ / W0);
  const W = Math.round(W0 * olcek), H = Math.round(H0 * olcek);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  // Katmanlar: arka plan (cerceveler klasörü) → içerik (ortadaki alanda) → yazı → logo
  const kutular = {};
  if (cImg) ctx.drawImage(cImg, 0, 0, W, H);
  // Son sayfada yerleşim, sayfaya girildiği andaki duruma göre sabittir (ayar.yerlesim): içerik kaldırılınca
  // ya da yazı silinince hiçbir öğe yer değiştirmez. Küçük resimlerde o anki duruma göre yerleşir.
  const yaziYeri = ayar.yerlesim ? ayar.yerlesim.yazi : !!(yImg || yazi?.metin);
  const icerikYeri = ayar.yerlesim ? ayar.yerlesim.icerik : !!iImg;
  if (iImg) kutular.icerik = icerikYerlestir(ctx, iImg, W, H, ayar, yaziYeri);
  if (yImg) sigdir(ctx, yImg, W, H);
  else if (yazi && yazi.metin) kutular.yazi = metinYaz(ctx, yazi.metin, W, H, { ...ayar, icerikVar: icerikYeri });
  for (const b of basliklar) kutular["b" + b.i] = baslikYaz(ctx, b, W, H);
  kutular.logo = logoCiz(ctx, lImg, W, H, ayar);
  return kutular;
}

const AFIS_EN_AZ = 1080;
const VARSAYILAN_AYAR = { logoBoyut: 1, lx: 0, ly: 0, zoom: 1, kx: 0, ky: 0, aci: 0, tx: 0, ty: 0, yaziBoyut: 4.6, yaziKonum: "otomatik", yaziRenk: "#d32f2f", font: "Lobster", yaziStil: "kabartma" };

async function kucukResim(katmanlar) {
  const c = document.createElement("canvas");
  await ciz(c, katmanlar, VARSAYILAN_AYAR, 400);
  return c.toDataURL("image/png");
}

// ---------- ekranlar ----------
function kart({ ust, ad, alt, sec }) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "kart";
  b.append(ust);
  const e = document.createElement("div");
  e.className = "etiket";
  e.textContent = ad;
  if (alt) { const s = document.createElement("small"); s.textContent = alt; e.append(s); }
  b.append(e);
  b.addEventListener("click", sec);
  return b;
}

function resimEl(src) {
  const img = document.createElement("img");
  img.className = "resim";
  img.alt = "";
  img.loading = "lazy";
  if (src) img.src = src;
  return img;
}

function bosMesaj(html) {
  const d = document.createElement("div");
  d.className = "bos";
  d.innerHTML = html;
  return d;
}

function klasorYolu(alt) {
  return `<code>gunler/…${durum.gun ? durum.gun.ad : ""}/${alt}/</code>`;
}

function ilerle(adim) {
  history.pushState({ adim }, "");
  goster(adim);
}

// Başlığın yanındaki seçim özeti (Gün › Arka plan › İçerik)
function ozetGuncelle() {
  const adim = durum.adim;
  const ozet = [durum.gun, durum.cerceve, durum.icerik || (adim > 2 && { ad: "İçeriksiz" })].slice(0, adim).filter(Boolean).map((x) => x.ad);
  $("secimOzet").textContent = ozet.join(" › ");
}

function goster(adim) {
  durum.adim = adim;
  const izgara = $("izgara");
  izgara.replaceChildren();
  $("izgara").hidden = adim === 4;
  $("sonuc").hidden = adim !== 4;
  $("geriBtn").hidden = adim === 0;
  $("adimBaslik").textContent = ADIMLAR[adim];
  document.querySelectorAll("#adimlar li").forEach((li) => {
    const n = +li.dataset.adim;
    li.classList.toggle("aktif", n === adim);
    li.classList.toggle("bitti", n < adim);
  });
  ozetGuncelle();

  if (adim === 0) {
    if (!VERI.gunler.length) izgara.append(bosMesaj("Henüz gün eklenmemiş. <code>gunler/</code> klasörüne bir gün klasörü ekleyip listeyi güncelleyin."));
    for (const g of VERI.gunler) {
      const ust = document.createElement("div");
      ust.className = "gun-ikon";
      ust.textContent = g.ad;
      izgara.append(kart({
        ust, ad: g.ad,
        alt: `${g.cerceveler.length} arka plan · ${g.icerikler.length} içerik · ${g.yazilar.length} yazı`,
        sec: () => { durum.gun = g; ilerle(1); },
      }));
    }
  } else if (adim === 1) {
    const l = durum.gun.cerceveler;
    if (!l.length) izgara.append(bosMesaj(`Bu gün için arka plan yok. JPG ya da PNG dosyalarını ${klasorYolu("cerceveler")} klasörüne koyun.`));
    for (const c of l) {
      const img = resimEl();
      izgara.append(kart({ ust: img, ad: c.ad, sec: () => { durum.cerceve = c; ilerle(2); } }));
      kucukResim({ cerceve: c }).then((u) => (img.src = u)).catch(() => (img.src = c.dosya));
    }
  } else if (adim === 2) {
    const l = durum.gun.icerikler;
    const yok = document.createElement("div");
    yok.className = "metin-onizleme";
    yok.textContent = "İçerik olmadan devam et";
    izgara.append(kart({ ust: yok, ad: "İçeriksiz", alt: "Sadece arka plan ve yazı", sec: () => { durum.icerik = null; ilerle(3); } }));
    if (!l.length) izgara.append(bosMesaj(`Bu gün için henüz içerik görseli yok. Görselleri ${klasorYolu("icerikler")} klasörüne koyun.`));
    for (const i of l) {
      const img = resimEl();
      izgara.append(kart({ ust: img, ad: i.ad, sec: () => { durum.icerik = i; ilerle(3); } }));
      kucukResim({ cerceve: durum.cerceve, icerik: i }).then((u) => (img.src = u)).catch(() => (img.src = i.dosya));
    }
  } else if (adim === 3) {
    const l = durum.gun.yazilar;
    const bos = document.createElement("div");
    bos.className = "metin-onizleme";
    bos.textContent = "Kendi yazını yaz";
    izgara.append(kart({ ust: bos, ad: "Kendi yazım", alt: "Yazıyı son sayfada sen yazarsın", sec: () => yaziSec({ ad: "Kendi yazım", metin: "" }) }));
    if (!l.length) izgara.append(bosMesaj(`Bu gün için henüz hazır yazı yok. PNG ya da .txt dosyalarını ${klasorYolu("yazilar")} klasörüne koyun.`));
    for (const y of l) {
      const img = resimEl();
      izgara.append(kart({ ust: img, ad: y.ad, alt: y.metin ? y.metin.slice(0, 60) : "", sec: () => yaziSec(y) }));
      kucukResim({ cerceve: durum.cerceve, icerik: durum.icerik, yazi: y }).then((u) => (img.src = u));
    }
  } else {
    const metinli = durum.yazi?.metin !== undefined;   // .txt yazılar düzenlenebilir
    $("metinAyar").hidden = !metinli;
    $("metin").value = durum.metin;
    $("zoomAyar").hidden = !durum.icerik;
    durum.secili = null;
    ayarlariGoster();
    gecmisSifirla();
    afisiCiz();
  }
  window.scrollTo(0, 0);
}

function yaziSec(y) {
  durum.yazi = y;
  // Afiş sayfasının yerleşimi: yazı seçildiği için yazıya yer ayrılır ("Kendi yazım" boş başlasa da),
  // içerik o an varsa içerik de yer tutar. Sonradan içerik kaldırılsa da bu değişmez.
  durum.yerlesim = { yazi: true, icerik: !!durum.icerik };
  durum.metin = y.metin || "";
  durum.logoBoyut = 1; durum.lx = 0; durum.ly = 0;
  durum.zoom = 1; durum.kx = 0; durum.ky = 0; durum.aci = 0; durum.yaziAci = 0; durum.tx = 0; durum.ty = 0;
  durum.kaydedildi = false;
  ilerle(4);
}

let cizimSirasi = Promise.resolve();
let cizimBekliyor = false;
// Sırada bekleyen bir çizim varsa yenisi eklenmez; o çizim en güncel durumu okur (yazarken takılmasın)
function afisiCiz() {
  if (cizimBekliyor) return;
  cizimBekliyor = true;
  cizimSirasi = cizimSirasi.then(() => {
    cizimBekliyor = false;
    const yazi = durum.yazi?.metin !== undefined ? { ...durum.yazi, metin: durum.metin } : durum.yazi;
    return ciz($("tuval"), { cerceve: durum.cerceve, icerik: durum.icerik, yazi }, durum);
  }).then((k) => {
    durum.kutular = k;
    if (durum.secili && !k[durum.secili]) seciliBirak();   // seçili öğe afişten kalktıysa (ör. başlık silindi)
    else if (durum.secili) seciliCerceve($("tuval"), k[durum.secili]);
  }).catch((e) => alert(e.message));
}

// Seçili öğenin etrafına kesik çizgili çerçeve (yalnızca ekranda; indirmeden/paylaşmadan önce kaldırılır)
function seciliCerceve(canvas, k) {
  const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height, p = W * 0.008;
  const lw = Math.max(2, W * 0.004);
  if (k.aci) {
    // Döndürülmüş içerik: çerçeve de onunla birlikte döner
    ctx.save();
    ctx.translate(k.x + k.w / 2, k.y + k.h / 2);
    ctx.rotate(k.aci);
    ctx.lineWidth = lw;
    ctx.setLineDash([W * 0.016, W * 0.01]);
    const kut = [-k.w / 2 - p, -k.h / 2 - p, k.w + 2 * p, k.h + 2 * p];
    ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.strokeRect(...kut);
    ctx.lineDashOffset = W * 0.013;
    ctx.strokeStyle = "#fff"; ctx.strokeRect(...kut);
    ctx.restore();
    return;
  }
  // Kenardaki öğede (ör. logo) çerçeve afişin dışına taşıp kaybolmasın
  const x0 = Math.max(lw / 2, k.x - p), y0 = Math.max(lw / 2, k.y - p);
  const x1 = Math.min(W - lw / 2, k.x + k.w + p), y1 = Math.min(H - lw / 2, k.y + k.h + p);
  k = { x: x0 + p, y: y0 + p, w: x1 - x0 - 2 * p, h: y1 - y0 - 2 * p };
  ctx.save();
  ctx.lineWidth = lw;
  ctx.setLineDash([W * 0.016, W * 0.01]);
  ctx.strokeStyle = "rgba(0,0,0,.75)";
  ctx.strokeRect(k.x - p, k.y - p, k.w + 2 * p, k.h + 2 * p);
  ctx.lineDashOffset = W * 0.013;
  ctx.strokeStyle = "#fff";
  ctx.strokeRect(k.x - p, k.y - p, k.w + 2 * p, k.h + 2 * p);
  ctx.restore();
}

function seciliYap(hedef) {
  durum.secili = hedef;
  afisiCiz();                    // seçim afişi değiştirmez: "kaydedilmedi" sayılmaz
}
function seciliBirak() {
  if (!durum.secili) return;
  seciliYap(null);
}

// ---------- onay penceresi ----------
function onayla(metin, evetYazi = "Evet") {
  return new Promise((ok) => {
    const d = $("onay");
    $("onayMetin").textContent = metin;
    $("onayEvet").textContent = evetYazi;
    const bitir = (v) => { d.close(); $("onayEvet").onclick = $("onayHayir").onclick = d.oncancel = null; ok(v); };
    $("onayEvet").onclick = () => bitir(true);
    $("onayHayir").onclick = () => bitir(false);
    d.oncancel = (e) => { e.preventDefault(); bitir(false); };
    d.showModal();
  });
}

// ---------- gezinme (geri tuşu, Esc, butonlar) ----------
const KAYITSIZ_UYARI = "Afişi henüz indirmediniz. Kaydetmeden çıkılsın mı?";

function geriGit() {
  if ($("onay").open) return;
  if (durum.adim > 0) history.back();
}

window.addEventListener("popstate", async (e) => {
  const hedef = e.state?.adim ?? 0;
  if (durum.adim === 4 && hedef < 4 && !durum.kaydedildi && !durum.cikisIzni) {
    history.pushState({ adim: 4 }, "");            // geri gitmeyi şimdilik iptal et
    if (await onayla(KAYITSIZ_UYARI, "Çık")) {
      durum.cikisIzni = true;
      history.go(-(4 - hedef));
    }
    return;
  }
  durum.cikisIzni = false;
  if (hedef < 4) durum.kaydedildi = true;
  goster(Math.min(hedef, durum.gun ? 4 : 0));
});

$("geriBtn").addEventListener("click", geriGit);
$("degistirBtn").addEventListener("click", geriGit);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || $("onay").open) return;
  if (!$("renkMenu").hidden) { renkMenusuKapat(); return; }
  if (durum.adim === 4 && durum.secili) seciliBirak();   // önce seçim kalkar, sonraki Esc geri gider
  else geriGit();
});

$("yeniBtn").addEventListener("click", async () => {
  if (!durum.kaydedildi && !(await onayla(KAYITSIZ_UYARI, "Çık"))) return;
  durum.kaydedildi = true;
  durum.cikisIzni = true;
  history.go(-durum.adim);
});

// Programdan (sayfadan) çıkışta onay
window.addEventListener("beforeunload", (e) => { e.preventDefault(); e.returnValue = ""; });

// ---------- afiş ayarları ----------
function degisti() { durum.kaydedildi = false; afisiCiz(); }

// Yan paneldeki ayarları durumdan doldurur (sayfa açılışında ve geri al / yinele sonrası)
function ayarlariGoster() {
  $("metin").value = durum.metin;
  $("zoomAyar").hidden = !durum.icerik;
  ozetGuncelle();
  $("logoBoyut").value = Math.round(durum.logoBoyut * 100);
  $("zoom").value = Math.round(durum.zoom * 100);
  $("font").value = durum.font;
  $("yaziStil").value = durum.yaziStil;
  $("yaziBoyut").value = durum.yaziBoyut;
  $("yaziKonum").value = durum.yaziKonum;
  $("yaziRenk").value = durum.yaziRenk;
  basliklariKur();
}

// ---------- geri al / yinele ----------
// Geri alınanlar: afiş üzerindeki sürükleme (parmak / fare) ve boyutlandırma (iki parmak / fare tekerleği),
// yazının ve 3 başlığın renk değişimi (renk menüsünden ya da yan paneldeki renk kutusundan), içeriğin kaldırılması.
// Yan paneldeki diğer ayarlar, yazı ve başlık metinleri, çift dokunmayla hizalama geçmişe girmez.
// Her hareket, değiştirdiği alanların önceki ve sonraki değeri olarak saklanır; geri alma yalnızca o alanlara dokunur.
const gecmis = { liste: [], yer: 0, once: null, zamanlayici: null };
function hareketAlanlari() {
  const v = {};
  for (const a of ["icerik", "zoom", "kx", "ky", "aci", "yaziAci", "tx", "ty", "yaziBoyut", "logoBoyut", "lx", "ly", "yaziRenk"]) v[a] = durum[a];
  durum.basliklar.forEach((b, i) => { v[`b${i}.tx`] = b.tx; v[`b${i}.ty`] = b.ty; v[`b${i}.boyut`] = b.boyut; v[`b${i}.renk`] = b.renk; v[`b${i}.aci`] = b.aci || 0; });
  return v;
}
function alanYaz(ad, deger) {
  const [b, a] = ad.split(".");
  if (a) durum.basliklar[+b[1]][a] = deger; else durum[ad] = deger;
}
function gecmisSifirla() {
  clearTimeout(gecmis.zamanlayici);
  gecmis.liste = []; gecmis.yer = 0; gecmis.once = null;
  gecmisButonlari();
}
// Hareket başlarken (ilk parmak / ilk tekerlek) o anki değerler alınır…
function hareketBasla() { if (!gecmis.once) gecmis.once = hareketAlanlari(); }
// …hareket bitince değişen alanlar tek adım olarak kaydedilir
function hareketBitti() {
  clearTimeout(gecmis.zamanlayici);
  const once = gecmis.once;
  gecmis.once = null;
  if (!once) return;
  const sonra = hareketAlanlari(), fark = {};
  for (const a in once) if (once[a] !== sonra[a]) fark[a] = [once[a], sonra[a]];
  if (!Object.keys(fark).length) return;
  gecmis.liste.splice(gecmis.yer);              // geri alınmış adımların üstüne yeni hareket: yinele listesi silinir
  gecmis.liste.push(fark);
  if (gecmis.liste.length > 100) gecmis.liste.shift();
  gecmis.yer = gecmis.liste.length;
  gecmisButonlari();
}
const hareketIptal = () => { gecmis.once = null; };
function gecmisGit(adim) {
  hareketBitti();                               // süren tekerlek hareketi varsa önce o kaydedilsin
  const geri = adim < 0;
  if (geri ? gecmis.yer <= 0 : gecmis.yer >= gecmis.liste.length) return;
  const fark = gecmis.liste[geri ? --gecmis.yer : gecmis.yer++];
  for (const a in fark) alanYaz(a, fark[a][geri ? 0 : 1]);
  ayarlariGoster();
  durum.kaydedildi = false;
  afisiCiz();
  gecmisButonlari();
}
function gecmisButonlari() {
  $("geriAlBtn").disabled = gecmis.yer <= 0;
  $("yineleBtn").disabled = gecmis.yer >= gecmis.liste.length;
}
$("geriAlBtn").addEventListener("click", () => gecmisGit(-1));
$("yineleBtn").addEventListener("click", () => gecmisGit(1));
// Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z). Yazı kutusundayken tarayıcının kendi geri alması çalışır.
document.addEventListener("keydown", (e) => {
  if (durum.adim !== 4 || !(e.ctrlKey || e.metaKey) || $("onay").open) return;
  if (e.target.matches?.("input[type=text], textarea")) return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) { e.preventDefault(); gecmisGit(-1); }
  else if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); gecmisGit(1); }
});
$("metin").addEventListener("input", (e) => { durum.metin = e.target.value; degisti(); });
$("logoBoyut").addEventListener("input", (e) => { durum.logoBoyut = e.target.value / 100; degisti(); });
$("zoom").addEventListener("input", (e) => { durum.zoom = e.target.value / 100; degisti(); });
$("yaziBoyut").addEventListener("input", (e) => { durum.yaziBoyut = +e.target.value; degisti(); });
// Konum listesinden seçim yapınca elle sürüklenmiş kayma sıfırlanır
$("yaziKonum").addEventListener("change", (e) => { durum.yaziKonum = e.target.value; durum.tx = durum.ty = 0; degisti(); });
$("yaziRenk").addEventListener("input", (e) => { hareketBasla(); durum.yaziRenk = e.target.value; degisti(); });
$("yaziRenk").addEventListener("change", () => hareketBitti());   // renk seçici kapanınca tek adım
$("yaziStil").addEventListener("change", (e) => { durum.yaziStil = e.target.value; degisti(); });
$("font").addEventListener("change", (e) => { durum.font = e.target.value; degisti(); });
for (const f of FONTLAR) $("font").append(new Option(f.ad, f.aile));
// Fontları önceden yükle (Türkçe karakterlerle), ilk çizimde yedek font görünmesin
for (const f of FONTLAR) document.fonts.load(fontYazisi(f, 40), "ğüşıöçİĞÜŞÖÇ Aa").catch(() => {});

// Başlık ayarları: her başlık için ayrı metin, stil, font, boyut ve renk
function basliklariKur() {
  if (durum.basliklar.length !== BASLIK_VARSAYILAN.length) durum.basliklar = baslikSifirla();
  const kutu = $("basliklar");
  kutu.replaceChildren();
  durum.basliklar.forEach((b, i) => {
    const d = document.createElement("details");
    d.open = i === 0 || !!b.metin;
    const ozet = document.createElement("summary");
    ozet.textContent = `Başlık ${i + 1}`;
    const kisa = document.createElement("small");
    const kisaYaz = () => (kisa.textContent = b.metin ? b.metin.slice(0, 24) : "boş");
    kisaYaz();
    ozet.append(kisa);
    const alan = document.createElement("div");
    alan.className = "icerik-alan";
    const etiket = (ad, el) => { const l = document.createElement("label"); l.append(ad, el); return l; };
    const sec = (secenekler, deger) => {
      const s = document.createElement("select");
      for (const [v, ad] of secenekler) s.append(new Option(ad, v));
      s.value = deger;
      return s;
    };
    const metin = document.createElement("input");
    metin.type = "text"; metin.value = b.metin; metin.placeholder = "Başlık yazın (boşsa görünmez)";
    metin.spellcheck = true; metin.lang = "tr";
    metin.addEventListener("input", () => { b.metin = metin.value; kisaYaz(); degisti(); });
    const stil = sec([...$("yaziStil").options].map((o) => [o.value, o.text]), b.stil);
    stil.addEventListener("change", () => { b.stil = stil.value; degisti(); });
    const font = sec(FONTLAR.map((f) => [f.aile, f.ad]), b.font);
    font.addEventListener("change", () => { b.font = font.value; degisti(); });
    const boyut = document.createElement("input");
    Object.assign(boyut, { type: "range", min: 1.5, max: 14, step: 0.1, value: b.boyut });
    boyut.dataset.baslikBoyut = i;
    boyut.addEventListener("input", () => { b.boyut = +boyut.value; degisti(); });
    const renk = document.createElement("input");
    renk.type = "color"; renk.value = b.renk; renk.dataset.baslikRenk = i;
    renk.addEventListener("input", () => { hareketBasla(); b.renk = renk.value; degisti(); });
    renk.addEventListener("change", () => hareketBitti());
    alan.append(etiket("Metin", metin), etiket("Stil", stil), etiket("Font", font), etiket("Boyut", boyut), etiket("Renk", renk));
    d.append(ozet, alan);
    kutu.append(d);
  });
}

// Boyutlandırılabilen öğeler: değeri oku / yaz (aynı sınırlarla) ve yan paneldeki kaydırıcıyı eşle
function boyutAyari(hedef) {
  if (hedef === "icerik") return { al: () => durum.zoom, ver: (v) => (durum.zoom = v), min: 0.3, max: 2, kaydirici: $("zoom"), carpan: 100 };
  if (hedef === "yazi") return { al: () => durum.yaziBoyut, ver: (v) => (durum.yaziBoyut = v), min: 1.5, max: 9, kaydirici: $("yaziBoyut"), carpan: 1 };
  if (hedef === "logo") return { al: () => durum.logoBoyut, ver: (v) => (durum.logoBoyut = v), min: 0.5, max: 2.5, kaydirici: $("logoBoyut"), carpan: 100 };
  if (hedef?.[0] === "b") {
    const i = +hedef[1], b = durum.basliklar[i];
    return { al: () => b.boyut, ver: (v) => (b.boyut = v), min: 1.5, max: 14, kaydirici: document.querySelector(`[data-baslik-boyut="${i}"]`), carpan: 1 };
  }
  return null;
}
function boyutla(hedef, baslangic, oran) {
  const a = boyutAyari(hedef);
  if (!a) return;
  const v = Math.max(a.min, Math.min(a.max, baslangic * oran));
  a.ver(v);
  if (a.kaydirici) a.kaydirici.value = a.carpan === 100 ? Math.round(v * 100) : v;
  degisti();
}

// Döndürülebilen öğeler: içerik, yazı ve 3 başlık (logo dönmez)
function aciAyari(hedef) {
  if (hedef === "icerik") return { al: () => durum.aci, ver: (v) => (durum.aci = v) };
  if (hedef === "yazi") return { al: () => durum.yaziAci, ver: (v) => (durum.yaziAci = v) };
  if (hedef?.[0] === "b") { const b = durum.basliklar[+hedef[1]]; return { al: () => b.aci || 0, ver: (v) => (b.aci = v) }; }
  return null;
}

// Açıyı -180..180 dereceye getirir; düze (0°, ±90°, 180°) 3 dereceden yakınsa oraya oturtur
function aciDuzelt(a) {
  a = Math.atan2(Math.sin(a), Math.cos(a));
  const dik = Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
  return Math.abs(a - dik) < Math.PI / 60 ? dik : a;
}

// Çift tıklama / çift dokunma: başlık, içerik ve yazı yatayda ortalanır; logo sağ kenara hizalanır (dikey yeri korunur)
function hizala(hedef) {
  if (hedef === "logo") durum.lx = 0;
  else if (hedef === "yazi") durum.tx = 0;
  else if (hedef === "icerik") durum.kx = 0;
  else if (hedef?.[0] === "b") durum.basliklar[+hedef[1]].tx = 0;
  else return;
  degisti();
}

// Afiş üzerinde:
//  - sürükleme parmağın altındaki öğeyi taşır; başka öğe sürüklenirse seçim kalkar
//  - tek dokunuş öğeyi boyutlandırma için seçer (kesik çizgili çerçeve); aynı öğeye yine dokununca seçim biter.
//    Seçim varken başka öğeye tek dokunuş seçimi ona geçirir, boş yere tek dokunuş seçimi kaldırır;
//    sürükleme ve basılı tutma eski seçimi kaldırır.
//  - iki parmak ve fare tekerleği YALNIZCA seçili öğeyi boyutlandırır (başka öğe yanlışlıkla boyutlanmasın);
//    seçili öğe içerik, yazı ya da başlıksa iki parmak (bilgisayarda Shift + tekerlek) onu döndürür de
//  - çift tıklama / çift dokunma hizalar
//  - yazı ya da başlık üzerinde basılı tutmak (bilgisayarda sağ tık) renk menüsünü, içerikte "Kaldır" menüsünü açar
//  - öğe olmayan yerden parmakla yukarı / aşağı kaydırmak sayfayı kaydırır
// Öncelik: logo, başlık, yazı, içerik
(() => {
  const t = $("tuval");
  const parmaklar = new Map();              // pointerId -> [clientX, clientY]
  let son = null, hedef = null, tutam = null;
  // Son çizimden beri yapılan kayma (kutular bir sonraki çizimde güncellenir); sınır hesabı için
  let toplamKayma = [0, 0], sonKutu = null;
  let basla = null;                         // dokunuşun başladığı yer: tek dokunuş mu, sürükleme mi
  let sonDokunus = null;                     // çift tıklama / çift dokunma tespiti için
  let kaydir = null;                         // boş yerden sayfa kaydırma: son parmak yüksekliği
  let basiliTut = null;                      // basılı tutma zamanlayıcısı
  const basiliIptal = () => { clearTimeout(basiliTut); basiliTut = null; };
  const icinde = (k, x, y, pay) => {
    if (!k) return false;
    if (k.aci) {
      // Döndürülmüş kutu: nokta, kutunun merkezine göre ters döndürülüp denetlenir
      const cx = k.x + k.w / 2, cy = k.y + k.h / 2, c = Math.cos(-k.aci), s = Math.sin(-k.aci);
      const dx = x - cx, dy = y - cy;
      x = cx + dx * c - dy * s; y = cy + dx * s + dy * c;
    }
    return x >= k.x - pay && x <= k.x + k.w + pay && y >= k.y - pay && y <= k.y + k.h + pay;
  };
  const hedefBul = (cx, cy) => {
    const r = t.getBoundingClientRect();
    const x = (cx - r.left) * (t.width / r.width), y = (cy - r.top) * (t.height / r.height);
    const pay = t.width * 0.01;
    const baslik = [0, 1, 2].find((i) => icinde(durum.kutular["b" + i], x, y, pay));
    return icinde(durum.kutular.logo, x, y, 0) ? "logo" : baslik !== undefined ? "b" + baslik : icinde(durum.kutular.yazi, x, y, pay) ? "yazi" : icinde(durum.kutular.icerik, x, y, 0) ? "icerik" : null;
  };
  const parmakAcisi = () => { const [a, b] = [...parmaklar.values()]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const mesafe = () => { const [a, b] = [...parmaklar.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };

  t.addEventListener("pointerdown", (e) => {
    parmaklar.set(e.pointerId, [e.clientX, e.clientY]);
    if (parmaklar.size === 1) hareketBasla();
    try { t.setPointerCapture(e.pointerId); } catch { /* bazı tarayıcılar reddedebilir */ }
    if (parmaklar.size >= 2) {
      // İkinci parmak: tek dokunuş ve sürükleme iptal; seçili öğe varsa boyutlanır
      basla = null; son = null; kaydir = null; basiliIptal();
      const ayar = parmaklar.size === 2 && boyutAyari(durum.secili);
      tutam = ayar ? { mesafe: mesafe(), deger: ayar.al(), aci: parmakAcisi(), aci0: aciAyari(durum.secili)?.al() } : null;
      return;
    }
    const bulunan = hedefBul(e.clientX, e.clientY);
    basla = { x: e.clientX, y: e.clientY, hedef: bulunan, onceki: durum.secili };
    if (!bulunan) {
      sonDokunus = null; hedef = null;
      // Afiş dokunmatik ekranda sayfayı kendisi kaydırmaz (touch-action: none); boş yerden kaydırma elle yapılır
      if (e.pointerType !== "mouse") kaydir = e.clientY;
      return;
    }
    // Fare çift tıklaması da parmakla çift dokunma da aynı yoldan algılanır
    const simdi = performance.now(), d = sonDokunus;
    if (d && d.hedef === bulunan && simdi - d.zaman < 400 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 30) {
      sonDokunus = null; basla = null; hedef = null;
      // İlk dokunuşun seçim değişikliği geri alınır; başka öğe seçiliyse o seçim kalkmış olarak kalır
      const sonuc = d.onceki === bulunan ? bulunan : null;
      if (durum.secili !== sonuc) seciliYap(sonuc);
      hareketIptal();                          // hizalama geçmişe girmez
      hizala(bulunan);
      return;
    }
    // Seçim varken başka öğeye basılırsa: sürüklemeye başlanınca o öğe taşınır ve seçim (çerçeve) kalkar.
    // Kımıldamadan ikinci parmak gelirse boyutlandırma yine seçili öğeye uygulanır.
    hedef = !durum.secili || durum.secili === bulunan ? bulunan : null;
    if (!hedef) basla.aday = bulunan;
    son = hedef ? [e.clientX, e.clientY] : null;
    if (hedef) t.classList.add("suruk");
    // Yazı ya da başlıkta kımıldamadan basılı tutunca renk menüsü açılır (taşıma / seçim olmaz)
    if (bulunan === "yazi" || bulunan[0] === "b" || bulunan === "icerik") {
      const [x, y] = [e.clientX, e.clientY];
      basiliIptal();
      basiliTut = setTimeout(() => {
        basiliTut = null;
        if (parmaklar.size !== 1 || !basla || basla.kaydi) return;
        basla = null; son = null; hedef = null;
        hareketIptal();
        if (durum.secili && durum.secili !== bulunan) seciliBirak();   // başka öğeye dokunuldu: eski çerçeve kalkar
        t.classList.remove("suruk");
        navigator.vibrate?.(30);
        if (bulunan === "icerik") icerikMenusuAc(x, y); else renkMenusuAc(bulunan, x, y);
      }, 500);
    }
  });
  // Bilgisayarda sağ tık da renk menüsünü açar; telefonda basılı tutunca tarayıcının kendi menüsü çıkmasın
  t.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const h = hedefBul(e.clientX, e.clientY);
    if (h && durum.secili && durum.secili !== h) seciliBirak();
    if (e.pointerType === "mouse" || e.button === 2) {
      if (h === "yazi" || h?.[0] === "b") renkMenusuAc(h, e.clientX, e.clientY);
      else if (h === "icerik") icerikMenusuAc(e.clientX, e.clientY);
    }
  });
  t.addEventListener("pointermove", (e) => {
    if (!parmaklar.has(e.pointerId)) return;
    parmaklar.set(e.pointerId, [e.clientX, e.clientY]);
    if (kaydir !== null && parmaklar.size === 1) {
      if (basla && Math.hypot(e.clientX - basla.x, e.clientY - basla.y) > 8) basla.kaydi = true;   // kaydırma, dokunuş sayılmaz
      window.scrollBy(0, kaydir - e.clientY); kaydir = e.clientY; return;
    }
    if (parmaklar.size === 2) {
      if (!tutam) return;
      // İçerik, yazı ve başlıklar iki parmakla aynı anda döndürülür de
      const donen = aciAyari(durum.secili);
      if (donen) donen.ver(aciDuzelt(tutam.aci0 + parmakAcisi() - tutam.aci));
      boyutla(durum.secili, tutam.deger, mesafe() / tutam.mesafe);
      return;
    }
    if (basla && Math.hypot(e.clientX - basla.x, e.clientY - basla.y) > 8) {
      basla.kaydi = true; sonDokunus = null; basiliIptal();
      if (basla.aday && !son && parmaklar.size === 1) {
        hedef = basla.aday; basla.aday = null;    // öğe taşınır; seçim kalkar, çerçeve hiçbir öğede kalmaz
        seciliBirak();
        son = [basla.x, basla.y];                // ilk kımıldama da taşımaya dahil
        t.classList.add("suruk");
      }
    }
    if (!son || parmaklar.size !== 1) return;
    const r = t.getBoundingClientRect();
    const dx = (e.clientX - son[0]) / r.width, dy = (e.clientY - son[1]) / r.height;
    // Yazı, başlıklar ve içerik afişin dışına da taşınabilir; yalnızca geri tutulabilsin diye
    // küçük bir parçası (afiş genişliğinin %6'sı kadar) afişte kalır
    const tasima = (k) => {
      if (!k) return [dx, dy];
      if (k !== sonKutu) { sonKutu = k; toplamKayma = [0, 0]; }
      const W = t.width, H = t.height, mx = Math.min(k.w, W * 0.06), my = Math.min(k.h, W * 0.06);
      const cx = k.x + k.w / 2 + toplamKayma[0] * W, cy = k.y + k.h / 2 + toplamKayma[1] * H;
      const yeniX = Math.max(mx - k.w / 2, Math.min(W - mx + k.w / 2, cx + dx * W));
      const yeniY = Math.max(my - k.h / 2, Math.min(H - my + k.h / 2, cy + dy * H));
      const sonuc = [(yeniX - cx) / W, (yeniY - cy) / H];
      toplamKayma[0] += sonuc[0]; toplamKayma[1] += sonuc[1];
      return sonuc;
    };
    if (hedef === "logo") {
      // Kayma, logonun gidebileceği sınırda tutulur (kenarda "takılı" kalmasın)
      const k = durum.kutular.logo, p = LOGO.bosluk, ph = p * t.width / t.height;
      durum.lx = Math.max(k.w / t.width + p - 1, Math.min(p, durum.lx + dx));
      durum.ly = Math.max(k.h / t.height + ph - 1, Math.min(ph, durum.ly + dy));
    }
    else if (hedef[0] === "b") {
      const b = durum.basliklar[+hedef[1]];
      const [ax, ay] = tasima(durum.kutular[hedef]);
      b.tx += ax; b.ty += ay;
    }
    else if (hedef === "yazi") { const [ax, ay] = tasima(durum.kutular.yazi); durum.tx += ax; durum.ty += ay; }
    else { const [ax, ay] = tasima(durum.kutular.icerik); durum.kx += ax; durum.ky += ay; }
    son = [e.clientX, e.clientY];
    degisti();
  });
  const birak = (e) => {
    parmaklar.delete(e.pointerId);
    basiliIptal();
    if (parmaklar.size === 0) kaydir = null;
    if (parmaklar.size === 0) hareketBitti();   // sürükleme / boyutlandırma tek adım olarak kaydedilir
    // Kımıldamadan tek dokunuş: seçimi aç / kapat / değiştir
    if (e.type === "pointerup" && basla && !basla.kaydi && parmaklar.size === 0 && basla.hedef) {
      // Seçili öğeye dokunmak seçimi bitirir; başka öğeye dokunmak seçimi o öğeye geçirir
      seciliYap(durum.secili === basla.hedef ? null : basla.hedef);
      sonDokunus = { hedef: basla.hedef, zaman: performance.now(), x: basla.x, y: basla.y, onceki: basla.onceki };
    }
    // Afişin boş yerine (öğe olmayan) kımıldamadan tek dokunuş seçimi kaldırır
    else if (e.type === "pointerup" && basla && !basla.kaydi && parmaklar.size === 0 && !basla.hedef) {
      seciliBirak();
    }
    if (parmaklar.size < 2) tutam = null;
    // Boyutlandırma bittikten sonra kalan parmak öğeyi zıplatmasın: tüm parmaklar kalkana kadar taşıma yok
    son = null;
    if (parmaklar.size === 0) { basla = null; hedef = null; t.classList.remove("suruk"); }
  };
  t.addEventListener("pointerup", birak);
  t.addEventListener("pointercancel", birak);

  t.addEventListener("wheel", (e) => {
    const a = boyutAyari(durum.secili);
    if (!a) return;                          // seçim yoksa sayfa normal kayar
    e.preventDefault();
    hareketBasla();
    // Bilgisayarda Shift + tekerlek seçili öğeyi döndürür (iki parmakla döndürmenin karşılığı)
    const donen = aciAyari(durum.secili);
    if (e.shiftKey && donen) {
      donen.ver(aciDuzelt(donen.al() + (e.deltaY || e.deltaX) * 0.002));
      degisti();
    } else boyutla(durum.secili, a.al(), Math.exp(-e.deltaY * 0.0015));
    // Tekerlek durunca tek adım olarak kaydedilir
    clearTimeout(gecmis.zamanlayici);
    gecmis.zamanlayici = setTimeout(hareketBitti, 400);
  }, { passive: false });
})();

// ---------- renk menüsü (yazı ve başlıklarda basılı tutunca) ----------
// Yalnızca hazır renk paleti; şu anki renk işaretli gelir
const RENK_PALETI = [
  ["Kırmızı", "#d32f2f"], ["Koyu kırmızı", "#8b0000"], ["Pembe", "#d81b60"], ["Turuncu", "#ef6c00"],
  ["Altın", "#d4a017"], ["Sarı", "#fdd835"], ["Yeşil", "#2e7d32"], ["Koyu yeşil", "#1b5e20"],
  ["Mavi", "#1565c0"], ["Lacivert", "#0d47a1"], ["Mor", "#6a1b9a"], ["Kahverengi", "#5d4037"],
  ["Siyah", "#000000"], ["Gri", "#616161"], ["Beyaz", "#ffffff"],
];
const renkGirdisi = (h) => h === "yazi" ? $("yaziRenk") : document.querySelector(`[data-baslik-renk="${h[1]}"]`);
const renkAl = (h) => h === "yazi" ? durum.yaziRenk : durum.basliklar[+h[1]].renk;
function renkVer(h, renk) {
  hareketBasla();
  if (h === "yazi") durum.yaziRenk = renk; else durum.basliklar[+h[1]].renk = renk;
  const g = renkGirdisi(h);
  if (g) g.value = renk;
  degisti();
  hareketBitti();                // menüden renk seçimi tek adım olarak geçmişe girer
}
// Menü açıkken rengi değişecek öğe kesik çizgili çerçeve içinde gösterilir; menü kapanınca çerçeve kalkar
function renkMenusuKapat() {
  if ($("renkMenu").hidden) return;
  $("renkMenu").hidden = true;
  seciliBirak();
}
function renkMenusuAc(h, x, y) {
  const m = $("renkMenu");
  m.replaceChildren();
  const simdiki = renkAl(h).toLowerCase();
  const secenek = (ad, renk) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("role", "option");
    b.setAttribute("aria-selected", String(renk.toLowerCase() === simdiki));
    const n = document.createElement("span"); n.className = "renk-nokta"; n.style.background = renk;
    b.append(n, ad);
    b.addEventListener("click", () => { renkVer(h, renk); renkMenusuKapat(); });
    m.append(b);
  };
  for (const [a, r] of RENK_PALETI) secenek(a, r);
  m.setAttribute("aria-label", "Renk seç");
  menuGoster(h, x, y);
  m.querySelector('[aria-selected="true"]')?.focus();
}
// Menüyü açar, öğeyi kesik çizgili çerçeveye alır, basılan yerin yanına ekrandan taşmadan yerleştirir
function menuGoster(h, x, y) {
  const m = $("renkMenu");
  m.hidden = false;
  seciliYap(h);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x + 8, innerWidth - r.width - 8)) + "px";
  m.style.top = Math.max(8, Math.min(y + 8, innerHeight - r.height - 8)) + "px";
}

// İçerikte basılı tutunca (bilgisayarda sağ tık): "Kaldır" menüsü. Kaldırmadan önce onay sorulur.
function icerikMenusuAc(x, y) {
  const m = $("renkMenu");
  m.replaceChildren();
  const b = document.createElement("button");
  b.type = "button"; b.setAttribute("role", "option"); b.className = "menu-kaldir";
  b.textContent = "Kaldır";
  b.addEventListener("click", async () => {
    renkMenusuKapat();
    if (!(await onayla(`"${durum.icerik.ad}" afişten kaldırılsın mı?`, "Kaldır"))) return;
    icerikKaldir();
  });
  m.append(b);
  m.setAttribute("aria-label", "İçerik");
  menuGoster("icerik", x, y);
  b.focus();
}
function icerikKaldir() {
  hareketBasla();                // kaldırma geri al / yinele ile geri getirilebilir
  durum.icerik = null;
  durum.zoom = 1; durum.kx = 0; durum.ky = 0; durum.aci = 0;
  $("zoomAyar").hidden = true;
  $("zoom").value = 100;
  ozetGuncelle();
  degisti();
  hareketBitti();
}
// Menü dışına dokunma, Esc, sayfa kaydırma ve afiş sayfasından çıkış menüyü kapatır
// Menüyü kapatan dokunuş afişe ulaşmaz (öğeyi yeniden seçmesin, taşımasın)
document.addEventListener("pointerdown", (e) => {
  if ($("renkMenu").hidden || $("renkMenu").contains(e.target)) return;
  renkMenusuKapat();
  if (e.target === $("tuval")) e.stopPropagation();
}, true);
window.addEventListener("popstate", renkMenusuKapat);

function dosyaAdi() {
  return [durum.gun, durum.cerceve, durum.icerik, durum.yazi].filter(Boolean).map((x) => x.ad).join("_")
    .replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "-");
}

// Paylaşma (telefonun paylaş menüsü). Tarayıcı dosya paylaşamıyorsa buton gizlenir.
const paylasilabilir = !!navigator.canShare?.({ files: [new File([""], "a.jpg", { type: "image/jpeg" })] });
$("paylasBtn").hidden = !paylasilabilir;
$("paylasBtn").addEventListener("click", async () => {
  seciliBirak();                 // kesik çizgili çerçeve afişe girmesin
  await cizimSirasi;
  // Dosya eşzamanlı hazırlanır: iPhone, paylaş menüsünü ancak dokunuşun hemen ardından açar
  const veri = atob($("tuval").toDataURL("image/jpeg", 0.93).split(",")[1]);
  const bayt = Uint8Array.from(veri, (c) => c.charCodeAt(0));
  const dosya = new File([bayt], dosyaAdi() + ".jpg", { type: "image/jpeg" });
  try {
    await navigator.share({ files: [dosya] });
    durum.kaydedildi = true;
  } catch (e) {
    if (e.name !== "AbortError") alert("Paylaşılamadı. Afişi indirip elle paylaşabilirsin.");
  }
});

// İndirme
$("indirBtn").addEventListener("click", async () => {
  seciliBirak();                 // kesik çizgili çerçeve afişe girmesin
  await cizimSirasi;
  const ad = dosyaAdi();
  $("tuval").toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = ad + ".png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    durum.kaydedildi = true;
  }, "image/png");
});

// ---------- başlangıç ----------
history.replaceState({ adim: 0 }, "");
goster(0);
