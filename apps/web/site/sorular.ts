import { cev } from '@acik-dolap/dil';
/** Sık sorulan sorular. Yanıtta [yazı](adres) ve **kalın** kullanılabilir; paragraflar \n ile ayrılır. id kalıcıdır: bağlantı verilmiş olabilir. */
export interface Soru { id: string; q: string; a: string }
const REPO = 'https://github.com/tahacagrimen/acik-dolap';
export const SORULAR: { id: string; name: string; list: Soru[] }[] = [
  { id: 'baslarken', name: cev('Başlarken'), list: [
    { id: 'ucret', q: cev('Gerçekten ücretsiz mi?'), a: cev('Evet. Üyelik, deneme süresi, filigran ya da ücretli sürüm yok. Kaynak kodu da açık; istersen kendi sunucunda çalıştırabilirsin.') },
    { id: 'kimler', q: cev('Kimler için?'), a: cev('Kendi mutfağını yapmak isteyenler, küçük atölyeler ve CNC’si olup dolap işine girenler için. Marangozluk bilmen gerekmez ama ölçü almayı ve matkap kullanmayı bilmelisin.') },
    { id: 'cncsiz', q: cev('CNC’m yok, yine de işime yarar mı?'), a: cev('Yarar. Üretim ekranındaki **atölye paketini** indirip bir CNC atölyesine gönder. İçinde çizimler, kesim ve bant listesi, deneme köşesi ve atölyenin okuyacağı bir not var. Fiyatların ve oda planın pakete girmez.') },
    { id: 'telefon', q: cev('Telefonda çalışır mı?'), a: cev('Çalışır. Dolapları parmağını basılı tutup sürüklersin. Uzun bir tasarım için bilgisayar daha rahat; telefon en çok kurulum sırasında işe yarar, etiketteki kodu okutunca o dolabın kurulumu açılır.') },
    { id: 'dil', q: cev('Hangi dillerde kullanabilirim?'), a: cev('Türkçe, İngilizce, Almanca, Fransızca, İspanyolca ve İtalyanca. Dili sayfanın üstünden ya da planlayıcının menüsünden seçersin.\nPDF’ler, listeler, etiketler ve DXF katman adları da o dilde hazırlanır. Dili değiştirmek projelerine ve ölçülere dokunmaz.') },
    { id: 'internetsiz', q: cev('İnternet olmadan kullanabilir miyim?'), a: cev('Planlayıcıyı ya da Projelerim sayfasını bir kez açtıktan sonra evet. Tarayıcının menüsünden “uygulamayı yükle” ya da “ana ekrana ekle” dersen telefona ve bilgisayara uygulama gibi kurulur.') },
    { id: 'oda-disi', q: cev('Mutfaktan başka dolap yapabilir miyim?'), a: cev('Modüller mutfak ölçülerine göre hazırlandı, ama genişliği, yüksekliği ve derinliği değiştirebilirsin. Banyo, çamaşır odası ve kiler için de kullanılabilir. Giysi dolabı modülü yok.') },
  ] },
  { id: 'veriler', name: cev('Projeler ve verilerin'), list: [
    { id: 'nerede', q: cev('Projelerim nerede saklanıyor?'), a: cev('Yalnız kullandığın tarayıcıda. Sunucuya gönderilmez, bu yüzden başka bir cihazda ya da başka bir tarayıcıda görünmez.\nTarayıcı verilerini silersen projeler de silinir. Safari, uzun süre açmadığın sitelerin verisini kendiliğinden de silebilir. Önemli projeyi dosyaya kaydet ya da [Projelerim](projeler/) sayfasından **Hepsini yedekle** de.') },
    { id: 'baska-cihaz', q: cev('Projemi başka bir cihaza nasıl taşırım?'), a: cev('Üç yolu var: paylaşım bağlantısını kopyalayıp öbür cihazda aç, projeyi dosyaya kaydedip orada “Dosyadan aç” de, ya da bütün projeler için yedek dosyasını kullan.') },
    { id: 'paylasim', q: cev('Paylaşım bağlantısı güvenli mi?'), a: cev('Tasarım bağlantının içinde taşınır, bir yere yüklenmez. Bağlantıyı alan herkes tasarımın kopyasını açabilir; seninkini değiştiremez. Yazdığın fiyatlar bağlantıya konmaz.') },
    { id: 'silinen', q: cev('Yanlışlıkla sildiğim projeyi geri alabilir miyim?'), a: cev('Evet. Silinen proje 30 gün boyunca Projelerim sayfasının altındaki **Silinenler** bölümünde durur.') },
    { id: 'kopya', q: cev('Aynı projeyi iki sekmede açarsam ne olur?'), a: cev('Bir sekmede yaptığın değişiklik ötekine de gelir. Biri ötekinin üstüne eski hâlini yazmaz.') },
    { id: 'sunucu', q: cev('Siteyi kendi sunucumda çalıştırabilir miyim?'), a: cev('Evet. Veritabanı ya da arka uç gerekmez, derlenmiş klasörü herhangi bir sunucuya koyman yeter. Docker dosyası da hazır. Adımlar [kaynak kodun sayfasında]({REPO}#çalıştır).', { REPO }) },
  ] },
  { id: 'tasarim', name: cev('Tasarım'), list: [
    { id: 'oda-bicimi', q: cev('Odam dikdörtgen değil. Çizebilir miyim?'), a: cev('Evet. Köşelere tıklayarak odayı istediğin biçimde çizersin; eğik duvar, girinti ve kolon olur. Duvarı ve köşeyi sonradan tutup çekebilir, ölçünün üstüne tıklayıp tam değeri yazabilirsin. Eğimli tavan henüz yok.') },
    { id: 'olculer', q: cev('Dolapların ölçüsünü değiştirebilir miyim?'), a: cev('Evet. Hazır genişliklere bağlı değilsin, milimetre yazabilirsin. Alt ve üst dolap 300 mm’den, boy dolabı 400 mm’den başlar. Ölçü sınırın dışına çıkarsa uygulama söyler.') },
    { id: 'tesisat', q: cev('Dolabın arkasındaki su, gider ve priz ne olacak?'), a: cev('Çıkışların yerini duvara koy. Önüne gelen dolabın arkalığında yeri kendiliğinden açılır ve CNC dosyasına girer; raf ve çekmece ona göre kısalır. Kolonun ya da borunun önündeki alt dolabın gövdesi sığ kesilir, önü sırada kalır.') },
    { id: 'kose', q: cev('Köşe dolabı var mı?'), a: cev('Kör köşe dolabı var, altta ve üstte. L biçimli köşe dolabı ve döner raf henüz yok.') },
    { id: 'kapaklar', q: cev('Hangi kapak modelleri var?'), a: cev('On iki model: düz, çizgili, dört çeşit çerçeveli, dört çeşit oluklu, camlı ve kayıtlı cam. Hepsini [katalogda](katalog/#kapaklar) görebilirsin. Desenli kapak ham MDF’den kesilip boyanır.') },
    { id: 'kalkar', q: cev('Yukarı açılan kapak var mı?'), a: cev('Var. **Kalkar kapaklı üst dolabı** sürükleyip bırak ya da üst dolabın veya boy dolabının en üst bölmesinde menteşeyi “Üstte” seç. Menteşe delikleri CNC dosyasına girer.\nAmortisörü, satın alma listesinde yazan kapak ağırlığına ve yüksekliğine göre üreticinin tablosundan seç; yerini kendi şablonuyla işaretlersin.') },
    { id: 'otomatik', q: cev('Mutfağı kendiliğinden kurar mı?'), a: cev('Evet. Oda ölçüsünü ve cihazlarını yaz, tek duvar, L ya da U yerleşimi seç. Uygulama dolapları dizer, sen istediğini değiştirirsin.') },
  ] },
  { id: 'uretim', name: cev('Kesim ve dosyalar'), list: [
    { id: 'denendi-mi', q: cev('Dosyalar gerçek makinede denendi mi?'), a: cev('Henüz hayır. Ölçüler, birleşim, kurulum hareketi ve G-code yazılımla denetleniyor; gerçek bir kesim ve yük testi yapılmadı. Bu yüzden programı önce havada çalıştır, sonra [deneme köşesini](rehber/#deneme) kes.\nKesersen sonucunu [bize yaz]({REPO}/issues): projeye en çok bu yardım eder.', { REPO }) },
    { id: 'makine', q: cev('Hangi makinelerle uyumlu?'), a: cev('G-code GRBL, Mach3 ve LinuxCNC için hazırlanır. Başka bir makine ya da kendi CAM programın için DXF dosyalarını kullan; katman adı takımı ve derinliği söyler.') },
    { id: 'takim', q: cev('Hangi takımlar gerekiyor?'), a: cev('Üç takım: Ø10 ve Ø4 parmak freze, Ø3 matkap. Bütün işler 3 eksende, düz çizgilerle yapılır. Bilenmiş ya da 8 mm frezen varsa gerçek çapını yaz, G-code ona göre düzelir.') },
    { id: 'cevirme', q: cev('Levhayı çevirmem gerekir mi?'), a: cev('Gövde, çekmece, düz ve camlı kapak tek yüzden işlenir. Yalnız desenli kapak kesildikten sonra çevrilir ve dış yüzü ayrı bir programla işlenir.') },
    { id: 'levha', q: cev('Hangi levhayı kullanabilirim?'), a: cev('Hesaplar 18 mm MDF ve MDFLAM’a göre. Suntalam ve kontrplakta geometri aynı, ama vida tutuşu ve kalınlık değişir; önce deneme parçası kes. Gövde levhası 17 ile 18,6 mm arasında olmalı. Levhayı kumpasla ölçüp değeri Stil bölümüne yaz.') },
    { id: 'artan', q: cev('Elimde önceki işten kalan parçalar var. Kullanır mı?'), a: cev('Evet. Üretim ekranında parçaların ölçüsünü yaz; yerleştirme önce onları doldurur, sonra yeni levhaya geçer. Bu işten ne artacağını da söyler.') },
    { id: 'fiyat', q: cev('Maliyeti hesaplar mı?'), a: cev('Hazır fiyat vermez, çünkü her yerde başka. Satın alma listesine kendi bulduğun birim fiyatları yazarsan toplamı çıkarır.') },
  ] },
  { id: 'kurulum', name: cev('Birleşim ve kurulum'), list: [
    { id: 'birlesim', q: cev('Dolaplar nasıl birleşiyor?'), a: cev('Panel, yan paneldeki 3 mm yuvaya girer. 4×30 vida, panelin iç yüzündeki düz kanala yatar ve sıkılır. Minifix, kavela ve tutkal yok. Bütün gövdeler ve çekmeceler aynı yöntemle kurulur.') },
    { id: 'gorunur-mu', q: cev('Vidalar ve delikler dışarıdan görünür mü?'), a: cev('Hayır. Birleşimin delik ve kanalları dolabın içinde kalır. Kapağın önünde yalnız kulp deliği olur; kulpsuz seçersen o da olmaz.') },
    { id: 'alet', q: cev('Kurmak için ne gerekiyor?'), a: cev('Dolapları kurmak için bir yıldız tornavida yeter; ucu en az 90 mm olsun. Duvara asmak için matkap, su terazisi ve ikinci bir kişi de gerekir.') },
    { id: 'uzun-vida', q: cev('30 mm’den uzun vida kullanabilir miyim?'), a: cev('Hayır. Daha uzun vida yan panelin dış yüzünü patlatır.') },
    { id: 'yuk', q: cev('Üst dolap ne kadar yük taşır?'), a: cev('Hesaplanan ilk hedef 60 kg, ama yük testi yapılmadı. Asmadan önce kendi levhanla ve vidanla dene, duvarına uygun dübel kullan. Boy dolabını duvara mutlaka sabitle.') },
    { id: 'qr', q: cev('Etiketteki kod ne işe yarıyor?'), a: cev('Telefonla okutunca o dolabın adım adım 3D kurulumu açılır ve elindeki parça işaretlenir. Kodda yalnız o dolabın ölçüsü ve rengi vardır.') },
  ] },
  { id: 'lisans', name: cev('Lisans'), list: [
    { id: 'satis', q: cev('Bununla ürettiğim dolabı satabilir miyim?'), a: cev('Evet. Ürettiğin dosyalar ve dolaplar senindir.') },
    { id: 'kod', q: cev('Kodu kendi ürünümde kullanabilir miyim?'), a: cev('Kod AGPL-3.0 lisanslıdır. Kullanabilir ve değiştirebilirsin; değiştirdiğin sürümü başkalarına sunarsan onun kaynağını da aynı lisansla paylaşman gerekir. Tam metin: [lisans]({REPO}/blob/main/LICENSE).', { REPO }) },
    { id: 'katki', q: cev('Nasıl katkı verebilirim?'), a: cev('Hata bildir, ölçü düzelt ya da kod gönder: [katkı rehberi]({REPO}/blob/main/CONTRIBUTING.md). En değerli katkı, gerçek bir kesimin fotoğrafı ve ölçüleri.', { REPO }) },
  ] },
];
