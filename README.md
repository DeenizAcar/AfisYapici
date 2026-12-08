# Afiş Yapıcı

Özel günler için sosyal medya afişi hazırlama sitesi.
Kullanıcı sırayla **gün → çerçeve → içerik → yazı** seçer, afiş hazır olarak karşısına çıkar ve PNG olarak indirir.

## Yeni görsel eklemek

Her gün `gunler/` altında bir klasördür. Baştaki numara sadece sıralama içindir, sitede görünmez.

```
gunler/
  01 Yılbaşı/
    cerceveler/   -> çerçeve PNG'leri (ortası şeffaf)
    icerikler/    -> çerçevenin içine girecek görseller (JPG/PNG)
    yazilar/      -> şeffaf PNG yazılar  veya  düz metin için .txt dosyaları
  02 Sevgililer Günü/
    ...
```

- Dosya adı sitede isim olarak gösterilir (`03 Kar Taneleri.png` → "Kar Taneleri"). Sadece numara verirseniz (`3.png`) "Çerçeve 3" yazar.
- Katman sırası: **içerik (en altta) → çerçeve → yazı (en üstte)**. Afişin boyutu çerçevenin boyutudur, içerik bu alanı dolduracak şekilde yerleşir.
- Yazı PNG ise çerçeveyle aynı boyutta, şeffaf arka planlı olmalıdır. `.txt` ise site yazıyı kendisi basar; boyut, konum ve renk ayarlanabilir.

Dosyaları ekledikten sonra:

- **GitHub'a yüklerseniz** site otomatik güncellenir (liste yayınlanırken yeniden üretilir).
- **Bilgisayarda denemek için** `listeyi-guncelle.bat` dosyasına çift tıklayın, sonra siteyi bir yerel sunucuyla açın
  (ör. `python -m http.server` → http://localhost:8000). Dosyayı doğrudan çift tıklayıp açarsanız tarayıcı PNG indirmeye izin vermez.
