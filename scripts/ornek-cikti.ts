/** Örnek mutfağın bütün üretim dosyalarını ./ornek-cikti içine yazar: npm run ornek */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { loadKernel } from '@acik-dolap/geometry';
import { bundle } from '@acik-dolap/exporters';
import { sampleProject } from '@acik-dolap/planner';
const req = createRequire(import.meta.url), font = (n: string) => new Uint8Array(readFileSync(req.resolve(`dejavu-fonts-ttf/ttf/${n}.ttf`)));
const files = await bundle(sampleProject(), { kernel: await loadKernel(), fonts: { regular: font('DejaVuSans'), bold: font('DejaVuSans-Bold') }, dialects: ['grbl', 'mach3'] });
rmSync('ornek-cikti', { recursive: true, force: true });
for (const [n, d] of files) { const p = join('ornek-cikti', n); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, d); }
console.log(`${files.size} dosya: ornek-cikti/`);
