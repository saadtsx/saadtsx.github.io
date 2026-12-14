"""Refresh the small public fixtures from sibling checkouts. No API or keys."""
from pathlib import Path
import json
import subprocess
import shutil

root = Path(__file__).resolve().parent
data = root / "data"
data.mkdir(exist_ok=True)
def read(name):
    return json.loads((root.parent / name).read_text(encoding="utf8"))

report = read("Checklane/docs/holdout/report.json")
cases = []
for key, row in report['rows'].items():
    pair = report['comparison']['pairs'][key]
    cases.append(dict(id=key[-3:], question=row["question"], expected=row["target"],
                      actual=row["output"]["field"], errors=row["errors"],
                      before=pair["baseline_status"], after=row["status"]))
assert len(cases)==120 and sum(c['after']=='pass' for c in cases)==93
(data/'cases.json').write_text(json.dumps(cases,indent=1),encoding='utf8')
for name in ['desk.mjs','model.json']:
    shutil.copyfile(root.parent/'TraceDesk/docs'/name,data/name)
for path in ['ParcelQueue/docs/run.json','ajeeb-platform/apps/web/docs/order-replay.json']:
    shutil.copyfile(root.parent/path,data/Path(path).name)
(data/'results.json').write_text(json.dumps(read("TraceDesk/results.json")['rows'],indent=2),encoding="utf8")
refs={p:subprocess.check_output(['git','rev-parse','HEAD'],cwd=root.parent/p,text=True).strip()
      for p in ['ParcelQueue','Checklane','TraceDesk','ajeeb-platform']}
(data/'versions.json').write_text(json.dumps(refs,indent=2),encoding='utf8')
