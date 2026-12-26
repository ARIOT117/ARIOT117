#!/usr/bin/env python3
"""Uso: python3 scripts/carrusel.py <portafolio>/public/projects  ->  assets/carrusel.svg"""
import base64, struct, sys
from pathlib import Path

# gym-zong abre al centro para no repetir la primera portada de la cuadrícula
SLUGS = "gym-zong ardang lanza lanza-proof milinux imoney apigym catstore eclipse-rojo".split()
N, QUIETO, PASO = len(SLUGS), 2.4, 3.1  # segundos: quieta, y quieta + deslizamiento
CICLO = N * PASO
SEP = 530  # 280 (media central) + 20 de aire + 560*0.82/2


def medidas(b):
    """(ancho, alto) de un WebP."""
    if b[:4] != b"RIFF" or b[8:12] != b"WEBP":
        raise ValueError("no es WebP")
    if b[12:16] == b"VP8 ":
        return tuple(v & 0x3FFF for v in struct.unpack("<HH", b[26:30]))
    if b[12:16] == b"VP8L":
        v = int.from_bytes(b[21:25], "little")
        return (v & 0x3FFF) + 1, (v >> 14 & 0x3FFF) + 1
    return int.from_bytes(b[24:27], "little") + 1, int.from_bytes(b[27:30], "little") + 1


def estado(p):
    """Estilo de una tarjeta a p lugares del centro."""
    escala = 1 if p == 0 else 0.82
    opacidad = {0: 1, 1: 0.45}.get(abs(p), 0)
    return f"transform:translate({p * SEP}px,0) scale({escala});opacity:{opacidad}"


def cuadros():
    tarjeta, raya = [], []
    for i in range(N):
        t = f"{i * PASO / CICLO:.4%},{(i * PASO + QUIETO) / CICLO:.4%}"
        # el salto de -4 a +4 pasa con opacidad 0, por eso no se ve
        tarjeta.append(f"{t}{{{estado((N // 2 - i) % N - N // 2)}}}")
        raya.append(f"{t}{{opacity:{int(i == 0)}}}")
    tarjeta.append(f"100%{{{estado(0)}}}")
    raya.append("100%{opacity:1}")
    return "".join(tarjeta), "".join(raya)


def main(origen):
    imagenes = []
    for slug in SLUGS:
        ruta = Path(origen) / slug / "miniatura-en-960.webp"
        if not ruta.is_file():
            sys.exit(f"error: falta la portada {ruta}")
        datos = ruta.read_bytes()
        ancho, alto = medidas(datos)
        if ancho * 10 != alto * 16:
            sys.exit(f"error: {ruta} mide {ancho}x{alto}, no es 16:10")
        imagenes.append(base64.b64encode(datos).decode())

    tarjetas, rayas = [], []
    for i, datos in enumerate(imagenes):
        retraso = f"animation-delay:-{(N - i) % N * PASO:.1f}s"
        p = (i + N // 2) % N - N // 2
        tarjetas.append(
            f'<g class="t" style="{estado(p)};{retraso}">'
            f'<image x="-280" y="-175" width="560" height="350" clip-path="url(#r)" href="data:image/webp;base64,{datos}"/>'
            '<rect x="-280" y="-175" width="560" height="350" rx="14" fill="none" stroke="#808080" stroke-opacity=".45"/></g>'
        )
        x = 400 - (N * 24 + (N - 1) * 8) / 2 + i * 32
        barra = f'x="{x:g}" y="378" width="24" height="5" rx="2.5"'
        rayas.append(
            f'<rect {barra} fill="#808080" fill-opacity=".4"/>'
            f'<rect class="a" {barra} fill="#6f8fe8" style="opacity:{int(i == 0)};{retraso}"/>'
        )

    tarjeta, raya = cuadros()
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="800" height="392" viewBox="0 0 800 392" role="img">
<title>Covers of nine projects by Diego Esparza</title>
<style>
.t,.a{{animation:{CICLO:.1f}s cubic-bezier(.76,0,.24,1) infinite}}
.t{{animation-name:t}}.a{{animation-name:a}}
@keyframes t{{{tarjeta}}}
@keyframes a{{{raya}}}
@media (prefers-reduced-motion:reduce){{.t,.a{{animation:none!important}}}}
</style>
<defs>
<clipPath id="r"><rect x="-280" y="-175" width="560" height="350" rx="14"/></clipPath>
<linearGradient id="g"><stop offset="0" stop-color="#000"/><stop offset=".09" stop-color="#fff"/><stop offset=".91" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="392"><rect width="800" height="392" fill="url(#g)"/></mask>
</defs>
<g mask="url(#m)"><g transform="translate(400 180)">
{chr(10).join(tarjetas)}
</g></g>
{chr(10).join(rayas)}
</svg>
"""
    assert len(svg.encode()) <= 700 * 1024, f"el SVG pesa {len(svg.encode())} bytes, máximo 700 KB"
    Path(__file__).resolve().parent.parent.joinpath("assets/carrusel.svg").write_text(svg)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
