import { addAll, readFile } from '../library.ts';
import { useStore } from '../store.ts';
import { Modal } from './Modal.tsx';

/** Tek proje açılır; yedek dosyasındaki projelerin hepsi eklenir ve proje listesine gidilir */
export function FileInput({ input }: { input: React.RefObject<HTMLInputElement | null> }) {
  const { begin, say } = useStore.getState();
  return <input ref={input} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const { projects } = readFile(await f.text()); if (projects.length > 1) { if (addAll(projects).length) location.assign('../projeler/'); else say('Tarayıcı projeleri kaydedemedi. Depolama dolu olabilir.'); return; } begin(projects[0]!); say(`${f.name} ayrı bir proje olarak açıldı.`); } catch (x) { say((x as Error).message); } }} />;
}

const KEYS = [['Ctrl Z / Ctrl Y', 'Geri al, yinele'], ['← ↑ ↓ →', 'Seçili dolabı 10 mm kaydır. Shift ile 100 mm'], ['R', 'Kapağı ya da kapıyı öteki yana aç, adayı döndür'], ['Shift + tık', 'Birden çok dolap seç. Planda boş yerden Shift ile çekince alan seçilir'], ['Ctrl A', 'Bütün dolapları seç'], ['Alt', 'Sürüklerken yapışmayı kapatır'], ['Ctrl D', 'Kopyala'], ['Delete', 'Sil'], ['W A S D', '3D’de ileri, sola, geri, sağa yürü. Shift ile hızlı'], ['Q / E', '3D’de yukarı çık, aşağı in'], ['P / 3', 'Plan ve 3D arasında geç'], ['Esc', 'Sürüklemeyi ya da çizimi bırak, seçimi kaldır']] as const, REPO = 'https://github.com/tahacagrimen/acik-dolap';
export function HelpDialog() {
  return (
    <Modal title="Nasıl kullanılır?" onClose={() => useStore.getState().set({ dialog: undefined })}>
      <ol className="adimlar">
        <li><b>Odayı çiz.</b> Oda bölümünde hazır bir biçim seç ya da köşelere tıklayarak kendin çiz. Planda duvarı ve köşeyi tutup çek, ölçünün üstüne tıklayıp tam değeri yaz.</li>
        <li><b>Kapıları, pencereleri ve dolapları sürükle.</b> Hepsi planda da 3D’de de tutulup taşınır. Dolu sıraya bıraktığın dolaba komşuları yer açar. Alt dolabı duvardan çekersen ada olur. Telefonda önce parmağını basılı tut.</li>
        <li><b>Birkaç dolabı birlikte düzenle.</b> Shift ile tıkla ya da araç çubuğundaki çoklu seçim düğmesine bas. Seçtiklerin birlikte taşınır, kopyalanır, silinir ve renk değiştirir.</li>
        <li><b>Açık kalan yerleri kapat.</b> “Boşlukları ve yanları tamamla” dolgu parçalarını ve görünen yan panelleri ekler.</li>
        <li><b>Tesisatı ve kolonu yerine koy.</b> Oda bölümünden su, gider, priz, gaz, kolon ya da boru sürükle. Arkasındaki dolabın arkalığında yeri açılır, kolonun önündeki alt dolap sığ kesilir. Hepsi CNC dosyasına girer.</li>
        <li><b>Kapak modelini seç.</b> Stil bölümünde bütün mutfağa, dolabı seçince yalnız ona. Sade, çerçeveli, oluklu ve camlı modeller var; çekmece önü kapağa uyar.</li>
        <li><b>İstersen LED çıtası ekle.</b> Üst dolabı seçip araç çubuğundaki ışık düğmesine bas; yan yana duran dolapların altına tek çıta gelir.</li>
        <li><b>Levhanı ve aksesuarını gir.</b> Stil bölümüne levhanın kumpasla ölçtüğün kalınlığını, menteşenin ve rayın ölçüsünü yaz.</li>
        <li><b>Önce deneme köşesini kes.</b> Üretim ekranından indir, birleşimi elinde gör. Panel yuvaya girmiyorsa ölçtüğün genişliği “Freze çapı ve deneme sonucu” bölümüne yaz, G-code düzelir.</li>
        <li><b>CNC’n yoksa atölyeye gönder.</b> Üretim ekranındaki atölye paketinde çizimler, listeler ve atölyenin okuyacağı not hazırdır.</li>
      </ol>
      <h3>Klavye</h3><dl className="tuslar">{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{t}</dd></div>)}</dl>
      <h3>Verilerin</h3><p>Tasarımın bu tarayıcıdan çıkmaz. Üyelik, reklam ve ölçümleme yoktur. Paylaşım bağlantısı tasarımı kendi içinde taşır.</p>
      <p><a href="../rehber/">Kesimden kuruluma rehber</a>, <a href="../sss/">sık sorulan sorular</a>, <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">sorun bildir</a>, <a href={REPO} target="_blank" rel="noreferrer">kaynak kod (AGPL-3.0)</a></p>
    </Modal>
  );
}
