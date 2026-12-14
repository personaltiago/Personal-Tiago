"""Create a standard source-project ZIP. Upload the ZIP unchanged to the existing GitHub release workflow.

Keep all source files; the Gradle preBuild task recreates the four HTML pages.
Usage: python3 tools/package_github.py /absolute/path/AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip
"""
from pathlib import Path
import os
import hashlib
import json
import shutil
import sys
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED
from release_files import source_files, PAGES

ROOT = Path(__file__).resolve().parents[1]
NAME = 'AgendaPersonal_AndroidStudio_v1.65_contas_convites.zip'


def main():
    target = Path(sys.argv[1]).resolve()
    if target.name != NAME or target.is_relative_to(ROOT):
        raise ValueError('Use o nome fixo do ZIP em uma pasta fora do projeto.')
    target.parent.mkdir(parents=True, exist_ok=True)
    handle, temporary = tempfile.mkstemp(prefix='agenda-package-', suffix='.zip', dir=target.parent)
    os.close(handle)
    try:
        with ZipFile(temporary, 'w', ZIP_DEFLATED, compresslevel=9) as archive:
            for relative, source in source_files(ROOT):
                archive.write(source, 'AgendaPersonal_AndroidStudio/' + relative)
        size = Path(temporary).stat().st_size
        if size >= 25_000_000:
            raise ValueError(f'ZIP com {size} bytes; precisa ficar abaixo de 25.000.000. Envie o ZIP fechado ao repositório, substituindo o arquivo com o mesmo nome.')
        with ZipFile(temporary) as archive:
            assert archive.testzip() is None
            names = set(archive.namelist())
            release = json.loads(archive.read('AgendaPersonal_AndroidStudio/release.json'))
            expected_names = {'AgendaPersonal_AndroidStudio/release.json'} | {'AgendaPersonal_AndroidStudio/' + name for name in release['sourceHashes']}
            if names != expected_names:
                raise ValueError('O conteúdo do ZIP diverge do inventário completo revisado.')
            for file, expected in release['sourceHashes'].items():
                actual = hashlib.sha256(archive.read('AgendaPersonal_AndroidStudio/' + file)).hexdigest()
                if actual != expected:
                    raise ValueError('Fonte ausente ou diferente no ZIP: ' + file)
            assert not any('AgendaPersonal_AndroidStudio/' + page in names for page in PAGES)
            for required in ['app/build.gradle', 'tools/verify_apk.py', 'tools/prepare_assets.cjs', 'web/native-release.agenda.json']:
                assert 'AgendaPersonal_AndroidStudio/' + required in names
            count = len(names)
        # Preserve any existing file identity metadata on the destination.
        shutil.copyfile(temporary, target)
        print(f'ZIP conferido: {size} bytes, {count} arquivos, compressão Deflate padrão.')
    finally:
        Path(temporary).unlink(missing_ok=True)


if __name__ == '__main__':
    main()
