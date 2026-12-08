"use strict";

const VERI = window.AFIS_VERI || { gunler: [] };
const ADIMLAR = ["Gün seç", "Çerçeve seç", "İçerik seç", "Yazı seç", "Afişin hazır"];
const $ = (id) => document.getElementById(id);

const durum = {
  adim: 0,
  gun: null, cerceve: null, icerik: null, yazi: null,
  zoom: 1, kx: 0, ky: 0,                 // içerik yakınlaştırma / kaydırma (0..1 arası merkez kayması)
  yaziBoyut: 6, yaziKonum: "alt", yaziRenk: "#ffffff",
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

function kapla(ctx, img, W, H, zoom, kx, ky) {
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  const fazlaX = (w - W) / 2, fazlaY = (h - H) / 2;
  ctx.drawImage(img, -fazlaX + kx * fazlaX, -fazlaY + ky * fazlaY, w, h);
}

function sigdir(ctx, img, W, H) {
  const s = Math.min(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

function metinYaz(ctx, metin, W, H, ayar) {
  const boyut = Math.round(W * ayar.yaziBoyut / 100);
  ctx.font = `700 ${boyut}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const maxW = W * 0.84;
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
  const ara = boyut * 1.25;
  const toplam = ara * satirlar.length;
  let y0 = ayar.yaziKonum === "ust" ? H * 0.14 : ayar.yaziKonum === "orta" ? (H - toplam) / 2 + ara / 2 : H * 0.86 - toplam + ara / 2;
  if (ayar.yaziKonum === "ust") y0 += ara / 2;
  ctx.fillStyle = ayar.yaziRenk;
  ctx.shadowColor = "rgba(0,0,0,.55)";
  ctx.shadowBlur = boyut * 0.35;
  ctx.shadowOffsetY = boyut * 0.06;
  satirlar.forEach((s, i) => ctx.fillText(s, W / 2, y0 + i * ara));
  ctx.shadowColor = "transparent";
}

async function ciz(canvas, { cerceve, icerik, yazi }, ayar, hedefGenislik) {
  const [cImg, iImg, yImg] = await Promise.all([
    cerceve ? yukle(cerceve.dosya) : null,
    icerik ? yukle(icerik.dosya) : null,
    yazi && yazi.dosya ? yukle(yazi.dosya) : null,
  ]);
  const [W0, H0] = boyutAl(cImg);
  const olcek = hedefGenislik ? hedefGenislik / W0 : 1;
  const W = Math.round(W0 * olcek), H = Math.round(H0 * olcek);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  if (iImg) kapla(ctx, iImg, W, H, ayar.zoom, ayar.kx, ayar.ky);
  if (cImg) ctx.drawImage(cImg, 0, 0, W, H);
  if (yImg) sigdir(ctx, yImg, W, H);
  else if (yazi && yazi.metin) metinYaz(ctx, yazi.metin, W, H, ayar);
}

const VARSAYILAN_AYAR = { zoom: 1, kx: 0, ky: 0, yaziBoyut: 6, yaziKonum: "alt", yaziRenk: "#ffffff" };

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
  const ozet = [durum.gun, durum.cerceve, durum.icerik].slice(0, adim).filter(Boolean).map((x) => x.ad);
  $("secimOzet").textContent = ozet.join(" › ");

  if (adim === 0) {
    if (!VERI.gunler.length) izgara.append(bosMesaj("Henüz gün eklenmemiş. <code>gunler/</code> klasörüne bir gün klasörü ekleyip listeyi güncelleyin."));
    for (const g of VERI.gunler) {
      const ust = document.createElement("div");
      ust.className = "gun-ikon";
      ust.textContent = g.ad;
      izgara.append(kart({
        ust, ad: g.ad,
        alt: `${g.cerceveler.length} çerçeve · ${g.icerikler.length} içerik · ${g.yazilar.length} yazı`,
        sec: () => { durum.gun = g; ilerle(1); },
      }));
    }
  } else if (adim === 1) {
    const l = durum.gun.cerceveler;
    if (!l.length) izgara.append(bosMesaj(`Bu gün için çerçeve yok. PNG dosyalarını ${klasorYolu("cerceveler")} klasörüne koyun.`));
    for (const c of l) izgara.append(kart({ ust: resimEl(c.dosya), ad: c.ad, sec: () => { durum.cerceve = c; ilerle(2); } }));
  } else if (adim === 2) {
    const l = durum.gun.icerikler;
    if (!l.length) izgara.append(bosMesaj(`Bu gün için içerik yok. Görselleri ${klasorYolu("icerikler")} klasörüne koyun.`));
    for (const i of l) {
      const img = resimEl();
      izgara.append(kart({ ust: img, ad: i.ad, sec: () => { durum.icerik = i; ilerle(3); } }));
      kucukResim({ cerceve: durum.cerceve, icerik: i }).then((u) => (img.src = u)).catch(() => (img.src = i.dosya));
    }
  } else if (adim === 3) {
    const l = durum.gun.yazilar;
    if (!l.length) izgara.append(bosMesaj(`Bu gün için yazı yok. PNG ya da .txt dosyalarını ${klasorYolu("yazilar")} klasörüne koyun.`));
    for (const y of l) {
      const img = resimEl();
      izgara.append(kart({ ust: img, ad: y.ad, alt: y.metin ? y.metin.slice(0, 60) : "", sec: () => yaziSec(y) }));
      kucukResim({ cerceve: durum.cerceve, icerik: durum.icerik, yazi: y }).then((u) => (img.src = u));
    }
  } else {
    $("metinAyar").hidden = !durum.yazi?.metin;
    $("zoom").value = Math.round(durum.zoom * 100);
    $("yaziBoyut").value = durum.yaziBoyut;
    $("yaziKonum").value = durum.yaziKonum;
    $("yaziRenk").value = durum.yaziRenk;
    afisiCiz();
  }
  window.scrollTo(0, 0);
}

function yaziSec(y) {
  durum.yazi = y;
  durum.zoom = 1; durum.kx = 0; durum.ky = 0;
  durum.kaydedildi = false;
  ilerle(4);
}

let cizimSirasi = Promise.resolve();
function afisiCiz() {
  cizimSirasi = cizimSirasi.then(() => ciz($("tuval"), durum, durum)).catch((e) => alert(e.message));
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
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("onay").open) geriGit(); });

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
$("zoom").addEventListener("input", (e) => { durum.zoom = e.target.value / 100; degisti(); });
$("yaziBoyut").addEventListener("input", (e) => { durum.yaziBoyut = +e.target.value; degisti(); });
$("yaziKonum").addEventListener("change", (e) => { durum.yaziKonum = e.target.value; degisti(); });
$("yaziRenk").addEventListener("input", (e) => { durum.yaziRenk = e.target.value; degisti(); });

// İçeriği sürükleyerek kaydırma
(() => {
  const t = $("tuval");
  let son = null;
  t.addEventListener("pointerdown", (e) => { son = [e.clientX, e.clientY]; t.setPointerCapture(e.pointerId); t.classList.add("suruk"); });
  t.addEventListener("pointermove", async (e) => {
    if (!son || !durum.icerik) return;
    const r = t.getBoundingClientRect();
    const img = await yukle(durum.icerik.dosya);
    const W = t.width, H = t.height;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * durum.zoom;
    const fazlaX = (img.naturalWidth * s - W) / 2, fazlaY = (img.naturalHeight * s - H) / 2;
    const dx = (e.clientX - son[0]) * (W / r.width), dy = (e.clientY - son[1]) * (H / r.height);
    son = [e.clientX, e.clientY];
    if (fazlaX > 0.5) durum.kx = Math.max(-1, Math.min(1, durum.kx + dx / fazlaX));
    if (fazlaY > 0.5) durum.ky = Math.max(-1, Math.min(1, durum.ky + dy / fazlaY));
    degisti();
  });
  const bitir = () => { son = null; t.classList.remove("suruk"); };
  t.addEventListener("pointerup", bitir);
  t.addEventListener("pointercancel", bitir);
})();

// İndirme
$("indirBtn").addEventListener("click", async () => {
  await cizimSirasi;
  const ad = [durum.gun, durum.cerceve, durum.icerik, durum.yazi].map((x) => x.ad).join("_")
    .replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "-");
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
