# DeskDune

Mac için Dune temalı, etkileşimli canlı arka plan. Fareyle kumu açabilir, solucanı çağırabilirsin. Kum, solucan ve gökyüzü gerçek zamanlı çizilir; hazır görsel, video ya da kütüphane kullanılmaz.

**[⬇ Mac için indir (DeskDune.dmg)](https://github.com/talhardac0/DeskDune/releases/latest/download/DeskDune.dmg)** · [Nasıl kurulur?](#kurulum) · [Koddan kur](#koddan-kurma) · [Yapay zekâna kurdur](#yapay-zekâna-kurdur)

*A Dune-themed interactive live wallpaper for Mac, drawn in real time with raw WebGL2. [English instructions below.](#english)*

<img src="gorseller/solucan.gif" width="100%" alt="Solucan kumdan çıkıyor">

<table>
<tr>
<td width="50%" align="center"><img src="gorseller/binici.jpg" alt="Solucana binen Fremen"><br>Solucana binen Fremen</td>
<td width="50%" align="center"><img src="gorseller/cagirma.jpg" alt="Çağrılan solucan"><br>Çağrılan solucan</td>
</tr>
<tr>
<td width="50%" align="center"><img src="gorseller/tetikleyici.jpg" alt="Kuma saplanan çağırma aleti"><br>Kuma saplanan çağırma aleti</td>
<td width="50%" align="center"><img src="gorseller/kum-izi.jpg" alt="Farenin kumda bıraktığı iz"><br>Farenin kumda bıraktığı iz</td>
</tr>
<tr>
<td width="50%" align="center"><img src="gorseller/fremen.jpg" alt="Tepedeki Fremen, yakından"><br>Tepedeki Fremen, yakından</td>
<td width="50%" align="center"><img src="gorseller/gece-solucan.jpg" alt="Ay ışığında solucan"><br>Ay ışığında solucan</td>
</tr>
</table>

**Dört ışık**

<table>
<tr>
<td width="50%" align="center"><img src="gorseller/safak.jpg" alt="Şafak"><br>Şafak</td>
<td width="50%" align="center"><img src="gorseller/altin-saat.jpg" alt="Altın saat"><br>Altın saat</td>
</tr>
<tr>
<td width="50%" align="center"><img src="gorseller/alacakaranlik.jpg" alt="Alacakaranlık"><br>Alacakaranlık</td>
<td width="50%" align="center"><img src="gorseller/gece.jpg" alt="Gece"><br>Gece</td>
</tr>
</table>

<sub>Görüntüler uygulamanın kendi çizimidir. Fremen'in yakın planı tanıtım için çekildi; masaüstünde uzakta durur.</sub>

## Neler var

- Fareyi boş masaüstünde gezdirince kum açılır, izler zamanla kapanır.
- Sağ alttaki çağırma aletini kuma sürükleyip üstüne tıklayınca alet vurmaya başlar ve solucan gelir.
- Arada bir, sırtında bir biniciyle solucan ekranı baştan başa geçer.
- Dört ışık: şafak, altın saat, alacakaranlık, gece.
- Pencereler masaüstünü kapatınca ve ekran kilitlenince kendini durdurur. Prizde saniyede 60 kareyi hedefler; pilde sakinken 30'a, Düşük Güç Modu'nda ve pil %20'ye inince daha da aza iner.
- Duvar kâğıdını değiştirmez, ağa bağlanmaz. Özel izin istemez.

## Kurulum

macOS 14 veya üstü gerekir. Ücretsizdir, hesap istemez.

1. **[DeskDune.dmg](https://github.com/talhardac0/DeskDune/releases/latest/download/DeskDune.dmg)** dosyasını indir ve çift tıkla.
2. Açılan pencerede **DeskDune** simgesini yanındaki **Applications** (Uygulamalar) klasörüne sürükle.

   <img src="gorseller/kurulum.png" width="420" alt="Kurulum penceresi: DeskDune simgesi ve Applications klasörü">

3. Uygulamalar klasöründen **DeskDune**'u aç. macOS ilk seferde açmayıp bir uyarı gösterir. Uyarıyı kapat, uygulamayı Çöp Sepeti'ne taşıma.
4. **Sistem Ayarları → Gizlilik ve Güvenlik** bölümünü aç, aşağı in ve DeskDune'un yanındaki **Yine de Aç** düğmesine tıkla. Çıkan soruda **Aç**'ı seç; Mac parolanı isteyebilir.

3 ve 4. adımlar yalnız ilk açılışta gerekir. Kurulum bitince pencereyi kapatıp DeskDune diskini çıkarabilirsin.

**Neden uyarı çıkıyor?** Apple'ın onay sistemi ücretli geliştirici üyeliği ister; bu proje ücretsiz olduğu için uygulama Apple onaylı değildir. Kaynak kodun tamamı burada: istersen inceleyip [kendin derleyebilirsin](#koddan-kurma). Uyarıyı aşma adımları Apple'ın [kendi sayfasında](https://support.apple.com/tr-tr/102445) da anlatılır.

### Kullanım

- DeskDune pencere açmaz: çöl masaüstünde belirir, ayarlar **menü çubuğundaki kum tepesi simgesindedir**.
- Işığı değiştirmek, solucanı çağırmak, duraklatmak ve çıkmak için o simgeye tıkla.
- Mac açılınca kendiliğinden başlasın istersen **Sistem Ayarları → Genel → Giriş Öğeleri**'ne ekle.

### Kaldırma

Menüden **DeskDune'dan Çık**'ı seç, sonra uygulamayı Uygulamalar klasöründen Çöp Sepeti'ne at. Duvar kâğıdın olduğu gibi kalır.

## Koddan kurma

Hazır uygulamayı indirmek yerine kodu alıp kendi Mac'inde derleyebilirsin. Bu yolda Apple uyarısı çıkmaz. macOS 14 veya üstü gerekir.

1. Apple'ın ücretsiz komut satırı araçları yoksa kur (Xcode kuruluysa bu adımı geç):

   ```bash
   xcode-select --install
   ```

2. Kodu indir ve derle:

   ```bash
   git clone https://github.com/talhardac0/DeskDune.git
   cd DeskDune
   ./derle.sh
   ```

3. Uygulamalar klasörüne kopyala ve aç:

   ```bash
   cp -R cikti/DeskDune.app /Applications/
   open /Applications/DeskDune.app
   ```

Yalnız tarayıcıda denemek için `./derle.sh html` yeterlidir; `cikti/DeskDune.html` dosyasını WebGL2 destekleyen bir tarayıcıda aç. Kurulum dosyasını `./derle.sh dmg` üretir.

## Yapay zekâna kurdur

Terminalle uğraşmak istemiyorsan işi yapay zekâna bırak. Bilgisayarında komut çalıştırabilen bir araç gerekir: Claude Code, Codex ya da benzeri. Yalnız sohbet eden sürümler kurulumu kendisi yapamaz ama adımlarda sana yol gösterir.

Şunu kopyalayıp yapıştır:

```text
https://github.com/talhardac0/DeskDune adresindeki DeskDune'u bu Mac'e kur.
README'deki "Koddan kurma" adımlarını izle: kodu indir, önce derle.sh dosyasını ve kodu gözden geçir, sonra derle.
Uygulamayı /Applications klasörüne kopyala ve aç. sudo kullanma, güvenlik ayarlarımı değiştirme.
Eksik bir araç varsa kurmadan önce bana sor. Bitince nasıl kullanacağımı ve nasıl kaldıracağımı kısaca anlat.
```

## Dosyalar

| Yol | İçerik |
|---|---|
| `sahne/shaders.js` | Bütün gölgelendiriciler: arazi, kum, solucan, gökyüzü, toz |
| `sahne/figur.js` | Tepedeki Fremen: hacim modeli, pelerinin kumaş fiziği, gölge |
| `sahne/main.js` | Çizim motoru, olaylar, etkileşim |
| `mac/main.swift` | Masaüstü penceresi, menü çubuğu, güç tasarrufu |
| `derle.sh` | Tek dosyalık HTML'i, uygulamayı ve kurulum dosyasını üretir |

## Bilinen sınırlar

- Yalnız ana ekranda çalışır.
- Apple M1'de 2880×1800 çözünürlükte sakin sahnede saniyede 59, solucan kumdan çıkarken en ağır anda 19-30 kare ölçüldü. Intel Mac'te denenmedi.

## English

DeskDune is a Dune-themed interactive live wallpaper that runs behind your desktop icons. Move the mouse over the empty desktop to carve the sand; drag the thumper from the bottom-right corner onto the sand and click it to summon the worm. Everything is generated in real time with WebGL2, with no libraries or image assets. It needs no special permissions, and your wallpaper is never touched.

**Install (macOS 14+)**

1. Download **[DeskDune.dmg](https://github.com/talhardac0/DeskDune/releases/latest/download/DeskDune.dmg)** and open it.
2. Drag **DeskDune** onto the **Applications** folder.
3. Open DeskDune from Applications. macOS blocks it the first time because the app is not notarized by Apple; dismiss the warning without moving the app to the Trash.
4. Go to **System Settings → Privacy & Security**, scroll down, click **Open Anyway**, then **Open**. This is needed only once ([Apple's instructions](https://support.apple.com/en-us/102445)).

There is no window: use the dune icon in the menu bar to change the light, summon the worm, pause or quit. The interface is in Turkish. To uninstall, quit from that menu and move the app to the Trash.

**Build from source** (no Apple warning; needs Xcode or the free Command Line Tools: `xcode-select --install`)

```bash
git clone https://github.com/talhardac0/DeskDune.git
cd DeskDune
./derle.sh
cp -R cikti/DeskDune.app /Applications/
open /Applications/DeskDune.app
```

**Or let your AI install it.** Paste this into an assistant that can run commands on your Mac (Claude Code, Codex or similar):

```text
Install DeskDune from https://github.com/talhardac0/DeskDune on this Mac.
Follow "Build from source" in the README: clone it, review derle.sh and the code first, then build.
Copy the app to /Applications and open it. Do not use sudo or change my security settings.
Ask me before installing any missing tool. When done, briefly tell me how to use and uninstall it.
```

## Lisans ve not

Copyright (C) 2026 talhardac0. [GPL-3.0](LICENSE) ile lisanslıdır: kullanabilir, değiştirebilir ve paylaşabilirsin; dağıttığın sürümün kaynak kodunu da aynı lisansla vermen gerekir.

Bu proje ücretsizdir, kâr amacı gütmez. Frank Herbert'in *Dune* evreninden esinlenen bir hayran çalışmasıdır; hak sahipleriyle bağlantısı yoktur. *Free, non-profit, unofficial fan work, not affiliated with or endorsed by the rights holders.*
