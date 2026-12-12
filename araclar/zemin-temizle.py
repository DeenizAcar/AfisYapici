# Kullanım: python zemin-temizle.py <kaynak klasör> <çıktı klasörü>
# Kenara bağlı beyaz zemini şeffaf yapar, kırpar, WEBP olarak aynı adla kaydeder.
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

F = 2


def dilate(m):
    d = m.copy()
    d[1:] |= m[:-1]; d[:-1] |= m[1:]; d[:, 1:] |= m[:, :-1]; d[:, :-1] |= m[:, 1:]
    return d


def isle(img):
    a = np.asarray(img).astype(np.int16)
    mn, mx = a.min(2), a.max(2)
    beyaz = (mn > 237) & (mx - mn < 16)
    k = 8  # resmin kenarındaki saçaklar
    beyaz[:k] = beyaz[-k:] = True
    beyaz[:, :k] = beyaz[:, -k:] = True
    H, W = beyaz.shape
    h, w = H // F, W // F
    kucuk = beyaz[:h * F, :w * F].reshape(h, F, w, F).all(axis=(1, 3))
    zemin = np.zeros_like(kucuk)
    zemin[0], zemin[-1], zemin[:, 0], zemin[:, -1] = kucuk[0], kucuk[-1], kucuk[:, 0], kucuk[:, -1]
    while True:
        yeni = dilate(zemin) & kucuk
        if (yeni == zemin).all():
            break
        zemin = yeni
    zemin = dilate(zemin)
    buyuk = np.zeros((H, W), bool)
    buyuk[:h * F, :w * F] = np.repeat(np.repeat(zemin, F, 0), F, 1)
    seffaf = buyuk & beyaz
    seffaf[:k] = seffaf[-k:] = True
    seffaf[:, :k] = seffaf[:, -k:] = True
    alfa = Image.fromarray(np.where(seffaf, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0))
    rgba = img.copy()
    rgba.putalpha(alfa)
    kutu = Image.fromarray((np.asarray(alfa) > 20).astype(np.uint8) * 255).getbbox()
    p = 12
    rgba = rgba.crop((max(0, kutu[0] - p), max(0, kutu[1] - p), min(W, kutu[2] + p), min(H, kutu[3] + p)))
    rgba.thumbnail((1600, 1600), Image.LANCZOS)
    return rgba


kaynak, cikti = Path(sys.argv[1]), Path(sys.argv[2])
cikti.mkdir(parents=True, exist_ok=True)
for yol in sorted(kaynak.iterdir()):
    if yol.suffix.lower() in (".webp", ".png", ".jpg", ".jpeg"):
        isle(Image.open(yol).convert("RGB")).save(cikti / (yol.stem + ".webp"), "WEBP", quality=88, method=6)
        print(yol.name)
