"""Üretilen DXF dosyalarını bağımsız bir kütüphaneyle açar ve denetler."""
import pathlib
import sys

from ezdxf import recover

files = sorted(pathlib.Path(sys.argv[1]).rglob("*.dxf"))
bad = 0
for f in files:
    doc, audit = recover.readfile(f)
    errors = [*audit.errors, *doc.audit().errors]
    if errors or not len(doc.modelspace()):
        bad += 1
        print(f, [e.message for e in errors] or "boş çizim")
print(f"{len(files)} DXF, {bad} hatalı")
sys.exit(1 if bad or not files else 0)
