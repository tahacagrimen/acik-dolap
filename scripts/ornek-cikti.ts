/** Örnek mutfağın bütün üretim dosyalarını ./ornek-cikti içine yazar: npm run ornek. desenli/ aynı mutfağın çerçeveli ve camlı kapaklı, arkasından boru geçen hali. modeller/ her kapak modelinden bir alt dolap, bir çekmeceli ve bir üst dolap */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { loadKernel } from '@acik-dolap/geometry';
import { bundle } from '@acik-dolap/exporters';
import { DOOR_NAMES, type DoorModel } from '@acik-dolap/engine';
import { canGlaze, emptyProject, newItem, rectangle, sampleProject } from '@acik-dolap/planner';
const req = createRequire(import.meta.url), font = (n: string) => new Uint8Array(readFileSync(req.resolve(`dejavu-fonts-ttf/ttf/${n}.ttf`)));
const patterned = sampleProject(), base = patterned.items.find((i) => i.spec.type === 'base1' && i.spec.W > 500)!; patterned.style.door = 'shaker'; for (const i of patterned.items) if (i.spec.mount === 'wall' && canGlaze(i.spec)) i.spec.door = 'glass';
const mid = base.x + base.spec.W / 2; patterned.items = patterned.items.filter((i) => i.spec.mount !== 'wall' || i.wall !== base.wall || i.x > mid + 60 || i.x + i.spec.W < mid - 60);
patterned.room.columns.push({ id: 'boru', x: patterned.room.pts[1]![0] - 110, y: patterned.room.pts[1]![1] - mid - 55, w: 110, d: 110, round: true });
const models = emptyProject(); models.name = 'Kapak modelleri'; models.room.pts = rectangle(8200, 5000);
(Object.keys(DOOR_NAMES) as DoorModel[]).forEach((m, i) => { const at = [newItem(models, 'base1', i < 6 ? 0 : 2, 360 + (i % 6) * 1210, `a${i}`), newItem(models, 'drawer', i < 6 ? 0 : 2, 965 + (i % 6) * 1210, `b${i}`), newItem(models, 'wall', i < 6 ? 0 : 2, 360 + (i % 6) * 1210, `c${i}`)]; for (const q of at) { q.spec.door = m; models.items.push(q); } });
const o = { kernel: await loadKernel(), fonts: { regular: font('DejaVuSans'), bold: font('DejaVuSans-Bold') }, dialects: ['grbl', 'mach3'] as ('grbl' | 'mach3')[] }, files = await bundle(sampleProject(), o); for (const [n, d] of await bundle(patterned, { ...o, dialects: ['grbl'] })) files.set(`desenli/${n}`, d);
for (const [n, d] of await bundle(models, { ...o, dialects: ['grbl'] })) files.set(`modeller/${n}`, d);
rmSync('ornek-cikti', { recursive: true, force: true });
for (const [n, d] of files) { const p = join('ornek-cikti', n); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, d); }
console.log(`${files.size} dosya: ornek-cikti/`);
