# 1. Her şey tarayıcıda çalışır, sunucu yalnız dosya sunar

**Durum:** kabul edildi

**Bağlam.** İlk düşünce Next.js, NestJS, PostgreSQL, BullMQ, Redis ve S3 idi. Proje ücretsiz ve kendi sunucumuzda duracak.

**Karar.** Vite ile derlenen statik bir React uygulaması. Yerleştirme ve dosya üretimi Web Worker'da; kayıt tarayıcıda, dosyada ya da paylaşım bağlantısında.

**Neden.** Örnek mutfağın bütün dosyaları yaklaşık 1–2 saniyede hazırlanıyor; kuyruk ve işçi sunucusu bir sorunu çözmüyor. Kullanıcı sayısı artınca sunucu yükü artmıyor. Kişisel veri toplanmıyor.

**Bedeli.** Cihazlar arası eşitleme ve ortak düzenleme yok. Gerekirse `apps/api` eklenir; paketler Node.js'te de çalışıyor.
