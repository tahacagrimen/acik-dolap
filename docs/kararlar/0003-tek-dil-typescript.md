# 3. Yerleştirme ve DXF dahil her şey TypeScript

**Durum:** kabul edildi

**Bağlam.** Yerleştirme için Rust, DXF için Python (ezdxf) düşünülmüştü.

**Karar.** Dikdörtgen parçalar için TypeScript'te MaxRects; DXF ve G-code doğrudan yazılıyor. ezdxf yalnız CI'da bağımsız denetçi.

**Neden.** Parçalar dikdörtgen ve bir mutfakta 100–300 adet; tarayıcıda anında yerleşiyor. Tek dil, katkıyı kolaylaştırıyor ve ayrı bir servis gerektirmiyor.

**Bedeli.** Serbest biçimli parçalar yerleştirilemez.
