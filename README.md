# SiteMover — Chrome Uzantısı

Eski sitenizdeki başlık ve metinleri **SEO yapısını bozmadan** yeni siteye taşımak için yan panel uzantısı.

## Özellikler

- **Yan panel**: Ziyaret ettiğiniz sayfadaki içerikleri listeler
- **Başlıklar (H1–H6)**, paragraflar, listeler, tablo hücreleri, alıntılar
- **Meta**: `<title>`, description, keywords
- **Görseller**: `alt` metinleri (`<img alt="...">`)
- Tek tek veya **tümünü seç** / seçimi kaldır
- **HTML indirme**: `<h1>Başlık</h1>` formatında, etiketler korunur
- Navigasyon, header, footer gibi bölgeler otomatik atlanır (gürültü azaltma)

## Kurulum

1. Chrome’da `chrome://extensions` adresine gidin
2. Sağ üstten **Geliştirici modu**nu açın
3. **Paketlenmemiş öğe yükle** → bu klasörü (`sitemover`) seçin
4. Herhangi bir web sitesine gidin
5. Araç çubuğundaki **SiteMover** simgesine tıklayın → yan panel açılır

## Kullanım (site taşıma)

1. Eski sitede taşımak istediğiniz sayfayı açın
2. Yan panelde **Yenile** ile içeriği tarayın
3. İstemediğiniz öğelerin işaretini kaldırın (menü, footer vb. zaten çoğu filtrelenir)
4. **Başlık hiyerarşisine** dikkat: H1 sayfa başına genelde bir; sırayı koruyun
5. **İndir (.html)** → CMS veya yeni şablona yapıştırın

### İndirme formatları

| Format | Ne zaman |
|--------|----------|
| **HTML parçası** | WordPress, Webflow, özel CMS — doğrudan içerik alanına |
| **Tam HTML belgesi** | Önizleme veya tek dosya arşiv |

Dosyada kaynak URL ve tarih yorum satırı olarak eklenir.

## SEO ipuçları

- H1 → H2 → H3 sırasını indirdiğiniz sırada koruyun
- Meta title ve description’ı yeni sitede aynı veya geliştirilmiş şekilde kullanın
- Görsel `alt` metinlerini yeni sitedeki görsellere aktarın
- Tek sayfada birden fazla H1 varsa yeni sitede düzenleyin

## Dosya yapısı

```
sitemover/
├── manifest.json      # Uzantı tanımı (Manifest V3)
├── background.js      # Yan panel davranışı
├── content.js         # Sayfa tarama
├── sidepanel.html
├── sidepanel.css
├── sidepanel.js       # Liste, seçim, indirme
└── README.md
```

## Gereksinimler

- Google Chrome 114+ (Side Panel API)
- `http://` veya `https://` sayfaları (`chrome://` sayfalarında çalışmaz)
