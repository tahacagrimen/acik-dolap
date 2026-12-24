import { parseProject, type Project } from '@acik-dolap/planner';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
/** Fiyatlar kişiseldir, bağlantıya konmaz. Tasarım bağlantının # bölümünde taşınır; tarayıcı bu bölümü sunucuya göndermez. */
export function toLink(p: Project): string {
  const b = deflateSync(strToU8(JSON.stringify({ ...p, prices: undefined })), { level: 9 }); let s = ''; for (const c of b) s += String.fromCharCode(c);
  return `${location.origin}${location.pathname}#p=${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
export function fromHash(h: string): Project | undefined {
  const m = /^#p=([\w-]+)$/.exec(h); if (!m || m[1]!.length > 60_000) return undefined;
  const s = atob(m[1]!.replace(/-/g, '+').replace(/_/g, '/')), out = inflateSync(Uint8Array.from(s, (c) => c.charCodeAt(0)), { out: new Uint8Array(1_000_000) });
  return parseProject(JSON.parse(strFromU8(out)));
}
