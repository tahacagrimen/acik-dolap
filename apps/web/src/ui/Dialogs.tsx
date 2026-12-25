import { adres, cev } from '@acik-dolap/dil';
import { addAll, readFile } from '../library.ts';
import { useStore } from '../store.ts';
import { Modal } from './Modal.tsx';

/** Tek proje açılır; yedek dosyasındaki projelerin hepsi eklenir ve proje listesine gidilir */
export function FileInput({ input }: { input: React.RefObject<HTMLInputElement | null> }) {
  const { begin, say } = useStore.getState();
  return <input ref={input} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { const { projects } = readFile(await f.text()); if (projects.length > 1) { if (addAll(projects).length) location.assign('../projeler/'); else say(cev('Tarayıcı projeleri kaydedemedi. Depolama dolu olabilir.')); return; } begin(projects[0]!); say(cev('{name} ayrı bir proje olarak açıldı.', { name: f.name })); } catch (x) { say((x as Error).message); } }} />;
}

const KEYS = [[cev('Ctrl Z / Ctrl Y'), cev('Geri al, yinele')], ['← ↑ ↓ →', cev('Seçili dolabı 10 mm kaydır. Shift ile 100 mm')], ['R', cev('Kapağı ya da kapıyı öteki yana aç, adayı döndür')], [cev('Shift + tık'), cev('Birden çok dolap seç. Planda boş yerden Shift ile çekince alan seçilir')], [cev('Ctrl A'), cev('Bütün dolapları seç')], [cev('Alt'), cev('Sürüklerken yapışmayı kapatır')], [cev('Ctrl D'), cev('Kopyala')], ['Delete', cev('Sil')], ['W A S D', cev('3D’de ileri, sola, geri, sağa yürü. Shift ile hızlı')], ['Q / E', cev('3D’de yukarı çık, aşağı in')], ['P / 3', cev('Plan ve 3D arasında geç')], [cev('Esc'), cev('Sürüklemeyi ya da çizimi bırak, seçimi kaldır')]] as const, REPO = 'https://github.com/tahacagrimen/acik-dolap';
export function HelpDialog() {
  return (
    <Modal title={cev('Nasıl kullanılır?')} onClose={() => useStore.getState().set({ dialog: undefined })}>
      <ol className="adimlar">
        <li><b>{cev('Odayı çiz.')}</b>{' '}{cev('Oda bölümünde hazır bir biçim seç ya da köşelere tıklayarak kendin çiz. Planda duvarı ve köşeyi tutup çek, ölçünün üstüne tıklayıp tam değeri yaz.')}</li>
        <li><b>{cev('Kapıları, pencereleri ve dolapları sürükle.')}</b>{' '}{cev('Hepsi planda da 3D’de de tutulup taşınır. Dolu sıraya bıraktığın dolaba komşuları yer açar. Alt dolabı duvardan çekersen ada olur. Telefonda önce parmağını basılı tut.')}</li>
        <li><b>{cev('Birkaç dolabı birlikte düzenle.')}</b>{' '}{cev('Shift ile tıkla ya da araç çubuğundaki çoklu seçim düğmesine bas. Seçtiklerin birlikte taşınır, kopyalanır, silinir ve renk değiştirir.')}</li>
        <li><b>{cev('Açık kalan yerleri kapat.')}</b>{' '}{cev('“Boşlukları ve yanları tamamla” dolgu parçalarını ve görünen yan panelleri ekler.')}</li>
        <li><b>{cev('Tesisatı ve kolonu yerine koy.')}</b>{' '}{cev('Oda bölümünden su, gider, priz, gaz, kolon ya da boru sürükle. Arkasındaki dolabın arkalığında yeri açılır, kolonun önündeki alt dolap sığ kesilir. Hepsi CNC dosyasına girer.')}</li>
        <li><b>{cev('Kapak modelini seç.')}</b>{' '}{cev('Stil bölümünde bütün mutfağa, dolabı seçince yalnız ona. Sade, çerçeveli, oluklu ve camlı modeller var; çekmece önü kapağa uyar.')}</li>
        <li><b>{cev('İstersen LED çıtası ekle.')}</b>{' '}{cev('Üst dolabı seçip araç çubuğundaki ışık düğmesine bas; yan yana duran dolapların altına tek çıta gelir.')}</li>
        <li><b>{cev('Levhanı ve aksesuarını gir.')}</b>{' '}{cev('Stil bölümüne levhanın kumpasla ölçtüğün kalınlığını, menteşenin ve rayın ölçüsünü yaz.')}</li>
        <li><b>{cev('Önce deneme köşesini kes.')}</b>{' '}{cev('Üretim ekranından indir, birleşimi elinde gör. Panel yuvaya girmiyorsa ölçtüğün genişliği “Freze çapı ve deneme sonucu” bölümüne yaz, G-code düzelir.')}</li>
        <li><b>{cev('CNC’n yoksa atölyeye gönder.')}</b>{' '}{cev('Üretim ekranındaki atölye paketinde çizimler, listeler ve atölyenin okuyacağı not hazırdır.')}</li>
      </ol>
      <h3>{cev('Klavye')}</h3><dl className="tuslar">{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{t}</dd></div>)}</dl>
      <h3>{cev('Verilerin')}</h3><p>{cev('Tasarımın bu tarayıcıdan çıkmaz. Üyelik, reklam ve ölçümleme yoktur. Paylaşım bağlantısı tasarımı kendi içinde taşır.')}</p>
      <p><a href={`../${adres('rehber')}`}>{cev('Kesimden kuruluma rehber')}</a>, <a href={`../${adres('sss')}`}>{cev('sık sorulan sorular')}</a>, <a href={`${REPO}/issues`} target="_blank" rel="noreferrer">{cev('sorun bildir')}</a>, <a href={REPO} target="_blank" rel="noreferrer">{cev('kaynak kod (AGPL-3.0)')}</a></p>
    </Modal>
  );
}
