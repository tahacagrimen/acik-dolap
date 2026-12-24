# Mimari

Açık Dolap tek bir statik sitedir. Tasarım, hesap ve dosya üretimi kullanıcının tarayıcısında olur.

```
            ┌─────────────── apps/web ───────────────┐
            │ arayüz · 2D plan · 3D sahne · kayıt    │
            └───┬─────────────────────────┬──────────┘
                │ Project                 │ Web Worker
         ┌──────▼──────┐          ┌───────▼───────┐
         │   planner   │◄─────────┤   exporters   │
         │ oda, sıra,  │          │ DXF G-code PDF│
         │ üretim özeti│          │ XLSX GLB QR   │
         └──┬───────┬──┘          └───────────────┘
      ┌─────▼──┐ ┌──▼──────┐      ┌───────────────┐
      │ engine │ │ nesting │      │   geometry    │ testlerde ve
      │ dolap  │ │ levha   │      │ katı model    │ 3D kurulum
      └────────┘ └─────────┘      └───────────────┘ penceresinde
```

## Veri akışı

1. `Project` tek doğruluk kaynağıdır: oda, dolapların yeri ve `CabinetSpec`, renk ve kulp seçimi. Küçük bir JSON'dur; tarayıcıda, dosyada ya da paylaşım bağlantısında taşınır. Fiyatlar bağlantıya konmaz.
2. `engine/buildCabinet` bir `CabinetSpec`'ten parçaları, her parçanın işlemlerini (`Op`), vidaları ve uyarıları üretir. 3D görünüm, çizim, liste ve CNC aynı parçalardan çıkar; ayrı ayrı elle tutulan ölçü yoktur.
3. `planner` yerleşimi kurar ve denetler: `autoLayout` oda ölçüsünden mutfak kurar, `problems` hata ve önerileri verir, `finishUp` boşlukları ve açık yanları kapatır, `layoutPlans` ölçülü planları çizer.
4. `planner/produce` bütün ya da seçilen dolapların parçalarını birleştirir, aynı olanları gruplar ve `nesting` ile levhalara yerleştirir.
5. `engine/guideSteps` kurulum sırasını üretir: her adımda hangi parça nereden gelir, hangi vida sıkılır. Kâğıttaki kılavuz ve ekrandaki hareketli anlatım aynı adımları kullanır.
6. `exporters/bundle` ZIP'i, `exporters/single` tek dosyayı üretir. Tarayıcıda Web Worker içinde çalıştığı için arayüz donmaz.

## Koordinatlar

| Sistem | Eksenler |
| --- | --- |
| Parça | x, y levha düzlemi; z = 0 dış yüz, z = kalınlık işlenen iç yüz |
| Dolap | x soldan sağa, y önden arkaya, z yukarı |
| Oda | Köşe listesi `pts`, üstten bakınca saat yönünde. Duvar `i`, `pts[i]` ile sonraki köşe arasıdır; arayüzde A, B, C… |
| Duvar | x, duvara bakan kişinin solundan; y, duvardan odaya doğru ölçülür |
| Levha | X0 Y0 sol alt köşe, Z0 levhanın üst yüzü |

`CabinetSpec` içindeki genişlik ve derinlik **dış** ölçüdür; görünen paneller dahildir. Etiketler: `D` dolap, `C` cihaz yeri, `K` dolgu parçası, `BZ` baza, `LED` LED çıtası.

Ada dolabı duvara bağlı değildir: `wall` alanında 1000 + açı, `off` alanında arka kenarının yeri durur. Proje biçimi `v: 2`'dir; dört duvarlı `v: 1` dosyaları açılırken kendiliğinden çevrilir.

## Renk ve levha

Kapak rengi üç basamaklıdır: dolabın kendi rengi (`item.front`), üst dolapların rengi (`style.frontUp`), genel renk (`style.front`). Hangisinin geçerli olduğunu yalnız `frontOf` söyler. Her renk ayrı levha ve ayrı kenar bandı olur. Rengi ve kalınlığı gövdeyle aynı olan kapak gövdeyle aynı levhadan kesilir; bandının kalınlığı farklı olduğu için şekli ve bandı ayrı sayılır.

`nesting` önce elde kalan parçaları, sonra yeni levhaları doldurur. Her levhanın gerçek ölçüsü `result.sizes` içindedir; çizim ve G-code `stock.sheet` yerine bunu kullanır. Parçalar hem sırayla yerleştirilir hem de her levha, o anda en iyi oturan parça seçilerek tek tek doldurulur; alan hesabına göre levha azalabilecekse ikinci yol 12 kez, farklı önceliklerle denenir. Daha az levha, sonra daha büyük artan veren sonuç kazanır. Aynı iş her zaman aynı yerleşimi verir. `result.left` kesimden sonra kalacak, yeniden kullanılabilir dikdörtgenlerdir.

## Etiketteki bağlantı

QR, `#k=1…` ile başlayan bir adres taşır: tek dolabın ölçüsü ve renkleri, sabit bir sözlükle sıkıştırılmış olarak. Etiket mobilyanın üstünde yıllarca kalır; bu yüzden **1 numaralı biçim ve `exporters/src/kurulum.ts` içindeki sözlük değiştirilmez**, yenilik gerekirse 2 numaralı biçim eklenir. Okunan bağlantı da proje dosyasıyla aynı doğrulamadan geçer. `#` sonrası sunucuya gitmez.

## Sürükleme

Katalog, plan ve 3D aynı yolu kullanır. `apps/web/src/drag.ts` imleci izler, açık görünüm (`view.ts`) imleci odadaki bir ışına çevirir, `planner/drag.ts` nesnenin nereye oturacağını hesaplar. Hesap tarayıcıya bağlı olmadığı için testlerde binlerce rastgele sürüklemeyle denenir. Sürüklerken proje değişmez; geçici hali `live` alanında durur, bırakınca tek adımda kaydedilir.

Birlikte seçilen dolapların kuralları `planner/group.ts` içindedir. `team`, tutulan dolapla birlikte gidecekleri belirler: duvarda aynı duvarın, adada bütün adaların seçili dolapları. Takım, aralıkları korunarak tek bir geniş dolap gibi taşınır ve `drag.ts` ile aynı yapışma, yer açma ve ada kurallarından geçer. Adadaki cihaz yeri 18 mm derinleşir ki önü, arkası ve tezgâhı panelli komşularıyla aynı hizada kalsın.

## Tarayıcıda saklananlar

| Anahtar | İçerik |
| --- | --- |
| `acik-dolap:projeler` | Proje listesi: ad, tarih, dolap sayısı |
| `acik-dolap:p:<kimlik>` | Projenin kendisi |
| `acik-dolap:acik` | Son açık proje |
| `acik-dolap:gorunum` | Son açık görünüm ve bölüm |
| `acik-dolap:cnc` | Levha ve takım ayarı (değiştirildiyse) |
| `acik-dolap:artan` | Elde kalan levha parçaları |

`vite.config.ts` içindeki küçük eklenti derleme sonunda `sw.js` yazar. Bütün dosyalar ilk açılışta saklanır; sayfa önce ağdan istendiği için yeni sürüm bir yenilemeyle gelir.

## DXF katmanları

Katman adı işlemi söyler. Derinlikte virgül yerine alt çizgi kullanılır.

| Katman | Anlamı |
| --- | --- |
| `KESIM_DIS`, `KESIM_IC` | Boydan boya dış ve iç kontur |
| `FREZE_D10_Z8_2` | Ø10 freze, 8,2 mm derin, çizginin üstünden |
| `DELIK_D3_Z11` | Ø3 delik, 11 mm derin |
| `CEP_D35_Z13` | Ø35 cep, 13 mm derin |
| `..._BOY` | Boydan boya |

DXF, en geniş uyum için R12 biçimindedir.

## Doğruluk nasıl korunuyor

| Denetim | Nerede |
| --- | --- |
| Motorun parçaları, doğrulanmış Python modeliyle aynı | `packages/engine/test` |
| Çakışma yok, her vidanın pilotu var, tornavida sığıyor, paneller yuvaya kayarak giriyor | `packages/geometry/test` |
| Kurulum anlatımında her parça ve vida bir kez geçiyor, parçalar gösterilen yoldan çarpmadan yerine giriyor | `packages/geometry/test/kurulum.test.ts` |
| Etiketteki bağlantı aynı dolabı açıyor, basılmış eski etiket okunuyor | `packages/exporters/test/kurulum.test.ts` |
| Kuralların izin verdiği rastgele dolaplar da aynı denetimden geçiyor | `rastgele.test.ts` |
| Rastgele 120 odada otomatik yerleşim hatasız, en az 110'unda önerisiz | `packages/planner/test` |
| Rastgele 1500 sürüklemede dolaplar çakışmıyor, 160 rastgele oda değişikliğinde oda geçerli kalıyor | `serbest.test.ts` |
| LED çıtası, delikleri ve üretilen 3D modeldeki yeri dolapla tutuyor | `packages/geometry/test`, `packages/exporters/test` |
| Rastgele 160 mutfakta birlikte taşınan dolaplar çakışmıyor, aralıkları bozulmuyor | `grup.test.ts` |
| Yerleştirmede parça parçaya ya da levha kenarına taşmıyor | `packages/nesting/test` |
| G-code benzetimi: istenen derinlik, taşıma köprüleri, komşu parçaya dokunmama | `packages/exporters/test` |
| DXF'ler bağımsız bir kütüphaneyle (ezdxf) hatasız açılıyor | CI |

Bu denetimlerin hiçbiri gerçek kesimin yerini tutmaz.

## Sunucu gerektiğinde

Hesap, ortak proje ya da sipariş gibi bir ihtiyaç doğarsa küçük bir servis `apps/api` olarak eklenir. `engine`, `planner` ve `exporters` tarayıcıya bağlı olmadığı için sunucuda da değişmeden çalışır; `npm run ornek` bunu zaten Node.js ile yapar.
