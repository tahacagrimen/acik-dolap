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

## Sayfalar ve adresler

| Adres | İçerik | Kaynak |
| --- | --- | --- |
| `/` | Tanıtım, canlı 3D mutfak | `site/ana.tsx`, `src/site/` |
| `/projeler/` | Proje listesi, yeni mutfak, hazır mutfaklar, çöp kutusu, yedek | `src/projeler.tsx`, `src/ui/Projects.tsx` |
| `/planla/` | Planlayıcı ve Üretim ekranı | `src/main.tsx`, `src/App.tsx` |
| `/katalog/`, `/rehber/`, `/sss/`, `/yenilikler/`, `/gizlilik/`, `404.html` | Metin sayfaları | `site/` |

Klasörlerdeki `index.html` dosyaları yer tutucudur. `site/eklenti.ts` derlemede her sayfayı React ile HTML'e çevirir; metin sayfaları JavaScript beklemeden açılır. Katalogdaki çizimler, SSS'deki ölçüler ve tanıtımdaki sayılar motordan okunur, elle yazılmaz. `test/sayfalar.test.ts` bütün iç bağlantıların var olan sayfaya ve bölüme gittiğini denetler.

Türkçe sayfalar kökte, öbür diller kendi klasöründedir: `/en/`, `/de/`, `/fr/`, `/es/`, `/it/`. Alt sayfaların adı bu dillerde İngilizcedir (`/de/planner/`, `/fr/faq/`). Klasörlerde yer tutucu yoktur; `vite.config.ts` aynı sayfaları her dil için yeniden üretir.

`#` sonrası (`src/route.ts`):

- `/#k=…` etiketteki kurulum, `/#p=…` paylaşılan tasarım. İkisi de **sitenin kök adresiyle** dağıtılır; kök sayfa `yonlendir.js` ile planlayıcıya aktarır. Bu iki biçim değişmez, basılmış etiket hep çalışır.
- `/planla/#proje=<kimlik>` ve `…/uretim` kayıtlı proje. Üretim'e geçiş tarayıcı geçmişine yazılır, geri tuşu tasarıma döner. Proje yoksa `/projeler/#yok` açılır; planlayıcı bu denetimden sonra yüklenir, çünkü deposu adresi son projeye çevirir.
- `/projeler/#yeni`, `#hazir`, `#hazir=<ad>,<kapak>,<renk>` başlangıç penceresi ve hazır mutfaklar.

Proje kartlarının resmi `scene/Shot.tsx` ile ekran dışında çekilir ve IndexedDB'de saklanır; proje değişince yenilenir.

## Diller

- Türkçe metin hem kaynak hem anahtardır: `cev('Kapak')`. Çeviriler `packages/dil/sozluk/*.json` içindedir; eksik çeviri Türkçe görünür. Yer tutucu, çoğul ve bağlam kuralları [katkı rehberinde](../CONTRIBUTING.md#çeviri).
- Dil sayfa açılırken bellidir ve değişmez. Sayfa, asıl betikten önce o dilin sözlüğünü (`assets/dil-de-….js`) yükler ve `globalThis.__acikDolapDil` alanına koyar; Web Worker aynı sözlüğü ilk iletiyle alır. Bu yüzden `cev` modüllerin en üstünde, sabitlerin içinde de kullanılabilir.
- İşlem adları, birimler ve DXF katman sözcükleri kodda Türkçe kimlik olarak durur, yalnız gösterildiği yerde çevrilir. Proje dosyası, etiket numaraları ve etiketteki bağlantı dile bağlı değildir.
- Etiketteki ve paylaşılan bağlantı hep sitenin köküne gider. `yonlendir.js`, ziyaretçi daha önce bir dil seçtiyse o dilin planlayıcısını açar. Tarayıcının dili farklıysa sayfa kendiliğinden değişmez, üstte bir öneri çıkar.
- Her dilin internetsiz önbelleği ayrıdır; yalnız kullanılan dilin dosyaları saklanır.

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
| Kapağın dış yüzü (`Part.face`) | x, dış yüze bakanın solundan; y yukarı. Kapak çevrildikten sonraki yön |
| Dolap | x soldan sağa, y önden arkaya, z yukarı |
| Oda | Köşe listesi `pts`, üstten bakınca saat yönünde. Duvar `i`, `pts[i]` ile sonraki köşe arasıdır; arayüzde A, B, C… |
| Duvar | x, duvara bakan kişinin solundan; y, duvardan odaya doğru ölçülür |
| Levha | X0 Y0 sol alt köşe, Z0 levhanın üst yüzü |

`CabinetSpec` içindeki genişlik ve derinlik **dış** ölçüdür; görünen paneller dahildir. Etiketler: `D` dolap, `C` cihaz yeri, `K` dolgu parçası, `BZ` baza, `LED` LED çıtası.

Ada dolabı duvara bağlı değildir: `wall` alanında 1000 + açı, `off` alanında arka kenarının yeri durur. Proje biçimi `v: 2`'dir; dört duvarlı `v: 1` dosyaları açılırken kendiliğinden çevrilir.

## Renk ve levha

Kapak rengi üç basamaklıdır: dolabın kendi rengi (`item.front`), üst dolapların rengi (`style.frontUp`), genel renk (`style.front`). Hangisinin geçerli olduğunu yalnız `frontOf` söyler. Her renk ayrı levha ve ayrı kenar bandı olur. Rengi ve kalınlığı gövdeyle aynı olan kapak gövdeyle aynı levhadan kesilir; bandının kalınlığı farklı olduğu için şekli ve bandı ayrı sayılır.

`nesting` önce elde kalan parçaları, sonra yeni levhaları doldurur. Her levhanın gerçek ölçüsü `result.sizes` içindedir; çizim ve G-code `stock.sheet` yerine bunu kullanır. Parçalar hem sırayla yerleştirilir hem de her levha, o anda en iyi oturan parça seçilerek tek tek doldurulur; alan hesabına göre levha azalabilecekse ikinci yol 12 kez, farklı önceliklerle denenir. Daha az levha, sonra daha büyük artan veren sonuç kazanır. Aynı iş her zaman aynı yerleşimi verir. `result.left` kesimden sonra kalacak, yeniden kullanılabilir dikdörtgenlerdir.

## Kapak modelleri

Model iki basamaklıdır: dolabın kendi modeli (`item.spec.door`), sonra genel model (`style.door`). Geçerli olanı `planner/fit.ts` içindeki `doorOf` söyler. On iki model ve ölçüleri `engine/doors.ts` içindedir; kaynakları [kapak araştırmasında](kapak-arastirmasi.md). Seçim ekranındaki resimler elle çizilmez, aynı `faceOps` çıktısından üretilir (`ui/DoorArt.tsx`).

| Model | Dış yüz (`face`) | İç yüz | Levha |
| --- | --- | --- | --- |
| Düz | yok | menteşe, kulp | renkli levha |
| Çerçeveli, ince çerçeveli, kademeli, kemerli | Ø10 ile boşaltılan cep; kademelide iç içe iki cep, kemerlide üst kenarı yay (`PocketOp.arch`) | aynı | ham MDF, boyanır |
| Çizgili | Ø4, 2,5 mm derin çerçeve çizgisi | aynı | ham MDF, boyanır |
| Lambri, dar lambri | dikey Ø4 oluk | aynı | ham MDF, boyanır |
| Çıtalı | dikey Ø10 oluk, 64/3 mm arayla | aynı | ham MDF, boyanır |
| Çerçeveli lambri | Ø10 cep, içinde Ø4 oluk: iki program, önce `d10` | aynı | ham MDF, boyanır |
| Camlı, kayıtlı cam | yok | pencereler ve 5 mm derin cam yuvası | renkli levha |

Desen iç yüz işlendikten sonra, kapak çevrilip ayrı programla açılır; levhanın programında yoktur. `thinSpots` iki yüzün arasında en az 4,5 mm kaldığını denetler. Derin göbekli çekmecede vidalar kutunun yanına yaklaşıp çerçevenin altına girer, sığ desende öne daha az girer (`drawerFix`). Yer kalmıyorsa kapak düz kesilir ve `door-plain` bildirimi çıkar. Ahşap desenli levhaya desen işlenmez, kapak düz kesilir. Aynı renkte bir kapak bile desenliyse o rengin bütün kapakları ham levhaya geçer (`paintedColors`), renk tonları tutsun diye.

## Kalkar kapak

Üst dolabın ve boy dolabının en üstteki tek kapağında menteşe `top` olabilir (`isLift`). Menteşe tabanlarının delikleri yan panel yerine üst panelin iç yüzüne açılır. Üst panel dolabın tepesinden `JOINT.lip` kadar aşağıda olduğu için kapaktaki menteşe tasları da o kadar aşağı iner. Bölmede raf olmaz, amortisör yan panelde yer ister. Amortisörün yeri ve gücü markaya göre değiştiğinden dosyada deliği yoktur; satın alma listesinde kapağın ağırlığı ve yüksekliğiyle yazar.

## Tesisat ve kolon

Oda bilgisi dolaba `specOf` ile iner: proje dosyasında dolabın kendi `spec` alanı değişmez, üretilecek dolap her seferinde odadan hesaplanır. Dolap ya da tesisat kaydırılınca açıklık da kendiliğinden yer değiştirir.

- `pass`: arkasındaki su, gider, priz ve gaz çıkışları. `engine/pass.ts` arkalıkta pencere açar; vida yerlerini korumak için kenara 60 mm'den fazla yaklaşmaz, yakın pencereleri birleştirir. Raf ve ray, çıkışın öne taştığı kadar kısalır. Sığmayan açıklık uyarı olur.
- `setback`: kolon ya da boru için gövdenin duvardan uzaklığı. Yalnız gövde sığlaşır; ön yüz, baza ve tezgâh yerinde kalır. En az gövde derinliği alt ve boy dolapta 260, çekmecede 290, evye ve ocakta 500, ankastre cihazda 555 mm'dir.
- `hang`: üst dolabın asılacağı kolon genişliği. Duvar delikleri kolona denk getirilir. Kolon 250 mm'den darsa ya da boruysa dolap asılmaz, hata verilir.

Etiketteki bağlantı odayı taşımadığı için bu üç alan bağlantıya hesaplanmış haliyle yazılır.

## Etiketteki bağlantı

QR, `#k=1…` ile başlayan bir adres taşır: tek dolabın ölçüsü ve renkleri, sabit bir sözlükle sıkıştırılmış olarak. Etiket mobilyanın üstünde yıllarca kalır; bu yüzden **1 numaralı biçim ve `exporters/src/kurulum.ts` içindeki sözlük değiştirilmez**, yenilik gerekirse 2 numaralı biçim eklenir. Okunan bağlantı da proje dosyasıyla aynı doğrulamadan geçer. `#` sonrası sunucuya gitmez.

## Sürükleme

Katalog, plan ve 3D aynı yolu kullanır. `apps/web/src/drag.ts` imleci izler, açık görünüm (`view.ts`) imleci odadaki bir ışına çevirir, `planner/drag.ts` nesnenin nereye oturacağını hesaplar. Hesap tarayıcıya bağlı olmadığı için testlerde binlerce rastgele sürüklemeyle denenir. Sürüklerken proje değişmez; geçici hali `live` alanında durur, bırakınca tek adımda kaydedilir.

Birlikte seçilen dolapların kuralları `planner/group.ts` içindedir. `team`, tutulan dolapla birlikte gidecekleri belirler: duvarda aynı duvarın, adada bütün adaların seçili dolapları. Takım, aralıkları korunarak tek bir geniş dolap gibi taşınır ve `drag.ts` ile aynı yapışma, yer açma ve ada kurallarından geçer. Adadaki cihaz yeri 18 mm derinleşir ki önü, arkası ve tezgâhı panelli komşularıyla aynı hizada kalsın.

## Tarayıcıda saklananlar

| Anahtar | İçerik |
| --- | --- |
| `acik-dolap:projeler` | Proje listesi: ad, tarih, parça sayısı; silindiyse silinme anı |
| `acik-dolap:p:<kimlik>` | Projenin kendisi |
| `acik-dolap:acik` | Son açık proje |
| `acik-dolap:gorunum` | Son açık görünüm ve bölüm |
| `acik-dolap:cnc` | Levha ve takım ayarı, frezelerin ölçülen çapı (değiştirildiyse) |
| `acik-dolap:artan` | Elde kalan levha parçaları |
| `acik-dolap:yedek` | Son yedeğin tarihi |
| `acik-dolap:dil` | Ziyaretçinin seçtiği dil; yalnız kendisi seçince yazılır |
| IndexedDB `acik-dolap` | Proje kartlarının resimleri; silinirse yeniden çekilir |

Silinen proje listede işaretlenir, 30 gün sonra açılışta temizlenir (`library.ts`, `tidy`). Listeden düşmüş ama verisi duran proje de orada geri konur.

`vite.config.ts` içindeki küçük eklenti derleme sonunda `sw.js` yazar. Dosyalar ilk açılışta saklanır (tanıtımın büyük ekran görüntüleri dışında). Sayfa her açılışta, tarayıcının kendi önbelleği atlanarak sunucudan istenir; yeni sürüm ilk açılışta gelir. İnternet yoksa saklanan sayfa açılır.

## DXF katmanları

Katman adı işlemi söyler. Derinlikte virgül yerine alt çizgi kullanılır.

| Katman | Anlamı |
| --- | --- |
| `KESIM_DIS`, `KESIM_IC` | Boydan boya dış ve iç kontur |
| `FREZE_D10_Z8_2` | Ø10 freze, 8,2 mm derin, çizginin üstünden |
| `DELIK_D3_Z11` | Ø3 delik, 11 mm derin |
| `CEP_D35_Z13` | Ø35 cep, 13 mm derin |
| `..._BOY` | Boydan boya |
| `DESEN_...` | Kapağın dış yüzündeki desen; yalnız `desen` klasöründeki dosyalarda |

Katman sözcükleri indirilen dile göre çevrilir (`KESIM_DIS` İngilizcede `CUT_OUTER`, Almancada `SCHNITT_AUSSEN`); takım ve derinlik kısmı aynıdır. Hepsi aksansız büyük harftir.

DXF, en geniş uyum için R12 biçimindedir.

## Takımın gerçek çapı

Parçadaki işlemler anma çapıyla (Ø10, Ø4) tanımlıdır; DXF de böyledir. `gcode.ts` gerçek çapı (`dia10`, `dia4`) bilir ve anma çapındaki takımın açacağı yeri açar:

- Yan yana iki çizgiden oluşan yuvada her çizgi dışa kayar. Takım çok inceyse aradaki sırt için ikinci iz eklenir.
- Tek duran kanalda takım, kanalın iki kenarını yarım yaylarla dolaşır.
- Delik, cep ve dış kontur gerçek yarıçapla hesaplanır.

Kalın (salgılı) takım tek kanalı daraltamaz, orada kanal takım kadar genişler. Yuvanın eni ve parçanın ölçüsü yine tam çıkar. `readTrial`, kesilmiş deneme köşesindeki yuva genişliğinden çapı, derinliğinden Z sıfırındaki hatayı bulur.

## Tezgâh arası

`planner/splash.ts` kaplanacak dikdörtgenleri tezgâhtan ve duvara değen her cisimden hesaplar: üst dolabın, davlumbazın ya da pencerenin altında biter, köşede dönen tezgâhın ucunu ve solo ocağın arkasını da alır. 3D görünüm, duvar görünüşü ve satın alma aynı listeyi kullanır.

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
| Bilenmiş, ince ve salgılı frezede her parça türünün kenarları 0,06 mm içinde; düzeltme kapatılınca aynı denetim kalıyor | `packages/exporters/test/gcode.test.ts` |
| Kapağın ikinci yüz programı: her modelde cep, kemer ve oluklar istenen derinlikte, desenin dışına dokunulmuyor | `packages/exporters/test/gcode.test.ts` |
| Rastgele kapak modeli, tesisat ve kolon payıyla kurulan dolaplar çakışmıyor; tesisat hiçbir parçaya girmiyor | `packages/geometry/test` |
| Açıklık tesisatla birlikte yer değiştiriyor; kolonun önünde ön yüz ve tezgâh yerinde kalıyor | `packages/planner/test/uydurma.test.ts` |
| Tezgâh arası 24 farklı yerleşimde hiçbir dolaba, kapıya ve pencereye girmiyor | `tezgaharasi.test.ts` |
| Silme, geri alma, kopya, yedek ve dolu depoda proje kaybolmuyor; paylaşım bağlantısı aynı tasarımı açıyor | `apps/web/test/kitaplik.test.ts` |
| Sitedeki bütün iç bağlantılar, başlıklar ve resimler altı dilde de yerinde | `apps/web/test/sayfalar.test.ts` |
| Her metnin beş çevirisi var, yer tutucular aynı, `cev` dışında Türkçe yazı kalmamış | `packages/dil/test` |
| Paketteki her dosya beş dilde de aynı parçaları, aynı çizgileri ve aynı G-code hareketlerini taşıyor; Türkçe sözcük kalmıyor | `packages/exporters/test/diller.test.ts` |
| Altı hazır mutfak hatasız ve üretilebilir | `packages/planner/test/hazir.test.ts` |
| DXF'ler bağımsız bir kütüphaneyle (ezdxf) hatasız açılıyor | CI |

Bu denetimlerin hiçbiri gerçek kesimin yerini tutmaz.

## Sunucu gerektiğinde

Hesap, ortak proje ya da sipariş gibi bir ihtiyaç doğarsa küçük bir servis `apps/api` olarak eklenir. `engine`, `planner` ve `exporters` tarayıcıya bağlı olmadığı için sunucuda da değişmeden çalışır; `npm run ornek` bunu zaten Node.js ile yapar.
