# Açık Dolap

Mutfağını tarayıcıda 3D tasarla, dolapların CNC dosyalarını al. Ücretsiz, açık kaynak, üyelik yok.

**Hemen dene: [tahacagrimen.github.io/acik-dolap](https://tahacagrimen.github.io/acik-dolap/)**

![Planlayıcı: solda hazır dolaplar, ortada 3D mutfak, sağda seçili dolabın ölçüleri](docs/img/planlayici.jpg)

> **Durum: 0.2, gerçek makinede henüz denenmedi.** Geometri, montaj hareketi ve G-code yazılımla denetleniyor. Dayanım yalnızca hesaplandı. İlk kesimden önce [bilinen sınırları](#bilinen-sınırlar) oku.

## Ne yapar

1. **Başlangıç:** oda ölçüsünü ve cihazlarını seç; tek duvar, L ya da U mutfak kendiliğinden kurulsun.
2. **Düzenleme:** hazır modülü odaya sürükle, duvara ve komşu dolaba yapışsın. Ölçü, raf, çekmece, kapak yönü, ada ve görünen yan panel anında değişir.
3. **Denetim:** çakışmayı, dar geçişi, ocak üstü mesafeyi ve kapı önünü söyler. Kalan boşlukları ve açık yanları tek tuşla tamamlar.
4. **Görünüm:** kapak, gövde ve tezgâh rengi; kulp; ayak yüksekliği; kendi menteşenin ve rayının ölçüsü.
5. **Üretim:** bütün mutfağı ya da seçtiğin dolapları levhalara yerleştirir, tek tuşla ZIP indirir.

![Başlangıç penceresi: oda ölçüsü, yerleşim biçimi ve cihaz seçimi, yanında canlı plan](docs/img/baslangic.jpg)

| Pakette | Biçim |
| --- | --- |
| Yerleştirilmiş levhalar ve tek tek parçalar | DXF, SVG |
| CNC programı (GRBL; Mach3 ve LinuxCNC) | G-code |
| Ölçülü yerleşim planı, duvar görünüşleri, tezgâh çizimi | PDF, SVG |
| Kurulum sırası ve numaralı montaj kılavuzu | PDF |
| Kesim, bant ve satın alma listeleri; yazdığın fiyatlarla toplam | CSV, Excel, PDF |
| Teknik çizimler ve QR kodlu etiketler | PDF |
| Önce kesilecek küçük deneme köşesi | DXF, G-code |
| Mutfağın 3D modeli | GLB |

20 hazır modül: alt, üst, boy ve köşe dolapları; evye ve ankastre fırın dolabı; bulaşık ve çamaşır makinesi, solo ocak, solo buzdolabı ve davlumbaz yerleri; dolgu parçası.

Projeler tarayıcıda saklanır; dosyaya kaydedilebilir ya da bağlantıyla paylaşılabilir. Site ilk açılıştan sonra internetsiz de çalışır ve telefona uygulama gibi kurulabilir.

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

Uygulama 8080 kapısında açılır. İnternetsiz çalışma ve telefona kurma için siteyi HTTPS ile sun. `npm run build` sonrasında `apps/web/dist` klasörünü herhangi bir statik sunucuya da koyabilirsin. Veritabanı, arka uç ya da ücretli servis gerekmez: hesaplar kullanıcının tarayıcısında yapılır, tasarım sunucuya gönderilmez.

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
- **Ray, menteşe ve cihaz ölçüleri** yaygın değerlerdir. Görünüm sekmesine kendi ürününün ölçüsünü gir, şemasıyla karşılaştırmadan kesme.
- **Kesim süresi** yaklaşıktır; hızlanma ve takım değişimi hesaba katılmaz.
- **Levha kalınlığı** gövdede 17–18,6 mm olmalı.
- Çerçeveli ya da profilli kapak, L biçimli köşe dolabı ve çok kullanıcılı hesap henüz yok.

## Lisans

[AGPL-3.0](LICENSE). Kullanabilir, değiştirebilir, satacağın dolabı bununla üretebilirsin. Değiştirdiğin sürümü başkalarına sunarsan kaynağını da paylaşman gerekir. Üretilen dosyalar senindir. Kullanılan kütüphaneler: [docs/ucuncu-taraf.md](docs/ucuncu-taraf.md).

---

### In English

**[Try it online](https://tahacagrimen.github.io/acik-dolap/).** Açık Dolap ("open cabinet") is a free, browser-based kitchen planner that turns a 3D design into CNC-ready files: nested DXF, G-code, cut lists, drawings, numbered assembly guides, QR labels and GLB. A start wizard lays out I, L and U kitchens from the room size, and the site keeps working offline. All cabinets share one screw-only joint, machined from a single face. Everything runs client-side, so it can be hosted as static files. The interface is in Turkish. **No part has been cut on a real machine yet**, so test on scrap first.
