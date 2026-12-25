import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Ana } from './ana.tsx';
import { Html, plain, type Page } from './kabuk.tsx';
import { Katalog } from './katalog.tsx';
import { Gizlilik, Kayip, Sss, Yenilikler } from './metinler.tsx';
import { Rehber } from './rehber.tsx';
import { SORULAR } from './sorular.ts';

const SITE = '/src/site.ts', CSS = '/site/site.css', ld = (o: object) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c') }} />;
const pages: Record<string, (site: string) => Page> = {
  '': (site) => ({ title: 'Açık Dolap: ücretsiz mutfak planlayıcı ve CNC kesim dosyası', desc: 'Mutfağını tarayıcıda 3D tasarla. CNC çizimleri, kesim listesi ve montaj kılavuzu kendiliğinden hazırlansın. Ücretsiz, açık kaynak, üyelik yok.', body: <Ana />, css: CSS, script: '/src/site/ana.ts', head: <><script src="/yonlendir.js" />{ld({ '@type': 'WebApplication', name: 'Açık Dolap', url: site, applicationCategory: 'DesignApplication', operatingSystem: 'Web', inLanguage: 'tr', offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' }, license: 'https://www.gnu.org/licenses/agpl-3.0.html' })}</> }),
  'projeler/': () => ({ title: 'Projelerim - Açık Dolap', desc: 'Mutfak projelerini gör, kaldığın yerden devam et, yenisini başlat ya da hazır bir mutfaktan yola çık.', body: <main id="icerik"><div id="projeler" className="proje-kok"><noscript>Projeler sayfası için tarayıcında JavaScript açık olmalı.</noscript></div></main>, css: CSS, script: '/src/projeler.tsx' }),
  'planla/': () => ({ title: 'Mutfak planlayıcı - Açık Dolap', desc: 'Dolapları sürükle bırak, odanı çiz, CNC dosyanı indir.', body: <div id="kok"><noscript>Planlayıcı için tarayıcında JavaScript açık olmalı.</noscript></div>, bare: true, hidden: true, script: '/src/main.tsx' }),
  'katalog/': () => ({ title: 'Katalog: dolaplar, kapak modelleri ve renkler - Açık Dolap', desc: 'Yirmi hazır mutfak dolabı modülü, on iki kapak modeli ve bütün renkler, ölçüleriyle.', body: <Katalog />, css: CSS, script: SITE }),
  'rehber/': () => ({ title: 'Rehber: ölçüden kuruluma mutfak dolabı yapmak - Açık Dolap', desc: 'Oda nasıl ölçülür, levha nasıl alınır, deneme köşesi neden kesilir, dolap nasıl kurulur ve asılır.', body: <Rehber />, css: CSS, script: SITE }),
  'sss/': () => ({ title: 'Sık sorulan sorular - Açık Dolap', desc: 'Projeler nerede durur, hangi CNC ile çalışır, hangi levha kullanılır, dolaplar nasıl birleşir.', body: <Sss />, css: CSS, script: SITE, head: ld({ '@type': 'FAQPage', inLanguage: 'tr', mainEntity: SORULAR.flatMap((g) => g.list).map((s) => ({ '@type': 'Question', name: s.q, acceptedAnswer: { '@type': 'Answer', text: plain(s.a).replace(/\n/g, ' ') } })) }) }),
  'yenilikler/': () => ({ title: 'Yenilikler - Açık Dolap', desc: 'Her sürümde neler değişti.', body: <Yenilikler />, css: CSS, script: SITE }),
  'gizlilik/': () => ({ title: 'Gizlilik ve koşullar - Açık Dolap', desc: 'Tasarımın tarayıcında kalır. Hesap, çerez ve izleme yok.', body: <Gizlilik />, css: CSS, script: SITE }),
  // 404 herhangi bir derinlikteki adreste açılır: biçimi içindedir, bağlantıları tam yoldur
  '404': () => ({ title: 'Bu sayfa yok - Açık Dolap', desc: 'Aradığın sayfa bulunamadı.', body: <Kayip />, hidden: true, head: <style dangerouslySetInnerHTML={{ __html: readFileSync(new URL('./kabuk.css', import.meta.url), 'utf8') }} /> }),
};
/** key: '' kök, 'sss/' alt sayfa, '404'. Burada olmayan sayfa olduğu gibi kalır. */
export function render(key: string, site: string, lostRoot: string): string | undefined {
  const page = pages[key]?.(site); if (!page) return undefined;
  return `<!doctype html>\n${renderToStaticMarkup(createElement(Html, { page, here: key, root: key === '' ? './' : key === '404' ? lostRoot : '../', site }))}\n`;
}
