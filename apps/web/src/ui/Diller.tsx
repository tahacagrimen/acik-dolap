import { DILLER, DIL_LISTESI, cev, dil } from '@acik-dolap/dil';
import { oteki } from '../dil.ts';
/** Uygulama sayfalarında dil seçimi. Aynı projeyi öbür dilde açar; seçimi dilBagla saklar. */
export const Diller = ({ page }: { page: 'planla' | 'projeler' }) => <nav className="diller" aria-label={cev('Dil')}>{DIL_LISTESI.map((d) => <a key={d} href={oteki(d, page)} data-dil={d} lang={d} hrefLang={d} title={DILLER[d].ad} {...(d === dil ? { 'aria-current': 'true' as const } : {})}><span aria-hidden="true">{d.toUpperCase()}</span><span className="gizli">{DILLER[d].ad}</span></a>)}</nav>;
/** Yer dar olunca: açılan küçük menü */
export const DilMenusu = ({ page }: { page: 'planla' | 'projeler' }) => <details className="menu dil-menusu"><summary aria-label={cev('Dil: {ad}', { ad: DILLER[dil].ad })}>{dil.toUpperCase()}</summary><div>{DIL_LISTESI.map((d) => <a key={d} href={oteki(d, page)} data-dil={d} lang={d} hrefLang={d} {...(d === dil ? { 'aria-current': 'true' as const } : {})}>{DILLER[d].ad}</a>)}</div></details>;
