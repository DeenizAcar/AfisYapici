# Devir notu

Son güncelleme: 12 Aralık 2026

## Şu an
Yarım iş yok. Her şey `main`de ve sitede yayında.

| Gün | Arka plan | İçerik | Yazı |
| --- | --- | --- | --- |
| Yılbaşı | 30 | 58 | 10 |
| Cuma | 8 | 19 | 40 |

## Yapılanlar
- "İçeriksiz" ve "Kendi yazım" seçenekleri; son sayfada yazı elle düzenlenir.
- Kabartmalı yazı stilleri, font/renk/boyut/konum; uzun yazı kendiliğinden küçülür.
- İçerik, yazı ve logo sürüklenir; içerik ve logo boyutlanır. Yeni Volt logosu her afişte.
- "Çerçeve" adı sitede "Arka plan" oldu (klasör yine `cerceveler`). Yılbaşı'na 20 yeni arka plan (11–30) eklendi; aralarında ve eskilerle tekrar yoktu.
- Son sayfada 3 başlık alanı: her birinin metni, stili, fontu, boyutu, rengi ayrı; sürüklenerek taşınır; boş başlık çizilmez. Başlıklar yeni afişe geçince korunur.
- Boyutlandırma seçimle çalışır: öğeye tek dokunuş onu seçer (kesik çizgili çerçeve), iki parmak / fare tekerleği yalnızca seçili öğeyi boyutlandırır, aynı öğeye yine dokununca seçim biter, seçim varken başka öğeye tek dokunuş seçimi o öğeye geçirir, afişin boş yerine tek dokunuş seçimi kaldırır (boş yerden kaydırma kaldırmaz); sürükleme, basılı tutma ve sağ tık ise eski seçimi kaldırır, yenisini seçmez. Boyutlandırmanın ikinci parmağı seçimi kaldırmaz. Seçim varken başka öğe sürüklenirse o öğe taşınır ve seçim tamamen kalkar; ne eski ne yeni öğede çerçeve olur (kullanıcı isteği). Kımıldamadan ikinci parmak gelirse boyutlandırma seçili öğede kalır. PNG indir, Paylaş, Esc ve sayfadan çıkış seçimi kaldırır; çerçeve afişe girmez. Yan paneldeki kaydırıcılar da eşlenir. Dokunma olaylarıyla tarayıcıda denendi, gerçek telefonda henüz denenmedi.
- Afiş üzerinde çift tıklama / çift dokunma: başlıklar, içerik ve yazı yatayda ortalanır; logo sağ kenara hizalanır. Dikey yer korunur.
- Son sayfada afişin üstünde sağda yazısız geri al / yinele butonları (Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z). Kullanıcı isteğiyle YALNIZCA afiş üzerindeki sürükleme ve boyutlandırma (iki parmak / fare tekerleği) ile yazının ve 3 başlığın renk değişimi (renk menüsü ya da yan paneldeki renk kutusu; renk seçici kapanınca tek adım) geçmişe girer; yan paneldeki diğer ayarlar, metinler, çift dokunmayla hizalama ve seçim girmez. Her adım yalnızca değişen alanların önceki/sonraki değerini tutar, geri alma başka ayarlara dokunmaz. Afiş sayfasına her girişte geçmiş sıfırlanır.
- Afişte öğe olmayan yerden parmakla yukarı/aşağı kaydırma sayfayı kaydırır (afiş touch-action: none olduğu için elle yapılıyor).
- Yazı ve başlıklarda 0,5 sn basılı tutunca (bilgisayarda sağ tık) renk menüsü açılır: yalnızca 15 renklik palet (başlık, "Afişteki renkler" ve "Diğer renk…" kullanıcı isteğiyle kaldırıldı). Menü açıkken o öğe kesik çizgili çerçevede (seçili) gösterilir; menü kapanınca (renk seçimi, dışarı dokunma, Esc) çerçeve kalkar. Menüyü kapatan dokunuş afişe iletilmez. Renk değişimi geri al geçmişine girer.
- Afişin altındaki kullanım ipucu yazısı kullanıcı isteğiyle kaldırıldı.
- İçerikte basılı tutunca (bilgisayarda sağ tık) "Kaldır" menüsü açılır (içerik çerçeveli gösterilir). Kaldır'a basınca "Sil/Vazgeç" kuralı gereği onay sorulur; onaylanınca afiş içeriksiz olur (boyut/konum sıfırlanır, özet "İçeriksiz" olur). Kaldırma geri al / yinele ile geri getirilebilir.
- İçerik, yazı ve 3 başlık seçiliyken iki parmak onları aynı anda döndürür (bilgisayarda Shift + tekerlek). Açılar `durum.aci` (içerik), `durum.yaziAci`, her başlıkta `b.aci` (radyan); 0°/±90°/180°'ye 3° yakınken oturur. Seçim çerçevesi ve dokunma alanı da döner. Döndürme geri al geçmişine girer; yeni yazı seçimi içerik ve yazı açısını, içerik kaldırma içerik açısını sıfırlar; başlık açıları başlıklar gibi korunur. Logo dönmez.
- Hazır / kendi yazı satırları ortadaki kare alana değil, afişin soldan sağa tüm genişliğine (%92) yayılır; dikey yeri yine ortadaki alana göre.
- Yazı, başlıklar ve içerik sürüklenirken afişin dışına taşabilir (her yönde); yeniden tutulabilsin diye afiş genişliğinin %6'sı kadar parçası afişte kalır. Logo yine afiş içinde kalır.
- Son sayfanın yerleşimi yazı seçilirken sabitlenir (`durum.yerlesim`): içerik kaldırılınca, yazı silinince ya da yeniden yazılınca hiçbir öğe yer/boyut değiştirmez. "Kendi yazım" baştan yazıya yer ayırır.
- Küçük arka planlarda indirilen afiş en az 1080 piksel genişliğe büyütülür.
- "PNG olarak indir" ve "Paylaş" (gerçek telefonda denendi, menü açıldı).

## Sırada
Bekleyen istek yok. Kullanıcı yeni özel gün veya görsel gönderebilir.

## Bilinmesi gerekenler
- Cuma yazılarının 1–9'u kullanıcının verdiği metinler, 10–40'ı sonradan yazıldı. Başka sitelerin mesaj listeleri kopyalanmıyor.
