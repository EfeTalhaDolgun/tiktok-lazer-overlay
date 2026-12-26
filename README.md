# TikTok Lazer İsim + Konfeti Overlay

[![tests](https://github.com/EfeTalhaDolgun/tiktok-lazer-overlay/actions/workflows/tests.yml/badge.svg)](https://github.com/EfeTalhaDolgun/tiktok-lazer-overlay/actions/workflows/tests.yml)

TikTok LIVE yayınında hediye gönderenin adını gece manzaralı bir köprünün üzerine lazerle yazan ve konfeti patlatan OBS / TikTok LIVE Studio overlay'i. Yayın sırasında müzik ve ücretsiz yazı modu ayrı bir panelden yönetilir.

> **English:** A Node.js overlay for TikTok LIVE. Gifts arrive over WebSocket and the sender's name is drawn as a laser animation with confetti on an HTML canvas. Includes a control panel with a music queue and a timed free mode.

![Overlay ekran görüntüsü](docs/overlay.png)

**Teknolojiler:** Node.js, Express, WebSocket (`ws`), HTML Canvas, [`tiktok-live-connector`](https://github.com/zerodytrash/TikTok-Live-Connector) (resmî olmayan TikTok LIVE kütüphanesi).

## Kurulum
1. Node.js 20+ kur.
2. Bu klasörde: `npm install`
3. `config.local.example.json` dosyasını `config.local.json` adıyla kopyala, `tiktokUsername` alanına TikTok kullanıcı adını yaz (@ olmadan).
4. `npm start`

`config.local.json` git'e eklenmez; kullanıcı adı ve API anahtarı yalnızca bilgisayarında kalır.
Dosya yerine `TIKTOK_USERNAME` ve `SIGN_API_KEY` ortam değişkenlerini de kullanabilirsin.
Kullanıcı adı boşsa overlay yalnızca test modunda çalışır.

### Arka plan
Varsayılan arka plan kodla çizilmiş gece köprüsü sahnesidir. Kendi videonu veya fotoğrafını kullanmak için
dosyayı `public/bg.mp4` olarak koy ya da `config.json` -> `background` alanına dosya adını yaz.
Lazer yazının konumu `bgLaser` ile ayarlanır.

## Yayına ekleme
TikTok LIVE Studio veya OBS -> **Browser / Link kaynağı** ekle:
- URL: `http://localhost:3000/`
- Boyut: 1920 x 1080 (yatay). Dikey yayın için config.json'da `aspect: "9:16"` yap ve 1080 x 1920 kullan.

## Kontrol paneli (yayın sırasında)
`http://localhost:3000/panel.html`
- **Müzik:** YouTube ya da doğrudan mp3 linki yapıştır -> Ekle. Çal/duraklat, önceki/sonraki,
  ses, sıralama (↑↓), silme (✕), listeyi temizleme. Liste geçicidir; sunucu kapanınca silinir.
  Müzik overlay sayfasından çalar, OBS'de Browser kaynağının sesi yayına gider
  (kaynak ayarlarında "Control audio via OBS" açık olsun).
  Bazı YouTube videoları gömülü oynatmaya kapalıdır, o zaman sıradakine geçilir.
  Overlay'i önizleme için tarayıcıda da açacaksan `http://localhost:3000/?sessiz` kullan, yoksa müzik iki kez çalar.
- **Ücretsiz yazı modu:** dakikayı yaz -> Başlat. Ekranda "Yazı Yazdırmak / 59:59 Boyunca / Ücretsizdir"
  çıkar ve geri sayar. Süre boyunca her hediye (en küçüğü bile) isim yazdırır. Bitince yazı kaybolur.
- **Bağış testi:** isim + coin girip "Gönder".

Yazıyı config.json -> `freeText` ile değiştirebilirsin (`{kalan}` = geri sayım).

## Hızlı test
Paneldeki **Bağış testi** bölümünü kullan ya da şu adresi aç: `http://localhost:3000/test?name=Ahmet&coins=150`

## Ayarlar (config.json)
### Kademeler (`tiers`)
Bağışın coin miktarına uyan en yüksek kademe uygulanır:

| minCoins | Ne olur | Bir geçiş | Geçiş sayısı | Konfeti |
|---|---|---|---|---|
| 1    | sadece konfeti | - | - | 60 |
| 20   | sadece konfeti | - | - | 150 |
| 100  | ad + konfeti | 7 sn  | 1 | 220 |
| 500  | ad + konfeti | 8 sn  | 2 | 320 |
| 1000 | ad + konfeti | 9 sn  | 3 | 420 |
| 5000 | ad + konfeti | 10 sn | 5 | 600 |

- `showName`: true -> lazerle isim yazılır
- `durationMs`: ismin bir geçişte ekranda kalma süresi (büyüdükçe yazı yavaşlar)
- `repeat`: ismin kaç kez geçeceği (toplam süre = durationMs x repeat)
- `confetti`: konfeti parçası sayısı
İstediğin kadar kademe ekleyip çıkarabilirsin.

### Diğer
- `laser.pathStart` / `pathEnd`: yazının kaydığı çizgi (0-1 arası ekran oranı) -> köprünün hizasına göre ayarla
- `laser.source`: lazer ışınlarının çıktığı nokta
- `laser.fontSize`, `color`, `useNickname` (false = @kullanıcıadı)
- `aspect`: ekran oranı, "16:9" (yatay) ya da "9:16" (dikey)
- `bgLaser`: kamera takibi yokken lazer yazının sabit konumu
- `signApiKey`: Euler Stream anahtarı (opsiyonel, bağlantı limiti için). `config.json`'a değil `config.local.json`'a yaz; tarayıcıya gönderilmez.

Ayar değiştirince sunucuyu yeniden başlat ve overlay sayfasını yenile.

## Güvenlik notu
Panelde giriş ekranı yoktur, yalnızca kendi bilgisayarında veya güvendiğin ağda kullan. Portu internete açma.

## Testler
```bash
npm test
```

## Lisans
[MIT](LICENSE). TikTok ile resmî bir bağlantısı yoktur.
