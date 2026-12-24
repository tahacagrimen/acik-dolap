# Düz Kanal birleşimi

Gövde ve çekmecelerin hepsinde kullanılan, yalnız vidayla kurulan birleşim.

<img src="img/kesit_vida.svg" alt="Vidanın kanaldaki yerini gösteren kesit" width="640">

## Nasıl çalışır

1. Yan panelin **iç** yüzünde 3 mm derin yuva vardır. Yuvanın dışında 9 mm genişlikte dudak kalır.
2. Alt, üst ve arka panel yuvaya girer ve dudağa oturur. Yük dudaktan taşınır; vida panelleri bir arada tutar.
3. Vida, panelin iç yüzündeki düz kanala yatar ve yan paneldeki pilot deliğe girer.

<img src="img/yakin1.webp" alt="Kanal ve yuvanın yakından görünüşü" width="420">

| İşlem | Takım | Derinlik |
| --- | --- | --- |
| Yuva | Ø10 freze | 3 mm |
| Vida başı kanalı | Ø10 freze | 8,2 mm |
| Vida gövdesi kanalı | Ø4 freze | 11 mm |
| Pilot delik | Ø3 matkap | 14 mm (yuva tabanından 11 mm) |

Vida: 4×30 mm, havşa başlı sunta vidası. **Daha uzun vida kullanma:** dış yüzü patlatır.

Üstü açık dolaplarda (evye, fırın, ocak) üst panelin yerini önde dik duran 90 mm'lik bir kuşak alır. Aynı kanal, aynı yuva ve aynı vidayla bağlanır.

Görünen yan panel birleşime karışmaz: hazır gövdeye dışarıdan dayanır, 4×30 vidayla içeriden sıkılır.

## Neden böyle

- **Kolay kurulum:** parça yuvaya girince yerini bulur. Tek vida, tek alet.
- **Yanlış takmaya karşı:** yuvalar önde farklı yerde biter; alt ve üst panel yer değiştirirse oturmaz.
- **Dayanıklı kesim:** ince dil, blok ya da küçük köşe yok. Bütün işlemler düz çizgi.
- **Temiz dış yüz:** birleşimin delik ve kanalları dışarıdan görünmez.
- **Tesisat birleşimi zayıflatmaz:** arkalıktaki su, priz ve gaz açıklığı vida kanallarına 60 mm'den fazla yaklaşmaz. Kolonun önündeki sığ gövde de aynı yuva ve aynı vidayla kurulur.

## Malzeme

| Malzeme | Uygunluk |
| --- | --- |
| 18 mm MDF, MDFLAM | Hesap ve ölçüler buna göre |
| 18 mm suntalam | Geometri aynı. Vida tutuşu daha zayıf olabilir, önce deneme parçası kes |
| 18 mm kontrplak | Geometri aynı. Kalınlık değişken, mutlaka ölç |

Yuva genişliği = ölçülen kalınlık + 0,3 mm. Bu yüzden levhayı kumpasla ölçüp değeri uygulamaya gir. Geometri 17–18,6 mm aralığında denetlendi.

Asıl levhadan önce `deneme-kosesi` dosyalarını kes: bir yan, bir taban ve bir arkadan oluşan küçük köşe, yuvanın sıkılığını ve vidanın oturuşunu gösterir.

Yuva dar ya da bol çıktıysa nedeni çoğu zaman frezenin çapıdır: 9,5 mm'ye bilenmiş freze 18,3 mm yerine 17,8 mm yuva açar ve panel girmez. Yuvanın genişliğini ölçüp Üretim ekranındaki **Freze çapı ve deneme sonucu** bölümüne yaz; G-code düzelir. Derinlik 3 mm değilse sorun Z sıfırındadır.

## Hesabın durumu

`research/duz-kanal` klasöründe geometri ve dayanım modeli var. Sonuçlar hesaptır; vida çekme ve asılı yük testi yapılmadı. Çalıştırmak için `numpy`, `shapely` ve `manifold3d` gerekir.
