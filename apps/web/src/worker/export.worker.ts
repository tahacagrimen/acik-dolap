import { bandList, bundle, cutList, sheetSvg, shopping, zip, type Dialect, type Table } from '@acik-dolap/exporters';
import { weight } from '@acik-dolap/engine';
import { loadKernel } from '@acik-dolap/geometry';
import type { SheetSize } from '@acik-dolap/nesting';
import { produce, type Problem, type Project } from '@acik-dolap/planner';
import bold from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url';
import regular from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url';
import wasm from 'manifold-3d/manifold.wasm?url';

export interface Summary { stocks: { key: string; name: string; t: number; yield: number; sheets: string[]; unplaced: string[] }[]; tables: { cut: Table; band: Table; shop: Table }; problems: Problem[]; pieces: number; shapes: number; screws: number; kg: number }
export type Request = { id: number; kind: 'ozet'; project: Project; sheet: SheetSize } | { id: number; kind: 'paket'; project: Project; sheet: SheetSize; dialects: Dialect[] };
export type Reply = { id: number; kind: 'ozet'; summary: Summary } | { id: number; kind: 'adim'; name: string } | { id: number; kind: 'paket'; zip: Uint8Array<ArrayBuffer>; files: number } | { id: number; kind: 'hata'; text: string };
const post = (r: Reply, t: Transferable[] = []) => (self as unknown as { postMessage: (m: unknown, t: Transferable[]) => void }).postMessage(r, t);
const bytes = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error('Yazı tipi yüklenemedi.'); return new Uint8Array(await r.arrayBuffer()); };
self.onmessage = async ({ data: q }: MessageEvent<Request>) => {
  try {
    if (q.kind === 'ozet') {
      const r = produce(q.project, q.sheet);
      return post({ id: q.id, kind: 'ozet', summary: { stocks: r.stocks.map((s) => ({ key: s.key, name: s.name, t: s.t, yield: s.result.yield, sheets: s.result.sheets.map((_, i) => sheetSvg(r, s, i)), unplaced: s.result.unplaced.map((u) => r.pieces.get(u)!.label) })), tables: { cut: cutList(r), band: bandList(r), shop: shopping(r) }, problems: r.problems, pieces: r.pieces.size, shapes: r.shapes.length, screws: r.cabinets.reduce((a, c) => a + c.cabinet.screws.length, 0), kg: r.cabinets.reduce((a, c) => a + weight(c.cabinet), 0) } });
    }
    const [kernel, a, b] = await Promise.all([loadKernel(wasm), bytes(regular), bytes(bold)]), f = await bundle(q.project, { kernel, fonts: { regular: a, bold: b }, sheet: q.sheet, dialects: q.dialects, onStep: (name) => post({ id: q.id, kind: 'adim', name }) }), z = zip(f) as Uint8Array<ArrayBuffer>;
    post({ id: q.id, kind: 'paket', zip: z, files: f.size }, [z.buffer]);
  } catch (e) { post({ id: q.id, kind: 'hata', text: e instanceof Error ? e.message : String(e) }); }
};
