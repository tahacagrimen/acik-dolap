# Mimari

Açık Dolap tek bir statik sitedir. Tasarım, hesap ve dosya üretimi kullanıcının tarayıcısında olur.

```
            ┌─────────────── apps/web ───────────────┐
            │ React arayüzü · 3D sahne · proje kaydı │
            └───┬─────────────────────────┬──────────┘
                │ Project                 │ Web Worker
         ┌──────▼──────┐          ┌───────▼───────┐
         │   planner   │◄─────────┤   exporters   │
         │ oda, sıra,  │          │ DXF G-code PDF│
         │ üretim özeti│          │ XLSX GLB QR   │
         └──┬───────┬──┘          └───────────────┘
      ┌─────▼──┐ ┌──▼──────┐      ┌───────────────┐
      │ engine │ │ nesting │      │   geometry    │ testlerde ve
      │ dolap  │ │ levha   │      │ katı model    │ "Birleşimi incele"
      └────────┘ └─────────┘      └───────────────┘ penceresinde
```

## Veri akışı

1. `Project` tek doğruluk kaynağıdır: oda, dolapların yeri ve `CabinetSpec`, renk ve kulp seçimi. Küçük bir JSON'dur; tarayıcıda, dosyada ya da paylaşım bağlantısında taşınır.
2. `engine/buildCabinet` bir `CabinetSpec`'ten parçaları, her parçanın işlemlerini (`Op`), vidaları ve uyarıları üretir. 3D görünüm, çizim, liste ve CNC aynı parçalardan çıkar; ayrı ayrı elle tutulan ölçü yoktur.
3. `planner/produce` bütün dolapların parçalarını birleştirir, aynı olanları gruplar ve `nesting` ile levhalara yerleştirir.
4. `exporters/bundle` dosyaları üretir. Tarayıcıda Web Worker içinde çalıştığı için arayüz donmaz.

## Koordinatlar

| Sistem | Eksenler |
| --- | --- |
| Parça | x, y levha düzlemi; z = 0 dış yüz, z = kalınlık işlenen iç yüz |
| Dolap | x soldan sağa, y önden arkaya, z yukarı |
| Duvar | 0 arka, 1 sağ, 2 ön, 3 sol; x, duvara bakan kişinin solundan ölçülür |
| Levha | X0 Y0 sol alt köşe, Z0 levhanın üst yüzü |

## DXF katmanları

Katman adı işlemi söyler. Derinlikte virgül yerine alt çizgi kullanılır.

| Katman | Anlamı |
| --- | --- |
| `KESIM_DIS`, `KESIM_IC` | Boydan boya dış ve iç kontur |
| `FREZE_D10_Z8_2` | Ø10 freze, 8,2 mm derin, çizginin üstünden |
| `DELIK_D3_Z11` | Ø3 delik, 11 mm derin |
| `CEP_D35_Z13` | Ø35 cep, 13 mm derin |
| `..._BOY` | Boydan boya |

DXF, en geniş uyum için R12 biçimindedir.

## Doğruluk nasıl korunuyor

| Denetim | Nerede |
| --- | --- |
| Motorun parçaları, doğrulanmış Python modeliyle aynı | `packages/engine/test` |
| Çakışma yok, her vidanın pilotu var, tornavida sığıyor, paneller yuvaya kayarak giriyor | `packages/geometry/test` |
| Kuralların izin verdiği rastgele dolaplar da aynı denetimden geçiyor | `rastgele.test.ts` |
| Yerleştirmede parça parçaya ya da levha kenarına taşmıyor | `packages/nesting/test` |
| G-code benzetimi: istenen derinlik, taşıma köprüleri, komşu parçaya dokunmama | `packages/exporters/test` |
| DXF'ler bağımsız bir kütüphaneyle (ezdxf) hatasız açılıyor | CI |

Bu denetimlerin hiçbiri gerçek kesimin yerini tutmaz.

## Sunucu gerektiğinde

Hesap, ortak proje ya da sipariş gibi bir ihtiyaç doğarsa küçük bir servis `apps/api` olarak eklenir. `engine`, `planner` ve `exporters` tarayıcıya bağlı olmadığı için sunucuda da değişmeden çalışır; `npm run ornek` bunu zaten Node.js ile yapar.
