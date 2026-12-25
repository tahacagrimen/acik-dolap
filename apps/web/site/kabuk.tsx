import { DILLER, DIL_LISTESI, bolge, cev, dil, klasor, type Dil, yol } from '@acik-dolap/dil';
import { createContext, useContext, type ReactNode } from 'react';
import pkg from '../package.json';
import { Mark } from '../src/ui/icons.tsx';

export const REPO = 'https://github.com/tahacagrimen/acik-dolap', VERSION = pkg.version.replace(/\.0$/, '');
/** Bulunulan sayfadan o dilin ana sayfasına giden yol: './', '../' ya da 404 sayfasında tam yol */
export const Root = createContext('../');
export const A = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => { const r = useContext(Root), out = /^https?:/.test(to); return <a {...(className ? { className } : {})} href={out ? to : r + yol(to)} {...(out ? { rel: 'noreferrer' } : {})}>{children}</a>; };
/** Metin içinde [yazı](adres) ve **kalın** */
export function Rich({ t }: { t: string }) {
  return <>{t.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/).map((s, i) => { const l = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(s); return l ? <A key={i} to={l[2]!}>{l[1]}</A> : s.startsWith('**') ? <b key={i}>{s.slice(2, -2)}</b> : s; })}</>;
}
export const plain = (t: string) => t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '');

const NAV: [string, string][] = [['katalog/', cev('Katalog')], ['rehber/', cev('Rehber')], ['sss/', cev('Sorular')]];
/** Aynı sayfanın öbür dillerdeki adresi */
function Diller({ here }: { here: string }) {
  const r = useContext(Root), kok = dil === 'tr' ? r : `${r}../`;
  return <details className="dil"><summary aria-label={cev('Dil: {ad}', { ad: DILLER[dil].ad })}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c-5 5.5-5 12.5 0 18M12 3c5 5.5 5 12.5 0 18" /></svg>{dil.toUpperCase()}</summary><div>{DIL_LISTESI.map((d) => <a key={d} href={kok + klasor(d) + yol(here, d)} data-dil={d} lang={d} hrefLang={d} {...(d === dil ? { 'aria-current': 'true' as const } : {})}>{DILLER[d].ad}</a>)}</div></details>;
}
export function Header({ here }: { here: string }) {
  const links = NAV.map(([to, n]) => <A key={to} to={to} {...(here === to ? { className: 'burada' } : {})}>{n}</A>);
  return <header className="tepe"><div><A to="" className="marka"><Mark /><span>Açık Dolap</span></A><nav aria-label={cev('Site')}>{links}</nav><A to="projeler/" className={here === 'projeler/' ? 'dugme burada' : 'dugme'}>{cev('Projelerim')}</A>{here !== '404' && <Diller here={here} />}<details className="telefon"><summary aria-label={cev('Menü')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></summary><div>{links}<A to="yenilikler/">{cev('Yenilikler')}</A></div></details></div></header>;
}
export function Footer() {
  return (
    <footer className="dip-not"><div>
      <div className="kunye"><A to="" className="marka"><Mark /><span>Açık Dolap</span></A><p>{cev('Ücretsiz ve açık kaynak mutfak planlayıcı. Sürüm {VERSION}.', { VERSION })}</p></div>
      <nav aria-label={cev('Uygulama')}><b>{cev('Uygulama')}</b><A to="projeler/">{cev('Projelerim')}</A><A to="projeler/#yeni">{cev('Yeni mutfak')}</A><A to="projeler/#hazir">{cev('Hazır mutfaklar')}</A><A to="katalog/">{cev('Katalog')}</A></nav>
      <nav aria-label={cev('Yardım')}><b>{cev('Yardım')}</b><A to="rehber/">{cev('Kesimden kuruluma rehber')}</A><A to="sss/">{cev('Sık sorulan sorular')}</A><A to={`${REPO}/issues`}>{cev('Sorun bildir')}</A></nav>
      <nav aria-label={cev('Proje')}><b>{cev('Proje')}</b><A to="yenilikler/">{cev('Yenilikler')}</A><A to={REPO}>{cev('Kaynak kod')}</A><A to="gizlilik/">{cev('Gizlilik ve koşullar')}</A><A to={`${REPO}/blob/main/LICENSE`}>{cev('Lisans (AGPL-3.0)')}</A></nav>
    </div></footer>
  );
}
export interface Page { title: string; desc: string; body: ReactNode; /** sayfanın betiği */ script?: string; css?: string; /** üst ve alt çubuk yok: planlayıcı */ bare?: boolean; head?: ReactNode; className?: string; /** arama motorlarına kapalı */ hidden?: boolean }
export function Html({ page: p, here, root, site }: { page: Page; here: string; root: string; site: string }) {
  const url = (d: Dil) => site + klasor(d) + yol(here, d), lost = here === '404', file = (f: string) => (lost ? `${root}${f}` : `/${f}`);
  return (
    <html lang={dil}>
      <head>
        <meta charSet="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" /><title>{p.title}</title><meta name="description" content={p.desc} />{p.hidden && <meta name="robots" content="noindex" />}<meta name="theme-color" content="#1f3fd8" />
        <link rel="icon" href={file('ikon.svg')} type="image/svg+xml" />{!lost && <><link rel="apple-touch-icon" href="/ikon-elma.png" />{dil === 'tr' && <link rel="manifest" href="/manifest.json" />}</>}
        {!p.hidden && <><link rel="canonical" href={url(dil)} />{DIL_LISTESI.map((d) => <link key={d} rel="alternate" hrefLang={d} href={url(d)} />)}<link rel="alternate" hrefLang="x-default" href={url('en')} /><meta property="og:type" content="website" /><meta property="og:locale" content={bolge.replace('-', '_')} /><meta property="og:site_name" content="Açık Dolap" /><meta property="og:title" content={p.title} /><meta property="og:description" content={p.desc} /><meta property="og:url" content={url(dil)} /><meta property="og:image" content={`${site}img/paylasim.jpg`} /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content={cev('Açık Dolap’ta tasarlanmış, adaçayı kapaklı L mutfak')} /><meta name="twitter:card" content="summary_large_image" /></>}
        {p.head}{p.css && <link rel="stylesheet" href={p.css} />}{p.script && <script type="module" src={p.script} />}
      </head>
      <body {...(p.className ? { className: p.className } : {})}><Root value={root}>{p.bare ? p.body : <><a className="atla" href="#icerik">{cev('İçeriğe geç')}</a><Header here={here} />{p.body}<Footer /></>}</Root></body>
    </html>
  );
}
