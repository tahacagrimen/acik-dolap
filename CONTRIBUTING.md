# Katkı

Hata bildirimi, ölçü düzeltmesi, gerçek kesim sonucu ve kod katkısı memnuniyetle karşılanır. En çok işe yarayacak şey, **gerçek makinede yapılmış bir kesimin sonucu**: malzeme, ölçülen kalınlık, takımlar, fotoğraf ve sapmalar.

## Başlarken

```bash
npm install
```

```bash
npm run check
```

## Kurallar

- Ölçüler mm'dir. Parça yerelinde z = 0 dış yüz, z = kalınlık işlenen iç yüzdür.
- **Delik, kanal ve yuva dış yüze çıkmaz.** İstisna: kulp delikleri ve arkalıktaki duvar vidası ile tesisat açıklıkları; LED çıtasının köşebent delikleri (dolabın altında, köşebendin altında kalır).
- Her işlem tek yüzden, 3 eksende yapılabilmeli. Levhanın çevrilmesini gerektiren değişiklik kabul edilmez.
- `packages/engine/src/joint.ts` içindeki bir değeri değiştirirsen `research/duz-kanal` denetimlerini de çalıştır.
- Yeni modül eklersen `packages/geometry/test/moduller.test.ts` onu kendiliğinden dener. Testi gevşetme, modülü düzelt.
- Sitedeki metinler `apps/web/site` içindedir: sorular `sorular.ts`, sürüm notları `surumler.ts`. Ölçüyü elle yazma, motordan oku.
- Kullanıcıya görünen metin Türkçe, kısa ve ne yapılacağını söyleyen cümle olsun.

## Rastgele dolap denemesi

```bash
ADET=200 TOHUM=7 npx vitest run packages/geometry/test/rastgele.test.ts
```

Kuralların izin verdiği rastgele dolaplar üretir ve hepsini katı modelle denetler. Hata bulursan tohum değerini de yaz.
