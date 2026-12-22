# DeskDune

Mac masaüstünün arkasında yaşayan, fareyle dokunabildiğin bir çöl. Kum, solucan ve gökyüzü gerçek zamanlı çizilir; hazır görsel, video ya da kütüphane kullanılmaz.

*An interactive desert that lives behind your Mac desktop icons, drawn in real time with raw WebGL2. [English summary below.](#english)*

![Kum tepeleri ve kumda bir solucan](gorseller/cagirma.jpg)

| Altın saat | Alacakaranlık | Gece |
|---|---|---|
| ![Altın saat](gorseller/altin-saat.jpg) | ![Alacakaranlık](gorseller/alacakaranlik.jpg) | ![Gece](gorseller/gece.jpg) |

## Neler var

- Fareyi boş masaüstünde gezdirince kum açılır, izler zamanla kapanır.
- Sağ alttaki çağırma aletini kuma sürükleyip üstüne tıklayınca alet vurmaya başlar ve solucan gelir.
- Arada bir, sırtında bir biniciyle solucan ekranı baştan başa geçer.
- Dört ışık: şafak, altın saat, alacakaranlık, gece.
- Pencereler masaüstünü kapatınca ve ekran kilitlenince kendini durdurur. Prizde saniyede 60 kareyi hedefler; pilde sakinken 30'a, Düşük Güç Modu'nda ve pil %20'ye inince daha da aza iner.
- Duvar kâğıdını değiştirmez, ağa bağlanmaz. Özel izin istemez.

## Derleme

macOS 14 veya üstü ve Xcode (ya da Komut Satırı Araçları) gerekir.

```bash
./derle.sh
open "cikti/DeskDune.app"
```

Uygulama pencere açmaz; menü çubuğundaki kum tepesi simgesinden yönetilir. Yalnız tarayıcı sürümü için `./derle.sh html` yeterlidir; `cikti/DeskDune.html` dosyasını WebGL2 destekleyen bir tarayıcıda aç.

Uygulama geliştirici kimliğiyle imzalı ve Apple onaylı değildir. İndirilen hazır bir kopyayı macOS ilk açılışta engelleyebilir; kendi derlediğin kopyada bu sorun olmaz.

## Dosyalar

| Yol | İçerik |
|---|---|
| `sahne/shaders.js` | Bütün gölgelendiriciler: arazi, kum, solucan, gökyüzü, toz |
| `sahne/figur.js` | Tepedeki Fremen: hacim modeli, pelerinin kumaş fiziği, gölge |
| `sahne/main.js` | Çizim motoru, olaylar, etkileşim |
| `mac/main.swift` | Masaüstü penceresi, menü çubuğu, güç tasarrufu |
| `derle.sh` | Tek dosyalık HTML'i ve uygulamayı üretir |

## Bilinen sınırlar

- Yalnız ana ekranda çalışır.
- Apple M1'de 2880×1800 çözünürlükte sakin sahnede saniyede 59, solucan kumdan çıkarken en ağır anda 19-30 kare ölçüldü. Intel Mac'te denenmedi.

## English

DeskDune renders an interactive desert behind your desktop icons. Move the mouse over the empty desktop to carve the sand; drag the thumper from the bottom-right corner onto the sand and click it to summon the worm. Everything is generated in real time with WebGL2, with no libraries or image assets. It needs no special permissions, and your wallpaper is never touched. Build with `./derle.sh` (macOS 14+, Xcode or Command Line Tools), then open `cikti/DeskDune.app`. The interface is in Turkish.

## Lisans ve not

Copyright (C) 2026 talhardac0. [GPL-3.0](LICENSE) ile lisanslıdır: kullanabilir, değiştirebilir ve paylaşabilirsin; dağıttığın sürümün kaynak kodunu da aynı lisansla vermen gerekir.

Bu proje ücretsizdir, kâr amacı gütmez. Frank Herbert'in *Dune* evreninden esinlenen bir hayran çalışmasıdır; hak sahipleriyle bağlantısı yoktur. *Free, non-profit, unofficial fan work, not affiliated with or endorsed by the rights holders.*
