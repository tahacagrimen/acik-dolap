import { klasor } from '@acik-dolap/dil';
import { parseProject, type Project } from '@acik-dolap/planner';
import { PUBLIC_SITE } from '@acik-dolap/exporters/kurulum';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { rootOf } from './route.ts';
/** Etiketteki QR'ın açacağı adres. Kendi bilgisayarında çalışan sürümde herkesin açabildiği siteyi gösterir. */
export const site = () => (/^(localhost|127\.|10\.|192\.168\.|\[|.*\.local$)/.test(location.hostname) ? PUBLIC_SITE + klasor() : rootOf(location.href));
/** Fiyatlar kişiseldir, bağlantıya konmaz. Tasarım bağlantının # bölümünde taşınır; tarayıcı bu bölümü sunucuya göndermez. */
export function linkHash(p: Project): string {
  const b = deflateSync(strToU8(JSON.stringify({ ...p, prices: undefined })), { level: 9 }); let s = ''; for (const c of b) s += String.fromCharCode(c);
  return `#p=${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
export const toLink = (p: Project) => rootOf(location.href) + linkHash(p);
export function fromHash(h: string): Project | undefined {
  const m = /^#p=([\w-]+)$/.exec(h); if (!m || m[1]!.length > 60_000) return undefined;
  const s = atob(m[1]!.replace(/-/g, '+').replace(/_/g, '/')), out = inflateSync(Uint8Array.from(s, (c) => c.charCodeAt(0)), { out: new Uint8Array(1_000_000) });
  return parseProject(JSON.parse(strFromU8(out)));
}
