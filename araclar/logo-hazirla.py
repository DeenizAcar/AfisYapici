# Kullanım: python logo-hazirla.py <kaynak görsel> <çıktı logo.png>
import sys
import numpy as np
from PIL import Image, ImageDraw

kaynak, cikti = sys.argv[1], sys.argv[2]
img = Image.open(kaynak).convert("RGB")
a = np.asarray(img).astype(int)

# Lacivert kutunun sınırları: lacivert piksellerin yoğun olduğu satır/sütunlar
lacivert = (a[..., 2] > 25) & (a[..., 2] < 110) & (a[..., 0] < 40)
sutun = np.where(lacivert.sum(0) > lacivert.sum(0).max() * 0.25)[0]
satir = np.where(lacivert.sum(1) > lacivert.sum(1).max() * 0.25)[0]
x0, x1, y0, y1 = sutun[0], sutun[-1] + 1, satir[0], satir[-1] + 1
print("kutu", x0, y0, x1, y1)
k = 4  # kenardaki siyah/beyaz saçakları at
kes = img.crop((x0 + k, y0 + k, x1 - k, y1 - k))
W, H = kes.size

# Yuvarlak köşeli maske (4 kat büyük çizip küçülterek yumuşak kenar)
r = 80
m = Image.new("L", (W * 4, H * 4), 0)
ImageDraw.Draw(m).rounded_rectangle([0, 0, W * 4 - 1, H * 4 - 1], radius=r * 4, fill=255)
maske = m.resize((W, H), Image.LANCZOS)

# Kenar bandında kalan siyah pikselleri lacivertle doldur
b = np.asarray(kes).copy()
siyah = (b.max(2) < 20)
zemin = np.median(b[(b[..., 2] > 25) & (b[..., 2] < 110) & (b[..., 0] < 40)], axis=0).astype(np.uint8)
# yalnızca resmin kenarına bağlı siyahlar (yazının siyahı beyaz çerçeve içinde, dokunulmaz)
bagli = np.zeros_like(siyah)
bagli[0], bagli[-1], bagli[:, 0], bagli[:, -1] = siyah[0], siyah[-1], siyah[:, 0], siyah[:, -1]
while True:
    d = bagli.copy()
    d[1:] |= bagli[:-1]; d[:-1] |= bagli[1:]; d[:, 1:] |= bagli[:, :-1]; d[:, :-1] |= bagli[:, 1:]
    d &= siyah
    if (d == bagli).all():
        break
    bagli = d
for _ in range(2):  # yumuşak geçiş piksellerini de al
    d = bagli.copy()
    d[1:] |= bagli[:-1]; d[:-1] |= bagli[1:]; d[:, 1:] |= bagli[:, :-1]; d[:, :-1] |= bagli[:, 1:]
    bagli = d
b[bagli] = zemin
print("temizlenen", bagli.sum())
sonuc = Image.fromarray(b)
sonuc.putalpha(maske)
sonuc.save(cikti, optimize=True)
print(W, H, "zemin", zemin)
