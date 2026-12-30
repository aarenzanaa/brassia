"""Prepara mapas para reflejos e iluminación, sin cambiar los fondos visibles.
Uso desde la raíz con OpenCV y NumPy
python3 web/texturas/luces.py warm_bar_2k.hdr industrial_workshop_foundry_1k.hdr

Panorámicas HDR de Poly Haven, licencia CC0
https://polyhaven.com/a/warm_bar — Greg Zaal y Jarod Guest
https://polyhaven.com/a/industrial_workshop_foundry — Dimitrios Savva y Jarod Guest
"""
import os
import sys
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2
import numpy as np

def preparar(archivo, salida, balance, saturacion, giro):
    img = cv2.imread(archivo, cv2.IMREAD_UNCHANGED)
    # Ajustar el blanco en luz lineal. Conservar detalle en luces puntuales.
    img *= np.array(balance, dtype=np.float32)
    gris = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)[:, :, None]
    img = (gris + (img - gris) * saturacion) / (1 + gris / 24)
    img = cv2.resize(img, (512, 256), interpolation=cv2.INTER_AREA)
    img = np.roll(img, giro, axis=1)
    cv2.imwrite('web/src/assets/' + salida + '.exr', img,
                [cv2.IMWRITE_EXR_TYPE, cv2.IMWRITE_EXR_TYPE_HALF])

preparar(sys.argv[1], 'luz-barra', [5.25, 2.72, 1.39], .36, -134)
preparar(sys.argv[2], 'luz-taller', [1.43, 1.28, 1.14], .42, 85)
