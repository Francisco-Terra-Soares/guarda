"""Separa na pasta "publicar" os arquivos que vão para o GitHub.

Uso:  python preparar.py
Não envia nada. Só copia os arquivos e escreve, em sw.js, a lista do que o celular guarda
e o número da versão. O número muda quando algum arquivo do app muda; é assim que o
celular percebe que há versão nova.
"""
import hashlib
import json
import re
import shutil
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
SAIDA = RAIZ / "publicar"
# O que o app usa no celular
APP = ["index.html", "manifest.json", "css/*.css", "data/*.json", "icones/*.png", "js/**/*.js"]
SO_TESTE = {"js/teste.js", "js/folha.js"}
# O que vai junto só para o repositório ficar completo
EXTRAS = ["README.md", "preparar.py", "servidor.py", "teste.html", "js/teste.js", "js/folha.js", "js/vendor/three-LICENSE.txt"]


def nome(p):
    return p.relative_to(RAIZ).as_posix()


arquivos = sorted({nome(p) for padrao in APP for p in RAIZ.glob(padrao)} - SO_TESTE)
soma = hashlib.sha256()
for a in arquivos:
    soma.update(a.encode() + b"\0" + (RAIZ / a).read_bytes())
sw = (RAIZ / "sw.js").read_text(encoding="utf-8")
soma.update(re.sub(r"(?m)^const (VERSAO|ARQUIVOS) = .*$", "", sw).encode())
versao = soma.hexdigest()[:10]

sw = re.sub(r"(?m)^const VERSAO = .*$", f"const VERSAO = '{versao}';", sw)
sw = re.sub(r"(?m)^const ARQUIVOS = .*$", lambda _: f"const ARQUIVOS = {json.dumps(arquivos, ensure_ascii=False)};", sw)

SAIDA.mkdir(exist_ok=True)
for velho in SAIDA.iterdir():  # recomeça do zero, mas preserva um repositório git, se houver
    if velho.name == ".git":
        continue
    shutil.rmtree(velho) if velho.is_dir() else velho.unlink()
for a in arquivos + EXTRAS:
    (SAIDA / a).parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(RAIZ / a, SAIDA / a)
(SAIDA / "sw.js").write_text(sw, encoding="utf-8", newline="\n")

todos = [p for p in SAIDA.rglob("*") if p.is_file()]
print(f"Versão {versao}: {len(todos)} arquivos, {sum(p.stat().st_size for p in todos) / 1024:.0f} KB, em {SAIDA}")
if len(todos) > 100:
    print("Atenção: o site do GitHub aceita até 100 arquivos por envio. Envie em partes.")
