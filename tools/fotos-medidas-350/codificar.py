#!/usr/bin/env python3
"""Recodifica as 17 fotos do bloco ap-fotos-medidas (avaliacoes.html) em WebP e grava fotos.json.
Mesmas dimensões, qualidade 78, método 6. Uso: python3 -I codificar.py <pacote-1.12.349.agenda.json> [fotos.json]"""
import base64, io, json, re, sys
from pathlib import Path
from PIL import Image
pacote = json.load(open(sys.argv[1], encoding='utf-8'))
html = pacote['files']['avaliacoes.html']
a = html.index('<script id="ap-fotos-medidas">'); e = html.index('</script>', a)
saida = {}
for m in re.finditer(r'"([\w.-]+)":"data:image/\w+;base64,([A-Za-z0-9+/=]+)"', html[a:e]):
    im = Image.open(io.BytesIO(base64.b64decode(m.group(2)))); im.load()
    buf = io.BytesIO(); im.convert('RGB').save(buf, 'WEBP', quality=78, method=6)
    assert Image.open(io.BytesIO(buf.getvalue())).size == im.size
    saida[m.group(1)] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
assert len(saida) == 17, len(saida)
destino = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).with_name('fotos.json'))
destino.write_text(json.dumps(saida, sort_keys=True, separators=(',', ':')) + '\n')
print(destino, len(saida), 'fotos', destino.stat().st_size, 'bytes')
