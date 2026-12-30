"""Dibuja el icono: una jarra hecha con las escamas de una flor de lúpulo. Necesita rsvg-convert.
Uso, desde la raíz: python3 web/texturas/icono.py"""
import os, re, subprocess, tempfile
N,G,O,W='#0e2148','#f7bd1a','#c67600','#ffffff'
def f(v): return re.sub(r'\.?0+$','',f'{v:.2f}') if '.' in f'{v:.2f}' else str(v)
def esc(x,y,c,w=14,h=15): return f'<path d="M{f(x-w/2)} {f(y)}v{f(h*.42)}c0 {f(h*.26)} {f(w*.27)} {f(h*.42)} {f(w/2)} {f(h*.58)} {f(w*.23)}-{f(h*.16)} {f(w/2)}-{f(h*.32)} {f(w/2)}-{f(h*.58)}V{f(y)}" fill="{c}"/>'
filas=[(41,(21,35),'#f7bd1a'),(33,(14,28,42),'#ffcf45'),(25,(21,35),'#f7bd1a'),(17,(14,28,42),'#ffcf45')]
def jarra(sep):
    e=''.join(esc(x,y,c) for y,xs,c in filas for x in xs)
    return f'<path d="M41 28.5h4.5a7 7 0 0 1 7 7v4.500a7 7 0 0 1-7 7H41" fill="none" stroke="{W}" stroke-width="5"/><clipPath id="j"><path d="M14 21h28v29a4.500 4.500 0 0 1-4.500 4.500h-19A4.500 4.500 0 0 1 14 50Z"/></clipPath><g clip-path="url(#j)" stroke="{O}" stroke-width="{sep}" stroke-linejoin="round"><path d="M14 21h28v34H14Z" fill="{G}" stroke="none"/>{e}</g><path d="M12.500 25.500a6 6 0 0 1-1.500-11.600A7.500 7.500 0 0 1 24 10.200a8.500 8.500 0 0 1 14.200 1.600A6.800 6.800 0 0 1 43.500 25.200c-1.700.6-3.200.3-4.500-.7-1.500 1.500-3.500 1.700-5.200.8V30a2.900 2.900 0 0 1-5.800 0v-4.600c-2 1.300-4.500 1.200-6.300-.4-2.300 2-6 2.200-9.200.5Z" fill="{W}"/>'
def limpio(s): return re.sub(r'(\d\.\d*?[1-9])0+(?=[^\d])',r'\1',s)
def svg(fondo,g,extra=''): return limpio(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"{extra}>{fondo}{g}</svg>\n')
J=jarra(1.4)
C=f'<g transform="translate(.4 .3)">{J}</g>'
P='web/public/'
open(P+'icono.svg','w').write(svg(f'<rect width="64" height="64" rx="14" fill="{N}"/>',C))
# a sangre: iOS y Android recortan ellos la forma
with tempfile.NamedTemporaryFile('w',suffix='.svg',delete=False) as t: t.write(svg(f'<rect width="64" height="64" fill="{N}"/>',f'<g transform="translate(32 32) scale(.84) translate(-31.6 -31.7)">{J}</g>'))
for origen,n in ((P+'icono.svg',32),(t.name,180),(t.name,192),(t.name,512)): subprocess.run(['rsvg-convert','-w',str(n),'-h',str(n),origen,'-o',f'{P}icono-{n}.png'],check=True)
os.unlink(t.name)
