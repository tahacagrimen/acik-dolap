/** G-code'u küçük bir yükseklik haritasında çalıştırır: üretilen programın gerçekten istenen parçayı bıraktığını denetlemek için. */
export interface SimResult { z: Float32Array; nx: number; ny: number; cell: number; /** hızlı harekette malzemeye giriş */ crashes: number; min: [number, number, number]; max: [number, number, number]; seconds: number }
export function simulate(files: { text: string; d: number }[], W: number, H: number, cell = 1, map?: Float32Array): SimResult {
  const nx = Math.ceil(W / cell), ny = Math.ceil(H / cell), z = map ?? new Float32Array(nx * ny), min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity]; let crashes = 0, seconds = 0;
  for (const { text, d } of files) {
    const R = d / 2, k = Math.ceil(R / cell) + 1, pos = [0, 0, 50]; let feed = 1000, mode = 0;
    const stamp = (x: number, y: number, h: number, rapid: boolean) => {
      if (h >= 0) return; const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      for (let j = cy - k; j <= cy + k; j++) for (let i = cx - k; i <= cx + k; i++) { if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const dx = (i + 0.5) * cell - x, dy = (j + 0.5) * cell - y; if (dx * dx + dy * dy > R * R) continue; const q = j * nx + i; if (z[q]! > h + 1e-4) { if (rapid) crashes++; z[q] = h; } }
    };
    for (const raw of text.split('\n')) {
      const l = raw.replace(/\([^)]*\)/g, ''), w = new Map([...l.matchAll(/([A-Z])(-?[\d.]+)/g)].map((m) => [m[1]!, Number(m[2])])); const g = w.get('G'); if (g !== undefined) { if (g > 3) continue; mode = g; } if (w.has('F')) feed = w.get('F')!;
      if (!['X', 'Y', 'Z'].some((a) => w.has(a))) continue;
      const to = [w.get('X') ?? pos[0]!, w.get('Y') ?? pos[1]!, w.get('Z') ?? pos[2]!], a = [...pos], arc = mode >= 2, c = [a[0]! + (w.get('I') ?? 0), a[1]! + (w.get('J') ?? 0)], r = Math.hypot(a[0]! - c[0]!, a[1]! - c[1]!), f0 = Math.atan2(a[1]! - c[1]!, a[0]! - c[0]!); let sw = Math.atan2(to[1]! - c[1]!, to[0]! - c[0]!) - f0; if (mode === 3 && sw <= 1e-9) sw += 2 * Math.PI; if (mode === 2 && sw >= -1e-9) sw -= 2 * Math.PI;
      const L = arc ? Math.abs(sw) * r : Math.hypot(to[0]! - a[0]!, to[1]! - a[1]!), len = Math.hypot(L, to[2]! - a[2]!), n = Math.max(1, Math.ceil(len / (cell * 0.5))); seconds += (len / (mode === 0 ? 8000 : feed)) * 60;
      for (let i = 0; i <= n; i++) { const u = i / n, x = arc ? c[0]! + r * Math.cos(f0 + sw * u) : a[0]! + (to[0]! - a[0]!) * u, y = arc ? c[1]! + r * Math.sin(f0 + sw * u) : a[1]! + (to[1]! - a[1]!) * u, h = a[2]! + (to[2]! - a[2]!) * u; stamp(x, y, h, mode === 0); [x, y, h].forEach((v, q) => { min[q] = Math.min(min[q]!, v); max[q] = Math.max(max[q]!, v); }); }
      pos.splice(0, 3, ...to);
    }
  }
  return { z, nx, ny, cell, crashes, min, max, seconds };
}
