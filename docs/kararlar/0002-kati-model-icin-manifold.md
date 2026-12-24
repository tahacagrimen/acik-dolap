# 2. Katı model için OpenCascade.js yerine Manifold

**Durum:** kabul edildi

**Bağlam.** Çakışma, tornavida erişimi ve montaj hareketi gerçek katı modelle denetlenmeli.

**Karar.** `manifold-3d` (WASM, yaklaşık 0,6 MB). Üretim ölçüleri katı modelden değil, doğrudan `engine` içindeki parametrelerden gelir.

**Neden.** Parçalar düz levhadan kesilir; eğri yüzey ve STEP çekirdeği gerekmez. Manifold küçük, hızlı ve Boole işlemlerinde sağlam. Yüzlerce dolap testte saniyeler içinde denetleniyor.

**Bedeli.** STEP çıktısı yok.
