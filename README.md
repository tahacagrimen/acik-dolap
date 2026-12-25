# Açık Dolap

Mutfağını tarayıcıda 3D tasarla, dolapların CNC dosyalarını al. Ücretsiz, açık kaynak, üyelik yok.

**Türkçe** · [English](https://tahacagrimen.github.io/acik-dolap/en/) · [Deutsch](https://tahacagrimen.github.io/acik-dolap/de/) · [Français](https://tahacagrimen.github.io/acik-dolap/fr/) · [Español](https://tahacagrimen.github.io/acik-dolap/es/) · [Italiano](https://tahacagrimen.github.io/acik-dolap/it/)

**Hemen dene: [tahacagrimen.github.io/acik-dolap](https://tahacagrimen.github.io/acik-dolap/)** · [Rehber](https://tahacagrimen.github.io/acik-dolap/rehber/) · [Katalog](https://tahacagrimen.github.io/acik-dolap/katalog/) · [Sık sorulanlar](https://tahacagrimen.github.io/acik-dolap/sss/)

![Planlayıcı: bütün ekranda 3D mutfak, solda sürüklenen hazır dolaplar, seçili dolabın üstünde araçları ve ölçüleri](docs/img/planlayici.jpg)

> **Durum: gerçek makinede henüz denenmedi.** Geometri, montaj hareketi ve G-code yazılımla denetleniyor. Dayanım yalnızca hesaplandı. İlk kesimden önce [bilinen sınırları](#bilinen-sınırlar) oku.

## Ne yapar

1. **Projelerim:** bütün mutfakların resimleriyle tek sayfada. Yeni mutfak başlat, altı hazır mutfaktan birini aç, ara, yeniden adlandır, kopyala. Silinen proje 30 gün geri alınabilir; hepsi tek dosyaya yedeklenir.
2. **Oda:** hazır bir biçim seç ya da köşelere tıklayarak odanı kendin çiz. Duvarı ve köşeyi tutup çek, ölçünün üstüne tıklayıp tam değeri yaz. Eğik duvar, girinti ve kolon olur.
3. **Sürükle bırak:** dolap, cihaz, kapı, pencere ve tesisat noktaları planda da 3D'de de tutulup taşınır; telefonda parmakla. Duvara ve komşuya yapışır, dolu sıra yer açar, duvardan çekilen dolap ada olur.
4. **Birlikte düzenleme:** birkaç dolabı seç, hepsini birlikte taşı, döndür, kopyala ya da sil; genişliklerini eşitle, yükseklik, derinlik ve rengini bir kerede ver. Bilgisayarda Shift ile tıkla ya da planda çerçeve çiz, telefonda dolabın araç çubuğundaki çoklu seçim düğmesine dokun.
5. **Otomatik yerleşim:** cihazlarını seç; tek duvar, L ya da U mutfak çizdiğin odaya kendiliğinden kurulsun.
6. **LED çıtası:** üst dolapların altına, ışığı gözden saklayan çıta tek tuşla gelir. Kesim listesine, montaj kılavuzuna ve satın almaya da girer; akşam ışığında nasıl görüneceği 3D'de belli olur.
7. **Denetim:** çakışmayı, dar geçişi, ocak üstü mesafeyi ve kapı önünü söyler. Kalan boşlukları ve açık yanları tek tuşla tamamlar.
8. **Tesisat ve kolon:** su, gider, priz ve gaz çıkışını duvara koy; önüne gelen dolabın arkalığında yeri açılır, raf ve çekmece ona göre kısalır. Kolonun ya da borunun önündeki alt dolabın gövdesi sığlaşır, ön yüz ve tezgâh sırada kalır. Hepsi kesim dosyasına hazır girer.
9. **On iki kapak modeli:** düz, çizgili, çerçeveli, ince çerçeveli, kademeli, kemerli, lambri, dar lambri, çıtalı, çerçeveli lambri, camlı ve kayıtlı cam. Bütün mutfağa, yalnız üst dolaplara cam olarak ya da tek dolaba seçilir; çekmece önü kapağın takımı olur. Ölçüler üretici çizimlerinden derlendi: [kapak araştırması](docs/kapak-arastirmasi.md). Camlı kapağın penceresi ve cam yuvası CNC'de açılır, camın ölçüsü satın alma listesine yazılır.
10. **Stil:** kapak, gövde, tezgâh, tezgâh arası, zemin ve duvar rengi; üst dolaplara ya da tek bir dolaba ayrı kapak rengi; kulp; ayak yüksekliği; kendi menteşenin ve rayının ölçüsü.
11. **Üretim:** bütün mutfağı ya da seçtiğin dolapları levhalara yerleştirir, tek tuşla ZIP indirir. Önceki işten kalan parçaları yazarsan önce onları kullanır; bu işten ne artacağını da söyler.
12. **Kendi frezene göre G-code:** bilenmiş ya da 8 mm frezenin gerçek çapını yaz, takım yolu ona göre açılır. Deneme köşesinde ölçtüğün yuva genişliğinden çapı kendisi de bulur.
13. **Atölye paketi:** CNC'n yoksa çizimleri, listeleri ve atölyenin okuyacağı notu tek ZIP olarak gönder. Fiyatların ve oda planın pakete girmez.
14. **3D kurulum:** her dolabın kurulumu adım adım, hareketli olarak izlenir. Parçanın etiketindeki QR'ı telefonla okut, o dolabın kurulumu açılsın ve elindeki parça işaretlensin.
15. **Kalkar kapak:** kısa üst dolabın ya da boy dolabının en üstteki kapağı yukarı açılabilir. Menteşe delikleri üst panele taşınır, amortisör kapağın ağırlığıyla satın alma listesine yazılır.
16. **Altı dil:** arayüz, sayfalar, PDF'ler, listeler ve DXF katman adları Türkçe, İngilizce, Almanca, Fransızca, İspanyolca ve İtalyanca. Parça numaraları her dilde aynıdır.

![Kapak modeli seçimi: altta çerçeveli lambri, üstte kayıtlı camlı kapaklar; tesisat borusunun önündeki alt dolap sığ kesilir, ön yüzü sırada kalır](docs/img/kapaklar.jpg)

![Evye dolabının parçaları: arkalıkta su ve gider için CNC'nin açtığı yer](docs/img/tesisat.jpg)

![Birlikte seçilen üç ada dolabı: toplam genişlik, duvara uzaklıklar ve ortak ayarlar](docs/img/birlikte.jpg)

![Adım adım 3D kurulum: takılan parça mavi, numarası üstünde, sıradaki adımlar yanda](docs/img/kurulum.jpg)

![Serbest çizilmiş eğik duvarlı oda: duvar ve köşe tutamakları, sürüklenen kapı ve pencere, tıklanınca değişen ölçüler](docs/img/oda.jpg)

![Akşam ışığında aynı mutfak: üst dolapların altındaki LED tezgâhı aydınlatıyor](docs/img/aksam.jpg)

![Başlangıç penceresi: oda biçimi, yerleşim ve cihaz seçimi, yanında canlı plan](docs/img/baslangic.jpg)

| Pakette | Biçim |
| --- | --- |
| Yerleştirilmiş levhalar, tek tek parçalar ve desenli kapakların dış yüzü | DXF, SVG |
| CNC programı (GRBL; Mach3 ve LinuxCNC) | G-code |
| Ölçülü yerleşim planı, duvar görünüşleri, tezgâh çizimi | PDF, SVG |
| Kurulum sırası ve numaralı montaj kılavuzu | PDF |
| Kesim, bant, artan parça ve satın alma listeleri; yazdığın fiyatlarla toplam | CSV, Excel, PDF |
| Teknik çizimler ve 3D kurulumu açan QR kodlu etiketler | PDF |
| Önce kesilecek küçük deneme köşesi | DXF, G-code |
| CNC atölyesi için not: levhalar, kesim kuralları, katmanların anlamı | PDF |
| Mutfağın 3D modeli | GLB |

21 hazır modül: alt, üst, boy ve köşe dolapları; evye ve ankastre fırın dolabı; bulaşık ve çamaşır makinesi, solo ocak, solo buzdolabı ve davlumbaz yerleri; dolgu parçası.

![Projelerim sayfası: son projenin büyük resmi, altında öbür projeler, arama ve sıralama](docs/img/projeler.jpg)

Projeler tarayıcıda saklanır; dosyaya kaydedilebilir, hepsi birden yedeklenebilir ya da bağlantıyla paylaşılabilir. Site ilk açılıştan sonra internetsiz de çalışır ve telefona uygulama gibi kurulabilir.

## Birleşim: Düz Kanal

Bütün gövdeler ve çekmeceler aynı yöntemle birleşir. Panel, yan paneldeki 3 mm yuvaya girer; 4×30 vida panelin iç yüzündeki düz kanala yatar ve sıkılır.

- Tek vida tipi, tek alet: tornavida. Minifix, kavela ve tutkal yok.
- Birleşimin delik ve kanalları dolabın içinde kalır. Kapağın önünde yalnız kulp deliği olur, kulpsuz seçenekte o da yoktur. LED çıtasının köşebent delikleri dolabın altındadır, köşebendin altında kalır.
- Gövde, çekmece, düz kapak ve camlı kapak tek yüzden, 3 eksende, düz çizgilerle işlenir; çevrilmez.
- Yalnız desenli kapak (düz ve camlı dışındakiler) kesildikten sonra çevrilir ve dış yüzü ayrı bir programla işlenir. Ham MDF'den kesilip boyanır, kenar bandı gerekmez.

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

Site 8080 kapısında açılır. Kendi alan adını paylaşım resimlerine ve site haritasına yazmak için komutun başına `SITE_URL=https://mutfak.ornek.com/` ekle. İnternetsiz çalışma ve telefona kurma için siteyi HTTPS ile sun. `npm run build` sonrasında `apps/web/dist` klasörünü herhangi bir statik sunucuya da koyabilirsin; bir alt klasörden sunacaksan `SITE_URL` değişkenini derlerken ver ki 404 sayfasının bağlantıları doğru olsun. Veritabanı, arka uç ya da ücretli servis gerekmez: hesaplar kullanıcının tarayıcısında yapılır, tasarım sunucuya gönderilmez.

| Komut | İş |
| --- | --- |
| `npm run check` | Tip denetimi, testler ve derleme |
| `npm run dil` | Çevirisi eksik, kullanılmayan ya da çeviriye girmemiş metinleri listeler |
| `npm run ornek` | Örnek mutfağın bütün üretim dosyalarını `ornek-cikti/` klasörüne yazar |

## Proje yapısı

```
apps/web/src         React arayüzü: projeler sayfası, 2D plan düzenleyicisi ve 3D sahne
apps/web/site        Tanıtım, katalog, rehber, SSS ve öbür sayfalar; derlemede HTML'e çevrilir
packages/dil         Çeviri tabloları, çoğul kuralları, dil adresleri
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
- **Freze çapı düzeltmesi yalnız G-code'dadır.** DXF'teki kanal çizgileri Ø10 ve Ø4 frezenin merkezidir.
- **Yük testi yapılmadı.** Üst dolap için hesaplanan ilk hedef 60 kg. Asmadan önce kendi malzemenle dene.
- **Boy dolapları ve 900 mm'den geniş gövdeler** için yük hesabı yok. Boy dolabını duvara mutlaka sabitle.
- **Ray, menteşe ve cihaz ölçüleri** yaygın değerlerdir. Stil bölümüne kendi ürününün ölçüsünü gir, şemasıyla karşılaştırmadan kesme.
- **Desenli kapağın ikinci yüzü** de yalnız benzetimde denendi. Kapağı çevirince sol alt köşesini dayamaya iyi oturt; kayarsa desen kenardan kaçar.
- **Tesisat yerleri** duvarda senin ölçtüğün noktaya göre açılır. Kesmeden önce ölçüyü yerinde bir kez daha al; gaz ve elektrik bağlantısını yetkili kişiye yaptır.
- **Borunun önüne üst dolap asılmaz:** vidası duvara ulaşmaz. Dolabı yana al, aradaki boşluğu dolgu parçasıyla kapat.
- **LED çıtası ve eğik duvar** da yalnız hesapla denetlendi. 90 derece olmayan köşede tezgâh ve baza gönye kesilir; açıyı kesmeden önce yerinde ölç.
- **Etiketteki QR** kurulumu sitenin adresinden açar; siteyi başka bir adrese taşırsan eski etiketler eski adresi gösterir. Bağlantıda yalnız o dolabın ölçüsü ve rengi bulunur, sunucuya gönderilmez.
- **Kesim süresi** yaklaşıktır; hızlanma ve takım değişimi hesaba katılmaz.
- **Levha kalınlığı** gövdede 17–18,6 mm olmalı.
- **Projeler yalnız o tarayıcıda durur.** Tarayıcı verilerini silersen projeler de gider; Projelerim sayfasından ara sıra yedek al.
- **Çeviriler** terim listesine göre yapıldı, o dillerde çalışan bir marangoz henüz gözden geçirmedi. Yanlış terim görürsen [düzeltmesi kolay](CONTRIBUTING.md#çeviri).
- **Kalkar kapağın amortisör yeri** dosyada yoktur; markaya göre değişir, ürünün kendi şablonuyla işaretlenir.
- L biçimli köşe dolabı ve çok kullanıcılı hesap henüz yok.

## Lisans

[AGPL-3.0](LICENSE). Kullanabilir, değiştirebilir, satacağın dolabı bununla üretebilirsin. Değiştirdiğin sürümü başkalarına sunarsan kaynağını da paylaşman gerekir. Üretilen dosyalar senindir. Kullanılan kütüphaneler: [docs/ucuncu-taraf.md](docs/ucuncu-taraf.md).

---

### In English

**[Try it online](https://tahacagrimen.github.io/acik-dolap/en/).** Açık Dolap ("open cabinet") is a free, browser-based kitchen planner that turns a 3D design into CNC-ready files: nested DXF, G-code, cut lists, drawings, numbered assembly guides, GLB and part labels whose QR code opens an animated, step-by-step 3D assembly guide on a phone. Doors can be flat, shaker, line, grooved or glass-ready, and cabinet backs come with openings already cut for water, drain, sockets and gas; bodies get shallower in front of columns and pipes. G-code can be compensated for the measured diameter of your cutters, and a separate package is ready to send to a CNC shop. Draw the room freely (angled walls included), then drag cabinets, doors and windows in the 2D plan or in 3D, one at a time or as a group; a start wizard can fill the room with an I, L or U kitchen, and the site keeps working offline. All cabinets share one screw-only joint, machined from a single face. A projects page keeps every kitchen with a 3D thumbnail, six ready-made kitchens to start from, a 30-day trash and one-file backup. Everything runs client-side, so it can be hosted as static files. The interface, the website, the PDFs and the lists are available in English, German, French, Spanish, Italian and Turkish; the source code comments and the documentation are in Turkish. Translation fixes are welcome: each text is one line in `packages/dil/sozluk/*.json`. **No part has been cut on a real machine yet**, so test on scrap first.
