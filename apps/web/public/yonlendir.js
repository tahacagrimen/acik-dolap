// Etiketteki QR (#k=) ve paylaşılan tasarım (#p=) hep kök adresi gösterir; planlayıcıya aktarılır.
(function () { function go() { if (/^#[kp]=/.test(location.hash)) location.replace('./planla/' + location.hash); } go(); addEventListener('hashchange', go); })();
