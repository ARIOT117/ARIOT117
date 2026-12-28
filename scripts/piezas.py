#!/usr/bin/env python3
"""Uso: python3 scripts/piezas.py layers|parade archivo.svg  ->  ajusta la pieza de git-stats en su lugar.

Si la pieza ya no viene como se espera, sale con error y no escribe nada.
Lin es la mascota de Mi Linux (https://milinux.app), de Christian Estrada, usada con permiso.
El dibujo y la manera de sumarla al desfile salen de su luna.pl
(https://github.com/christianestrada1102/christianestrada1102), aquí con los colores de su kit.
"""
import re, sys
import xml.etree.ElementTree as ET
from pathlib import Path


def cambia(patron, nuevo, texto, veces=1):
    texto, n = re.subn(patron, nuevo, texto, flags=re.S)
    if n != veces:
        sys.exit(f"error: la pieza cambió, {patron!r} aparece {n} veces y se esperaban {veces}")
    return texto


def capas(svg):
    """Separa las tres capas: la de arriba tapaba el primer logo de la de abajo."""
    extra = 26  # separación de 158 a 184
    marcas = list(re.finditer(r'<g class="s" style="--y:(-?\d+)px">', svg))
    if [m[1] for m in marcas] != ["-138", "0", "138"]:
        sys.exit("error: la pieza cambió, no son las tres capas esperadas")
    cortes = [m.start() for m in marcas] + [svg.rindex("</svg>")]
    partes = [
        f'<g transform="translate(0 {i * extra})">'
        + cambia(r"--y:-?\d+px", f"--y:{(1 - i) * 164}px", svg[a:b])
        + "</g>"
        for i, a, b in zip((2, 1, 0), cortes, cortes[1:])
    ]
    cabeza = cambia(r'viewBox="0 0 1000 566"', 'viewBox="0 0 1000 618"', svg[: cortes[0]])
    cabeza = cambia(r'height="566"', 'height="618"', cabeza, 2)
    return cabeza + "".join(partes) + "</svg>\n"


def lin(claro):
    """Pingüina en pixel art, con las patas en y=18 y el centro en x=8.5."""
    dibujo = (
        ".....kkkkkkk.....",
        "...kkkkkkkkkkk...",
        "..kkwwwkkkwwwkk..",
        "..kwwwwwkwwwwwk..",
        "..kwweewwweewwk..",
        "..kwewwewewwewk..",
        "..kwppwbbbwppwk..",
        "..kkwwwwbwwwwkk..",
        ".kkkkkwwwwwkkkkk.",
        "kk.kkkkkkkkkkk.kk",
        "...kkkdddddkkk...",
        "...kkdddddddkk...",
    )
    colores = {"k": "#121319", "w": "#ffffff", "e": "#17a5e3", "p": "#ffc4cf", "b": "#ff9a1f", "d": "#1e212d"}
    # contorno: claro sobre la página oscura para que no se pierda, casi negro sobre la clara
    borde = "#040406" if claro else "#9aa0bd"
    d = dict.fromkeys(colores, "")
    for y, fila in enumerate(dibujo, start=5):
        for m in re.finditer(r"([kwepbd])\1*", fila):
            d[m[1]] += f"M{m.start()} {y}h{len(m[0])}v1.1h-{len(m[0])}z"
    cuerpo = "".join(d.values())
    antena = "M8 3h1v2h-1zM9 1h1v2h-1z"
    bola = "M10 -3h2v4h-2zM9 -2h4v2h-4z"
    patas = "".join(
        f'<g class="lg" style="animation-delay:{t}s"><path d="M{x} 16h3v2h-3z" fill="#f9861c" stroke="#8c3c05" stroke-width=".3"/></g>'
        for x, t in ((4, -0.05), (10, -0.41))
    )
    return (
        '<g transform="translate(252 96)"><g transform="scale(3.2) translate(-8.5 -18)">'
        f'<g class="ln"><path d="{cuerpo}" fill="{borde}" stroke="{borde}" stroke-width="1.1"/>'
        f'<g class="la"><path d="{antena}" fill="#0d7ba8" stroke="#0d7ba8" stroke-width=".3"/>'
        f'<path d="{bola}" fill="#19b2e0" stroke="#06384c" stroke-width=".3"/></g>'
        + "".join(f'<path d="{d[c]}" fill="{colores[c]}"/>' for c in colores)
        + f"</g>{patas}</g></g>"
    )


def desfile(svg):
    """Suma a Lin delante de Claude y Codex, a la misma distancia (126)."""
    for agente in ('<g transform="translate(126 96)">', '<g transform="translate(0 96)">', "#d97757", "#6a6cf6", 'class="lg"'):
        if agente not in svg:
            sys.exit(f"error: la pieza cambió, falta {agente}")
    if len(re.findall(r'<g transform="translate\(\d+ 96\)">', svg)) != 2:
        sys.exit("error: la pieza cambió, ya no son dos agentes")
    claro = 'fill="#ffffff"/><path d="M0 97H1000"' in svg
    # quieta (movimiento reducido), la fila de 252 queda centrada en 500
    svg = cambia(r'(<g class="pd" style="transform:translateX\()437(px\)">.*)(?=</g></svg>)', lambda m: f"{m[1]}374{m[2]}{lin(claro)}", svg)
    # el recorrido crece 126: la duración sube de 18.4 a 20.2 s para ir a la misma velocidad
    svg = cambia(
        r"\.pd\{animation:pd 18\.4s linear -7\.73s infinite\}@keyframes pd\{from\{transform:translateX\(-206px\)\}",
        ".ln{transform-origin:8.5px 18px;animation:ln .36s ease-in-out infinite alternate}@keyframes ln{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}"
        ".la{transform-origin:8.5px 5px;animation:la .72s ease-in-out -.2s infinite alternate}@keyframes la{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}"
        ".pd{animation:pd 20.2s linear -8.48s infinite}@keyframes pd{from{transform:translateX(-332px)}",
        svg,
    )
    svg = cambia(r"(<title[^>]*>)Agent parade(</title>)", r"\1Lin, Claude and Codex\2", svg)
    return cambia(r"(<desc[^>]*>)Claude Code, Codex(</desc>)", r"\1Lin the penguin, Claude and Codex walking\2", svg)


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in ("layers", "parade"):
        sys.exit(__doc__)
    ruta = Path(sys.argv[2])
    nuevo = {"layers": capas, "parade": desfile}[sys.argv[1]](ruta.read_text())
    ET.fromstring(nuevo)
    ruta.write_text(nuevo)
