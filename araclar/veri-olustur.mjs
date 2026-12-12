// gunler/ klasörünü tarar ve sitenin okuduğu veri.js dosyasını üretir.
// Kullanım: node araclar/veri-olustur.mjs   (veya listeyi-guncelle.bat'a çift tıkla)
//
// Klasör yapısı:
//   gunler/<NN Gün Adı>/cerceveler/*.png   -> arka planlar (JPG veya PNG)
//   gunler/<NN Gün Adı>/icerikler/*.jpg    -> arka planın ortasına girecek görseller
//   gunler/<NN Gün Adı>/yazilar/*.png|.txt -> yazı katmanı (şeffaf PNG) ya da düz metin
// Baştaki "NN " sıralama içindir, sitede gösterilmez.

import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, extname, basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const kok = join(dirname(fileURLToPath(import.meta.url)), "..");
const gunlerKlasoru = join(kok, "gunler");
const GORSEL = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);
const sirala = (a, b) => a.localeCompare(b, "tr", { numeric: true });

function dosyalar(klasor, uzantilar) {
  if (!existsSync(klasor)) return [];
  return readdirSync(klasor)
    .filter((d) => uzantilar.has(extname(d).toLowerCase()) && statSync(join(klasor, d)).isFile())
    .sort(sirala);
}

const goster = (ad) => basename(ad, extname(ad)).replace(/^\d+[\s._-]*/, "").replace(/[_-]+/g, " ").trim();
const yol = (...p) => p.map(encodeURIComponent).join("/");

const gunler = [];
for (const klasor of existsSync(gunlerKlasoru) ? readdirSync(gunlerKlasoru).sort(sirala) : []) {
  const tam = join(gunlerKlasoru, klasor);
  if (!statSync(tam).isDirectory()) continue;

  // Dosya adı sadece numaraysa ("3.png") "Arka plan 3" gibi bir ad verilir.
  const adVer = (d, etiket, i) => goster(d) || `${etiket} ${i + 1}`;

  const liste = (alt, etiket) =>
    dosyalar(join(tam, alt), GORSEL).map((d, i) => ({ ad: adVer(d, etiket, i), dosya: yol("gunler", klasor, alt, d) }));

  const yazilar = dosyalar(join(tam, "yazilar"), new Set([...GORSEL, ".txt"])).map((d, i) => {
    if (extname(d).toLowerCase() === ".txt") {
      const metin = readFileSync(join(tam, "yazilar", d), "utf8").replace(/^﻿/, "").trim();
      return { ad: adVer(d, "Yazı", i), metin };
    }
    return { ad: adVer(d, "Yazı", i), dosya: yol("gunler", klasor, "yazilar", d) };
  });

  gunler.push({
    ad: goster(klasor) || klasor,
    cerceveler: liste("cerceveler", "Arka plan"),
    icerikler: liste("icerikler", "İçerik"),
    yazilar,
  });
}

const cikti =
  "// Bu dosya araclar/veri-olustur.mjs tarafından otomatik üretilir, elle düzenlemeyin.\n" +
  "window.AFIS_VERI = " + JSON.stringify({ gunler }, null, 2) + ";\n";
writeFileSync(join(kok, "veri.js"), cikti, "utf8");

for (const g of gunler)
  console.log(`${g.ad}: ${g.cerceveler.length} arka plan, ${g.icerikler.length} içerik, ${g.yazilar.length} yazı`);
console.log("veri.js güncellendi.");
