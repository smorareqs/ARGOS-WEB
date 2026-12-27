"""Copia la app a una carpeta temporal y la deja lista para las capturas de la landing.

    python app_copia.py <destino> <carpeta de fotos>

No toca el repo APP. En la copia: todo `DateTime.now` pasa a un reloj que fija la prueba, y
`app.patch` cambia los datos simulados por los del relato (Casa del Arco, 26 de diciembre).
"""
import io
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, *['..'] * 6, 'APP'))
IMPORT = "import 'package:argos_app/core/utils/shot_clock.dart';\n"
CLOCK = '''/// Reloj de las capturas (solo en la copia temporal).
DateTime Function() shotNow = DateTime.now;

/// Momento del relato: 0 salida, 1 limpieza, 2 incidencia, 3 cierre, 4 llegada.
int shotScene = 0;
'''


def clock(lib):
    for root, _, files in os.walk(lib):
        for name in files:
            path = os.path.join(root, name)
            if not name.endswith('.dart'):
                continue
            src = io.open(path, encoding='utf8').read()
            if 'DateTime.now' in src and not re.match(r'\s*part of ', src):
                src = src.replace('DateTime.now', 'shotNow')
                head = re.search(r'^library[^;]*;\n', src, re.M)
                at = head.end() if head else 0
                src = src[:at] + IMPORT + src[at:]
            io.open(path, 'w', encoding='utf8', newline='\n').write(src)
    io.open(os.path.join(lib, 'core/utils/shot_clock.dart'), 'w', encoding='utf8', newline='\n').write(CLOCK)


if __name__ == '__main__':
    out, photos = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]).replace('\\', '/')
    if os.path.exists(out):
        sys.exit(f'{out} ya existe: usa una carpeta nueva.')
    skip = shutil.ignore_patterns('.git', 'build', 'android', 'ios', 'docs', '.dart_tool')
    shutil.copytree(APP, out, ignore=skip)
    shutil.copytree(os.path.join(APP, '.dart_tool'), os.path.join(out, '.dart_tool'), ignore=shutil.ignore_patterns('flutter_build', 'build'))
    clock(os.path.join(out, 'lib'))
    header = os.path.join(out, 'packages/design_system/lib/molecules/section_header.dart')
    src = io.open(header, encoding='utf8').read()
    io.open(header, 'w', encoding='utf8', newline='\n').write(src)
    patch = io.open(os.path.join(HERE, 'app.patch'), encoding='utf8').read().replace('__FOTOS__', photos)
    subprocess.run(['git', 'apply', '--whitespace=nowarn', '-'], cwd=out, input=patch.encode('utf8'), check=True)
    shutil.copy(os.path.join(HERE, 'app_shots_test.dart'), os.path.join(out, 'test/app_shots_test.dart'))
    print('lista:', out)
