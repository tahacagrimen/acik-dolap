# Açık Dolap

Mutfağını tarayıcıda 3D tasarla, dolapların CNC dosyalarını al. Ücretsiz, açık kaynak, üyelik yok.

![Planlayıcı: solda hazır dolaplar, ortada 3D mutfak, sağda seçili dolabın ölçüleri](docs/img/planlayici.jpg)

> **Durum: 0.1, gerçek makinede henüz denenmedi.** Geometri, montaj hareketi ve G-code yazılımla denetleniyor. Dayanım yalnızca hesaplandı. İlk kesimden önce [bilinen sınırları](#bilinen-sınırlar) oku.

## Ne yapar

1. **Oda:** ölçüleri gir; kapı, pencere, kolon ve tesisat noktalarını yerleştir.
2. **Dolaplar:** hazır modülü odaya sürükle. Duvara ve komşu dolaba kendiliğinden yapışır.
3. **Düzenleme:** genişlik, derinlik, yükseklik, raf, çekmece, kapak ve menteşe yönü anında değişir.
4. **Görünüm:** kapak, gövde ve tezgâh rengi; çubuk kulp, düğme kulp ya da kulpsuz kapak.
5. **Üretim:** parçalar levhalara yerleşir, tek tuşla ZIP iner.

| Pakette | Biçim |
| --- | --- |
| Yerleştirilmiş levhalar ve tek tek parçalar | DXF, SVG |
| CNC programı (GRBL; Mach3 ve LinuxCNC) | G-code |
| Kesim, bant ve malzeme listeleri | CSV, Excel, PDF |
| Teknik çizimler ve numaralı montaj kılavuzu | PDF |
| Parça etiketleri | QR kodlu PDF |
| Mutfağın 3D modeli | GLB |

Hazır modüller: tek kapaklı, çift kapaklı, çekmeceli, evye, ankastre fırın ve kör köşe alt dolapları; üst dolap; buzdolabı boy dolabı; kiler.

## Birleşim: Düz Kanal

Bütün gövdeler ve çekmeceler aynı yöntemle birleşir. Panel, yan paneldeki 3 mm yuvaya girer; 4×30 vida panelin iç yüzündeki düz kanala yatar ve sıkılır.

- Tek vida tipi, tek alet: tornavida. Minifix, kavela ve tutkal yok.
- Birleşimin delik ve kanalları dolabın içinde kalır. Kapağın önünde yalnız kulp deliği olur, kulpsuz seçenekte o da yoktur.
- Her parça tek yüzden, 3 eksende, düz çizgilerle işlenir. Levha çevrilmez.

![Bir dolabın vidaları gösterilmiş, ayrılmış hali](docs/img/inceleme.jpg)

Ayrıntı: [docs/birlesim.md](docs/birlesim.md)

## Çalıştır

Node.js 22 ya da üstü gerekir.

```bash
npm install
```

```bash
npm run dev
```

Kendi sunucunda Docker ile:

```bash
docker compose -f deploy/compose.yml up -d --build
```

Uygulama 8080 kapısında açılır. `npm run build` sonrasında `apps/web/dist` klasörünü herhangi bir statik sunucuya da koyabilirsin. Veritabanı, arka uç ya da ücretli servis gerekmez: hesaplar kullanıcının tarayıcısında yapılır, tasarım sunucuya gönderilmez.

| Komut | İş |
| --- | --- |
| `npm run check` | Tip denetimi, testler ve derleme |
| `npm run ornek` | Örnek mutfağın bütün üretim dosyalarını `ornek-cikti/` klasörüne yazar |

## Proje yapısı

```
apps/web             React arayüzü ve 3D sahne
packages/engine      Parametrik dolap: ölçü → parçalar, delikler, vidalar
packages/geometry    Katı model denetimi: çakışma, tornavida erişimi, montaj hareketi
packages/nesting     Levhaya yerleştirme
packages/planner     Oda, yapışma kuralları, proje dosyası
packages/exporters   DXF, SVG, G-code, PDF, Excel, GLB, QR
research/duz-kanal   Birleşimin geometri ve dayanım hesabı (Python)
```

Mimari: [docs/mimari.md](docs/mimari.md) · Kararlar: [docs/kararlar](docs/kararlar) · Yol haritası: [docs/yol-haritasi.md](docs/yol-haritasi.md) · Katkı: [CONTRIBUTING.md](CONTRIBUTING.md)

## Bilinen sınırlar

- **Gerçek kesim yapılmadı.** G-code yalnızca benzetimde denendi. Önce havada, sonra atık levhada çalıştır.
- **Yük testi yapılmadı.** Üst dolap için hesaplanan ilk hedef 60 kg. Asmadan önce kendi malzemenle dene.
- **Boy dolapları ve 900 mm'den geniş gövdeler** için yük hesabı yok. Boy dolabını duvara mutlaka sabitle.
- **Ray, menteşe ve cihaz ölçüleri** yaygın değerlerdir. Kendi ürününün şemasıyla karşılaştırmadan kesme.
- **Levha kalınlığı** gövdede 17–18,6 mm olmalı.
- Ada, dolgu parçası, çerçeveli ya da profilli kapak ve çok kullanıcılı hesap henüz yok.

## Lisans

[AGPL-3.0](LICENSE). Kullanabilir, değiştirebilir, satacağın dolabı bununla üretebilirsin. Değiştirdiğin sürümü başkalarına sunarsan kaynağını da paylaşman gerekir. Üretilen dosyalar senindir. Kullanılan kütüphaneler: [docs/ucuncu-taraf.md](docs/ucuncu-taraf.md).

---

### In English

Açık Dolap ("open cabinet") is a free, browser-based kitchen planner that turns a 3D design into CNC-ready files: nested DXF, G-code, cut lists, drawings, numbered assembly guides, QR labels and GLB. All cabinets share one screw-only joint, machined from a single face. Everything runs client-side, so it can be hosted as static files. The interface is in Turkish. **No part has been cut on a real machine yet**, so test on scrap first.
