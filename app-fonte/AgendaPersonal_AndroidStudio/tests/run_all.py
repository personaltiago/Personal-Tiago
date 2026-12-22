"""Checks included in the consolidated native-source distribution."""
from pathlib import Path
import subprocess,sys

root=Path(__file__).resolve().parents[1]
commands=[['node','tools/prepare_assets.cjs'],['node','tools/check_release.cjs','--assets'],[sys.executable,'tests/verify_release_sources.py']]
commands += [['node','tests/verify_'+name+'.cjs'] for name in ['registration_link','reps_by_series','drag_reorder','agenda','availability','finance','pdf_roundtrip','panel_link','shell_back','save_guard','storage_meter','native_mirror','app_symbol','native_store','history_limit','size_reductions','pets_removed']]
commands += [['node','tests/verify_update_center.cjs']]
commands += [[sys.executable,'tests/verify_'+name+'.py'] for name in ['system_back','update_menu','native_updates','recovery_updates','update_import_review','update_progress','update_memory','update_downloads','update_signatures','native_mirror','native_store','avisos_cadastro','avisos_relogio','avisos_troca']]
for command in commands:
    print('Verificando: '+' '.join(command),flush=True)
    subprocess.run(command,cwd=root,check=True)
print('Verificações concluídas. O APK assinado ainda precisa ser compilado no GitHub.')
