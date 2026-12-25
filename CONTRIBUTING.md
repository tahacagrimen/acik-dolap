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
- Kullanıcıya görünen metin Türkçe yazılır, `cev('…')` içine konur ve kısa, ne yapılacağını söyleyen bir cümle olur.

## Çeviri

Uygulama Türkçe, İngilizce, Almanca, Fransızca, İspanyolca ve İtalyanca. Türkçe metin hem kaynak hem anahtardır; çeviriler `packages/dil/sozluk/*.json` içinde `[en, de, fr, es, it]` sırasıyla durur:

```json
"{n} dolap": ["{n} cabinet|{n} cabinets", "{n} Schrank|{n} Schränke", "{n} meuble|{n} meubles", "{n} mueble|{n} muebles", "{n} mobile|{n} mobili"]
```

- `{n}` gibi yer tutucular her dilde aynen kalır. `|` tekil ve çoğul biçimi ayırır.
- Aynı Türkçe sözcük iki yerde farklı çevrilecekse anahtara `§` ile bağlam eklenir: `Alt§dolap`. Bağlam ekranda görünmez.
- `site.json` yalnız tanıtım, katalog, rehber ve soru sayfalarında geçen metinleri taşır; planlayıcıyla birlikte indirilmez.
- Çevirisi olmayan metin Türkçe görünür ve test kalır. Eksikleri, kullanılmayanları ve `cev` dışında kalmış Türkçe yazıları görmek için:

```bash
npm run dil
```

Bir çeviriyi düzeltmek için kod bilmen gerekmez: ilgili satırı JSON dosyasında düzeltip gönder. Ağaç işinde kullanılan doğru terim, sözlük anlamından önce gelir.

Yeni dil eklemek için `packages/dil/src/index.ts` içindeki `DILLER` listesine dili ve sayfa adreslerini, her satıra da altıncı çeviriyi ekle. `apps/web/public/yonlendir.js` içindeki dil listesini de güncelle.

## Rastgele dolap denemesi

```bash
ADET=200 TOHUM=7 npx vitest run packages/geometry/test/rastgele.test.ts
```

Kuralların izin verdiği rastgele dolaplar üretir ve hepsini katı modelle denetler. Hata bulursan tohum değerini de yaz.
