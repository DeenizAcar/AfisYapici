# Afiş Yapıcı

Özel günler için sosyal medya afişi hazırlama sitesi.
Kullanıcı sırayla **gün → arka plan → içerik → yazı** seçer, afiş hazır olarak karşısına çıkar ve PNG olarak indirir.

## Yeni görsel eklemek

Her gün `gunler/` altında bir klasördür. Baştaki numara sadece sıralama içindir, sitede görünmez.

```
gunler/
  01 Yılbaşı/
    cerceveler/   -> arka plan görselleri (JPG veya PNG; sitede "Arka plan" diye geçer)
    icerikler/    -> arka planın ortasına girecek görseller (JPG/PNG)
    yazilar/      -> şeffaf PNG yazılar  veya  düz metin için .txt dosyaları
  02 Sevgililer Günü/
    ...
```

- Dosya adı sitede isim olarak gösterilir (`03 Kar Taneleri.png` → "Kar Taneleri"). Sadece numara verirseniz (`3.png`) "Arka plan 3" yazar.
- Katman sırası: **arka plan → içerik → yazı → başlıklar → logo**. `logo.png` her afişte bulunur (varsayılan sağ alt; sürüklenip büyütülüp küçültülebilir). Seçilen yazı son sayfada elle düzenlenebilir. Son sayfada ayrıca 3 başlık alanı vardır; her birinin fontu, stili, rengi ve boyutu ayrı ayarlanır ve sürüklenerek taşınır. Boyutlandırmak için öğeye bir kez dokunulur (etrafında kesik çizgili çerçeve çıkar); iki parmakla (bilgisayarda fare tekerleğiyle) yalnızca o öğe büyütülüp küçültülür (içerik, yazı ve başlıklar iki parmakla, bilgisayarda Shift + tekerlekle döndürülür de), öğeye yine dokununca seçim biter. İndirme ve paylaşmadan önce seçim kendiliğinden kalkar. Yazı ve başlıklarda basılı tutunca (bilgisayarda sağ tık) renk menüsü, içerikte basılı tutunca "Kaldır" menüsü açılır (onay sorulur). Afişte boş bir yerden parmakla kaydırınca sayfa kayar. Afişin üstündeki butonlarla (Ctrl+Z / Ctrl+Y) afiş üzerindeki sürükleme ve boyutlandırma hareketleri ile yazı ve başlık renk değişimleri ve içeriğin kaldırılması geri alınıp yinelenir. Çift tıklama (çift dokunma) başlıkları, içeriği ve yazıyı yatayda ortalar, logoyu sağa hizalar. Afişin boyutu arka planın boyutudur (1080 pikselden darsa 1080'e büyütülür). İçerik ve yazı arka planın ortasındaki alana yerleşir
  (içerik üstte, yazı altta; içerik seçilmezse yazı ortalanır). İçerik ve yazı afişin üzerinde sürüklenerek taşınabilir; yazı için stil (kabartmalı 3D, beyaz kenarlı, düz), font, boyut ve renk seçilebilir.
- Yazı PNG ise arka planla aynı boyutta, şeffaf arka planlı olmalıdır. `.txt` ise site yazıyı kendisi basar; boyut, konum ve renk ayarlanabilir.

Dosyaları ekledikten sonra:

- **GitHub'a yüklerseniz** site otomatik güncellenir (liste yayınlanırken yeniden üretilir).
- **Bilgisayarda denemek için** `listeyi-guncelle.bat` dosyasına çift tıklayın, sonra siteyi bir yerel sunucuyla açın
  (ör. `python -m http.server` → http://localhost:8000). Dosyayı doğrudan çift tıklayıp açarsanız tarayıcı PNG indirmeye izin vermez.
