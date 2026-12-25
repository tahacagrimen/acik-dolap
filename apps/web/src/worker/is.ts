import { cev } from '@acik-dolap/dil';
import { bandList, bundle, cutList, cutMinutes, sheetSvg, shopRows, single, zip, type CamOptions, type ShopRow, type Single, type Table } from '@acik-dolap/exporters';
import { weight } from '@acik-dolap/engine';
import { loadKernel } from '@acik-dolap/geometry';
import type { SheetSize } from '@acik-dolap/nesting';
import { produce, type Offcut, type Problem, type Project } from '@acik-dolap/planner';
import bold from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url';
import regular from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';
import wasm from 'manifold-3d/manifold.wasm?url';

export interface Summary { stocks: { key: string; name: string; t: number; yield: number; sheets: { svg: string; w: number; h: number; own: boolean; left: [number, number][] }[]; finish: string; unplaced: string[] }[]; tables: { cut: Table; band: Table }; shop: ShopRow[]; minutes: number; problems: Problem[]; pieces: number; shapes: number; screws: number; kg: number }
interface Common { id: number; project: Project; sheet: SheetSize; cam: CamOptions; /** yalnız bu dolaplar */ only?: string[]; /** etiketteki QR'ın açtığı site */ site: string; /** elde kalan levha parçaları */ own: Offcut[] }
export type Request = Common & ({ kind: 'ozet' } | { kind: 'paket' } | { kind: 'dosya'; file: Single });
export type Reply = { id: number; kind: 'ozet'; summary: Summary } | { id: number; kind: 'adim'; name: string } | { id: number; kind: 'paket'; zip: Uint8Array<ArrayBuffer>; files: number } | { id: number; kind: 'dosya'; name: string; type: string; data: Uint8Array<ArrayBuffer> } | { id: number; kind: 'hata'; text: string };
const post = (r: Reply, t: Transferable[] = []) => (self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void }).postMessage(r, t);
const bytes = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(cev('Yazı tipi yüklenemedi.')); return new Uint8Array(await r.arrayBuffer()); };
/** Tek bir isteği yapar, yanıtları sayfaya gönderir */
export async function calis(q: Request) {
  try {
    if (q.kind === 'ozet') {
      const r = produce(q.project, q.sheet, q.only, q.own);
      return post({ id: q.id, kind: 'ozet', summary: { stocks: r.stocks.map((s) => ({ key: s.key, name: s.name, t: s.t, yield: s.result.yield, finish: s.finish, sheets: s.result.sizes.map((z, i) => ({ svg: sheetSvg(r, s, i), w: z.w, h: z.h, own: z.own !== undefined, left: s.result.left[i]!.map((v): [number, number] => [Math.floor(v.w), Math.floor(v.h)]) })), unplaced: s.result.unplaced.map((u) => r.pieces.get(u)!.label) })), tables: { cut: cutList(r), band: bandList(r) }, shop: shopRows(r), minutes: cutMinutes(r, q.cam), problems: r.problems, pieces: r.pieces.size, shapes: r.shapes.length, screws: r.cabinets.reduce((a, c) => a + c.cabinet.screws.length, 0), kg: r.cabinets.reduce((a, c) => a + weight(c.cabinet), 0) } });
    }
    const [a, b] = await Promise.all([bytes(regular), bytes(bold)]), o = { fonts: { regular: a, bold: b }, sheet: q.sheet, dialects: [q.cam.dialect], cam: q.cam, site: q.site, own: q.own, ...(q.only ? { only: q.only } : {}) };
    if (q.kind === 'dosya') { const d = await single(q.file, q.project, o), data = d.data as Uint8Array<ArrayBuffer>; return post({ id: q.id, kind: 'dosya', name: d.name, type: d.type, data }, [data.buffer]); }
    const f = await bundle(q.project, { ...o, kernel: await loadKernel(wasm), onStep: (name) => post({ id: q.id, kind: 'adim', name }) }), z = zip(f) as Uint8Array<ArrayBuffer>;
    post({ id: q.id, kind: 'paket', zip: z, files: f.size }, [z.buffer]);
  } catch (e) { post({ id: q.id, kind: 'hata', text: e instanceof Error ? e.message : String(e) }); }
}
