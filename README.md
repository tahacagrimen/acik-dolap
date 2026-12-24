# Açık Dolap

Mutfağını tarayıcıda 3D tasarla, dolapların CNC dosyalarını al. Ücretsiz, açık kaynak, üyelik yok.

**Hemen dene: [tahacagrimen.github.io/acik-dolap](https://tahacagrimen.github.io/acik-dolap/)**

![Planlayıcı: bütün ekranda 3D mutfak, solda sürüklenen hazır dolaplar, seçili dolabın üstünde araçları ve ölçüleri](docs/img/planlayici.jpg)

> **Durum: 0.5, gerçek makinede henüz denenmedi.** Geometri, montaj hareketi ve G-code yazılımla denetleniyor. Dayanım yalnızca hesaplandı. İlk kesimden önce [bilinen sınırları](#bilinen-sınırlar) oku.

## Ne yapar

1. **Oda:** hazır bir biçim seç ya da köşelere tıklayarak odanı kendin çiz. Duvarı ve köşeyi tutup çek, ölçünün üstüne tıklayıp tam değeri yaz. Eğik duvar, girinti ve kolon olur.
2. **Sürükle bırak:** dolap, cihaz, kapı, pencere ve tesisat noktaları planda da 3D'de de tutulup taşınır; telefonda parmakla. Duvara ve komşuya yapışır, dolu sıra yer açar, duvardan çekilen dolap ada olur.
3. **Birlikte düzenleme:** birkaç dolabı seç, hepsini birlikte taşı, döndür, kopyala ya da sil; genişliklerini eşitle, yükseklik, derinlik ve rengini bir kerede ver. Bilgisayarda Shift ile tıkla ya da planda çerçeve çiz, telefonda dolabın araç çubuğundaki çoklu seçim düğmesine dokun.
4. **Otomatik yerleşim:** cihazlarını seç; tek duvar, L ya da U mutfak çizdiğin odaya kendiliğinden kurulsun.
5. **LED çıtası:** üst dolapların altına, ışığı gözden saklayan çıta tek tuşla gelir. Kesim listesine, montaj kılavuzuna ve satın almaya da girer; akşam ışığında nasıl görüneceği 3D'de belli olur.
6. **Denetim:** çakışmayı, dar geçişi, ocak üstü mesafeyi ve kapı önünü söyler. Kalan boşlukları ve açık yanları tek tuşla tamamlar.
7. **Stil:** kapak, gövde, tezgâh, zemin ve duvar rengi; üst dolaplara ya da tek bir dolaba ayrı kapak rengi; kulp; ayak yüksekliği; kendi menteşenin ve rayının ölçüsü.
8. **Üretim:** bütün mutfağı ya da seçtiğin dolapları levhalara yerleştirir, tek tuşla ZIP indirir. Önceki işten kalan parçaları yazarsan önce onları kullanır; bu işten ne artacağını da söyler.
9. **3D kurulum:** her dolabın kurulumu adım adım, hareketli olarak izlenir. Parçanın etiketindeki QR'ı telefonla okut, o dolabın kurulumu açılsın ve elindeki parça işaretlensin.

![Birlikte seçilen üç ada dolabı: toplam genişlik, duvara uzaklıklar ve ortak ayarlar](docs/img/birlikte.jpg)

![Adım adım 3D kurulum: takılan parça mavi, numarası üstünde, sıradaki adımlar yanda](docs/img/kurulum.jpg)

![Serbest çizilmiş eğik duvarlı oda: duvar ve köşe tutamakları, sürüklenen kapı ve pencere, tıklanınca değişen ölçüler](docs/img/oda.jpg)

![Akşam ışığında aynı mutfak: üst dolapların altındaki LED tezgâhı aydınlatıyor](docs/img/aksam.jpg)

![Başlangıç penceresi: oda biçimi, yerleşim ve cihaz seçimi, yanında canlı plan](docs/img/baslangic.jpg)

| Pakette | Biçim |
| --- | --- |
| Yerleştirilmiş levhalar ve tek tek parçalar | DXF, SVG |
| CNC programı (GRBL; Mach3 ve LinuxCNC) | G-code |
| Ölçülü yerleşim planı, duvar görünüşleri, tezgâh çizimi | PDF, SVG |
| Kurulum sırası ve numaralı montaj kılavuzu | PDF |
| Kesim, bant, artan parça ve satın alma listeleri; yazdığın fiyatlarla toplam | CSV, Excel, PDF |
| Teknik çizimler ve 3D kurulumu açan QR kodlu etiketler | PDF |
| Önce kesilecek küçük deneme köşesi | DXF, G-code |
| Mutfağın 3D modeli | GLB |

20 hazır modül: alt, üst, boy ve köşe dolapları; evye ve ankastre fırın dolabı; bulaşık ve çamaşır makinesi, solo ocak, solo buzdolabı ve davlumbaz yerleri; dolgu parçası.

Projeler tarayıcıda saklanır; dosyaya kaydedilebilir ya da bağlantıyla paylaşılabilir. Site ilk açılıştan sonra internetsiz de çalışır ve telefona uygulama gibi kurulabilir.

## Birleşim: Düz Kanal

Bütün gövdeler ve çekmeceler aynı yöntemle birleşir. Panel, yan paneldeki 3 mm yuvaya girer; 4×30 vida panelin iç yüzündeki düz kanala yatar ve sıkılır.

- Tek vida tipi, tek alet: tornavida. Minifix, kavela ve tutkal yok.
- Birleşimin delik ve kanalları dolabın içinde kalır. Kapağın önünde yalnız kulp deliği olur, kulpsuz seçenekte o da yoktur. LED çıtasının köşebent delikleri dolabın altındadır, köşebendin altında kalır.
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
apps/web             React arayüzü, 2D plan düzenleyicisi ve 3D sahne
packages/engine      Parametrik dolap: ölçü → parçalar, delikler, vidalar
packages/geometry    Katı model denetimi: çakışma, tornavida erişimi, montaj hareketi
packages/nesting     Levhaya yerleştirme
packages/planner     Oda biçimi, sürükleme ve yapışma kuralları, proje dosyası
packages/exporters   DXF, SVG, G-code, PDF, Excel, GLB, QR
research/duz-kanal   Birleşimin geometri ve dayanım hesabı (Python)
```

Mimari: [docs/mimari.md](docs/mimari.md) · Kararlar: [docs/kararlar](docs/kararlar) · Yol haritası: [docs/yol-haritasi.md](docs/yol-haritasi.md) · Katkı: [CONTRIBUTING.md](CONTRIBUTING.md)

## Bilinen sınırlar

- **Gerçek kesim yapılmadı.** G-code yalnızca benzetimde denendi. Önce havada, sonra atık levhada çalıştır.
- **Yük testi yapılmadı.** Üst dolap için hesaplanan ilk hedef 60 kg. Asmadan önce kendi malzemenle dene.
- **Boy dolapları ve 900 mm'den geniş gövdeler** için yük hesabı yok. Boy dolabını duvara mutlaka sabitle.
- **Ray, menteşe ve cihaz ölçüleri** yaygın değerlerdir. Stil bölümüne kendi ürününün ölçüsünü gir, şemasıyla karşılaştırmadan kesme.
- **LED çıtası ve eğik duvar** da yalnız hesapla denetlendi. 90 derece olmayan köşede tezgâh ve baza gönye kesilir; açıyı kesmeden önce yerinde ölç.
- **Etiketteki QR** kurulumu sitenin adresinden açar; siteyi başka bir adrese taşırsan eski etiketler eski adresi gösterir. Bağlantıda yalnız o dolabın ölçüsü ve rengi bulunur, sunucuya gönderilmez.
- **Kesim süresi** yaklaşıktır; hızlanma ve takım değişimi hesaba katılmaz.
- **Levha kalınlığı** gövdede 17–18,6 mm olmalı.
- Çerçeveli ya da profilli kapak, L biçimli köşe dolabı ve çok kullanıcılı hesap henüz yok.

## Lisans

[AGPL-3.0](LICENSE). Kullanabilir, değiştirebilir, satacağın dolabı bununla üretebilirsin. Değiştirdiğin sürümü başkalarına sunarsan kaynağını da paylaşman gerekir. Üretilen dosyalar senindir. Kullanılan kütüphaneler: [docs/ucuncu-taraf.md](docs/ucuncu-taraf.md).

---

### In English

**[Try it online](https://tahacagrimen.github.io/acik-dolap/).** Açık Dolap ("open cabinet") is a free, browser-based kitchen planner that turns a 3D design into CNC-ready files: nested DXF, G-code, cut lists, drawings, numbered assembly guides, GLB and part labels whose QR code opens an animated, step-by-step 3D assembly guide on a phone. Draw the room freely (angled walls included), then drag cabinets, doors and windows in the 2D plan or in 3D, one at a time or as a group; a start wizard can fill the room with an I, L or U kitchen, and the site keeps working offline. All cabinets share one screw-only joint, machined from a single face. Everything runs client-side, so it can be hosted as static files. The interface is in Turkish. **No part has been cut on a real machine yet**, so test on scrap first.
