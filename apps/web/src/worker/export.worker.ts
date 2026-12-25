import type { Paket } from '@acik-dolap/dil';
import type { Request } from './is.ts';
export type { Reply, Request, Summary } from './is.ts';
/** İlk ileti sayfanın dilidir. Metinler modüller yüklenirken okunduğu için asıl iş ancak sözlük yerine konunca yüklenir. */
export type Ilk = { dil: Paket | undefined };
let is: Promise<typeof import('./is.ts')> | undefined;
self.onmessage = async ({ data: q }: MessageEvent<Ilk | Request>) => {
  if ('dil' in q) { (globalThis as { __acikDolapDil?: Paket }).__acikDolapDil = q.dil; is = import('./is.ts'); return; }
  await (await (is ??= import('./is.ts'))).calis(q);
};
