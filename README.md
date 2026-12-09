# Afiş Yapıcı

Özel günler için sosyal medya afişi hazırlama sitesi.
Kullanıcı sırayla **gün → çerçeve → içerik → yazı** seçer, afiş hazır olarak karşısına çıkar ve PNG olarak indirir.

## Yeni görsel eklemek

Her gün `gunler/` altında bir klasördür. Baştaki numara sadece sıralama içindir, sitede görünmez.

```
gunler/
  01 Yılbaşı/
    cerceveler/   -> çerçeve / arka plan görselleri (ortası boş, JPG veya PNG)
    icerikler/    -> çerçevenin içine girecek görseller (JPG/PNG)
    yazilar/      -> şeffaf PNG yazılar  veya  düz metin için .txt dosyaları
  02 Sevgililer Günü/
    ...
```

- Dosya adı sitede isim olarak gösterilir (`03 Kar Taneleri.png` → "Kar Taneleri"). Sadece numara verirseniz (`3.png`) "Çerçeve 3" yazar.
- Katman sırası: **çerçeve (arka plan) → içerik → yazı → logo**. `logo.png` her afişte bulunur (varsayılan sağ alt; sürüklenip büyütülüp küçültülebilir). Seçilen yazı son sayfada elle düzenlenebilir. Afişin boyutu çerçevenin boyutudur. İçerik ve yazı çerçevenin ortasındaki boş alana yerleşir
  (içerik üstte, yazı altta; içerik seçilmezse yazı ortalanır). İçerik ve yazı afişin üzerinde sürüklenerek taşınabilir; yazı için stil (kabartmalı 3D, beyaz kenarlı, düz), font, boyut ve renk seçilebilir.
- Yazı PNG ise çerçeveyle aynı boyutta, şeffaf arka planlı olmalıdır. `.txt` ise site yazıyı kendisi basar; boyut, konum ve renk ayarlanabilir.

Dosyaları ekledikten sonra:

- **GitHub'a yüklerseniz** site otomatik güncellenir (liste yayınlanırken yeniden üretilir).
- **Bilgisayarda denemek için** `listeyi-guncelle.bat` dosyasına çift tıklayın, sonra siteyi bir yerel sunucuyla açın
  (ör. `python -m http.server` → http://localhost:8000). Dosyayı doğrudan çift tıklayıp açarsanız tarayıcı PNG indirmeye izin vermez.
