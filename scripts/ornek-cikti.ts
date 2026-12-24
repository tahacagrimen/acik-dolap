/** Örnek mutfağın bütün üretim dosyalarını ./ornek-cikti içine yazar: npm run ornek. desenli/ aynı mutfağın çerçeveli ve camlı kapaklı, arkasından boru geçen hali */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { loadKernel } from '@acik-dolap/geometry';
import { bundle } from '@acik-dolap/exporters';
import { canGlaze, sampleProject } from '@acik-dolap/planner';
const req = createRequire(import.meta.url), font = (n: string) => new Uint8Array(readFileSync(req.resolve(`dejavu-fonts-ttf/ttf/${n}.ttf`)));
const patterned = sampleProject(), base = patterned.items.find((i) => i.spec.type === 'base1' && i.spec.W > 500)!; patterned.style.door = 'shaker'; for (const i of patterned.items) if (i.spec.mount === 'wall' && canGlaze(i.spec)) i.spec.door = 'glass';
const mid = base.x + base.spec.W / 2; patterned.items = patterned.items.filter((i) => i.spec.mount !== 'wall' || i.wall !== base.wall || i.x > mid + 60 || i.x + i.spec.W < mid - 60);
patterned.room.columns.push({ id: 'boru', x: patterned.room.pts[1]![0] - 110, y: patterned.room.pts[1]![1] - mid - 55, w: 110, d: 110, round: true });
const o = { kernel: await loadKernel(), fonts: { regular: font('DejaVuSans'), bold: font('DejaVuSans-Bold') }, dialects: ['grbl', 'mach3'] as ('grbl' | 'mach3')[] }, files = await bundle(sampleProject(), o); for (const [n, d] of await bundle(patterned, { ...o, dialects: ['grbl'] })) files.set(`desenli/${n}`, d);
rmSync('ornek-cikti', { recursive: true, force: true });
for (const [n, d] of files) { const p = join('ornek-cikti', n); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, d); }
console.log(`${files.size} dosya: ornek-cikti/`);
