import { createContext, useContext, type ReactNode } from 'react';
import pkg from '../package.json';
import { Mark } from '../src/ui/icons.tsx';

export const REPO = 'https://github.com/tahacagrimen/acik-dolap', VERSION = pkg.version.replace(/\.0$/, '');
/** Bulunulan sayfadan sitenin köküne giden yol: './', '../' ya da 404 sayfasında tam yol */
export const Root = createContext('../');
export const A = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => { const r = useContext(Root), out = /^https?:/.test(to); return <a {...(className ? { className } : {})} href={out ? to : r + to} {...(out ? { rel: 'noreferrer' } : {})}>{children}</a>; };
/** Metin içinde [yazı](adres) ve **kalın** */
export function Rich({ t }: { t: string }) {
  return <>{t.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/).map((s, i) => { const l = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(s); return l ? <A key={i} to={l[2]!}>{l[1]}</A> : s.startsWith('**') ? <b key={i}>{s.slice(2, -2)}</b> : s; })}</>;
}
export const plain = (t: string) => t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '');

const NAV: [string, string][] = [['katalog/', 'Katalog'], ['rehber/', 'Rehber'], ['sss/', 'Sorular']];
export function Header({ here }: { here: string }) {
  const links = NAV.map(([to, n]) => <A key={to} to={to} {...(here === to ? { className: 'burada' } : {})}>{n}</A>);
  return <header className="tepe"><div><A to="" className="marka"><Mark /><span>Açık Dolap</span></A><nav aria-label="Site">{links}</nav><A to="projeler/" className={here === 'projeler/' ? 'dugme burada' : 'dugme'}>Projelerim</A><details className="telefon"><summary aria-label="Menü"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></summary><div>{links}<A to="yenilikler/">Yenilikler</A></div></details></div></header>;
}
export function Footer() {
  return (
    <footer className="dip-not"><div>
      <div className="kunye"><A to="" className="marka"><Mark /><span>Açık Dolap</span></A><p>Ücretsiz ve açık kaynak mutfak planlayıcı. Sürüm {VERSION}.</p></div>
      <nav aria-label="Uygulama"><b>Uygulama</b><A to="projeler/">Projelerim</A><A to="projeler/#yeni">Yeni mutfak</A><A to="projeler/#hazir">Hazır mutfaklar</A><A to="katalog/">Katalog</A></nav>
      <nav aria-label="Yardım"><b>Yardım</b><A to="rehber/">Kesimden kuruluma rehber</A><A to="sss/">Sık sorulan sorular</A><A to={`${REPO}/issues`}>Sorun bildir</A></nav>
      <nav aria-label="Proje"><b>Proje</b><A to="yenilikler/">Yenilikler</A><A to={REPO}>Kaynak kod</A><A to="gizlilik/">Gizlilik ve koşullar</A><A to={`${REPO}/blob/main/LICENSE`}>Lisans (AGPL-3.0)</A></nav>
    </div></footer>
  );
}
export interface Page { title: string; desc: string; body: ReactNode; /** sayfanın betiği */ script?: string; css?: string; /** üst ve alt çubuk yok: planlayıcı */ bare?: boolean; head?: ReactNode; className?: string; /** arama motorlarına kapalı */ hidden?: boolean }
export function Html({ page: p, here, root, site }: { page: Page; here: string; root: string; site: string }) {
  const lost = here === '404', file = (f: string) => (lost ? `${root}${f}` : `/${f}`);
  return (
    <html lang="tr">
      <head>
        <meta charSet="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" /><title>{p.title}</title><meta name="description" content={p.desc} />{p.hidden && <meta name="robots" content="noindex" />}<meta name="theme-color" content="#1f3fd8" />
        <link rel="icon" href={file('ikon.svg')} type="image/svg+xml" />{!lost && <><link rel="apple-touch-icon" href="/ikon-elma.png" /><link rel="manifest" href="/manifest.json" /></>}
        {!p.hidden && <><link rel="canonical" href={site + here} /><meta property="og:type" content="website" /><meta property="og:locale" content="tr_TR" /><meta property="og:site_name" content="Açık Dolap" /><meta property="og:title" content={p.title} /><meta property="og:description" content={p.desc} /><meta property="og:url" content={site + here} /><meta property="og:image" content={`${site}img/paylasim.jpg`} /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="Açık Dolap’ta tasarlanmış, adaçayı kapaklı L mutfak" /><meta name="twitter:card" content="summary_large_image" /></>}
        {p.head}{p.css && <link rel="stylesheet" href={p.css} />}{p.script && <script type="module" src={p.script} />}
      </head>
      <body {...(p.className ? { className: p.className } : {})}><Root value={root}>{p.bare ? p.body : <><a className="atla" href="#icerik">İçeriğe geç</a><Header here={here} />{p.body}<Footer /></>}</Root></body>
    </html>
  );
}
