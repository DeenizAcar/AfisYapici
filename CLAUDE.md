# Afiş Yapıcı

Bu proje iki ayrı Claude hesabıyla sırayla yürütülüyor. Hesaplar birbirinin sohbetini göremez; ortak hafıza bu dosya ve [DEVIR.md](DEVIR.md).

## Devir kuralı
- **Oturum başında** (özellikle "devir", "devam et" dendiğinde): `git pull`, sonra `DEVIR.md` ve `git log --oneline -15` oku. Kısaca nerede kalındığını söyle ve sürdür; bilinenleri yeniden sorma.
- **Her işin sonunda**, aynı commit içinde `DEVIR.md`yi güncelle. Uzun işte her ara adımda da güncelle, commit et ve push yap: oturum limiti her an bitebilir.
- Yarım iş bırakıyorsan ne yapıldığını, ne kaldığını ve hangi dosyada olduğunu yaz. Repoda olmayan dosya (geçici klasör, sohbete atılan görsel) diğer hesapta yoktur.
- Depo ve site **herkese açık**: bu dosyalara kişisel bilgi, e-posta, parola, anahtar veya bilgisayar yolu yazma.

## Çalışma tercihleri
- Kullanıcıyla Türkçe konuş.
- Değişiklik bitip doğrulanınca sormadan commit et ve push yap.
- İsteği tek yer için değil ilke olarak ele al: aynı kural hangi gün/ekran/durumda geçerliyse hepsine uygula ve neyi genişlettiğini söyle.
- Her silmede neyin silineceğini yazan "Sil" / "Vazgeç" onayı; çıkışta "Programdan çıkmak istiyor musunuz?"; kaydedilmemiş değişiklikte "Kaydetmeden çıkılsın mı?"; toplu veya geri alınamaz işlemde önce özet ve onay.

## Proje
Bir şirketin (Volt Akü) sosyal medya afişleri: gün → arka plan → içerik → yazı → hazır afiş (+ son sayfada 3 başlık). Saf HTML/CSS/JS, canvas. Katman sırası: arka plan, içerik, yazı, başlıklar, logo. Sitede "Arka plan" denir; klasör adı yine `cerceveler`.

- Site: https://deenizacar.github.io/AfisYapici/ — `main`e her push'ta GitHub Actions yayınlar. Başka dalda kalan iş siteye çıkmaz.
- Görseller `gunler/NN Ad/{cerceveler,icerikler,yazilar}`; ekledikten sonra `node araclar/veri-olustur.mjs` (`veri.js` elle düzenlenmez). Dosya adındaki baştaki sayı sırayı belirler.
- Yeni içerik görselinin beyaz zemini: `python araclar/zemin-temizle.py <kaynak klasör> <çıktı klasörü>`.
- Yeni logo (siyah zeminli, lacivert kutu): `python araclar/logo-hazirla.py <kaynak> logo.png`. Python araçları Pillow ve numpy ister.
- Yerel deneme: `python -m http.server 5517` (repo kökünde).
- Yayını doğrulama: `gh run watch`. Ara sıra "No artifacts named github-pages" hatası olursa işi yeniden çalıştır.
