"""Run with the patched HELM package installed. Writes no model text or questions."""
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

from helm.benchmark.metrics.gpqa_chain_of_thought_metric import extract_answer

BASE = (
    "https://storage.googleapis.com/crfm-helm-public/capabilities/benchmark_output/runs/v1.11.0/"
    "mmlu_pro:subset=all,use_chain_of_thought=true,use_few_shot=false,model=google_gemini-2.5-flash-lite/"
)


def fetch(name, digest):
    with urlopen(BASE + name, timeout=45) as response:
        raw = response.read()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"Published data changed: {name}")
    return json.loads(raw)


instances = fetch("instances.json", "b09f873a283c38983a578c043cef2b03d121bc22b71b32781537f108607ff78d")
predictions = fetch("display_predictions.json", "4feda609c90ca2c88110b1ab787fdb2be8f0b8521a74f6d82a2cb63d46f5b87f")
answers = {}
for item in instances:
    answer, = [chr(65+i) for i, ref in enumerate(item["references"]) if "correct" in ref["tags"]]
    answers[item["id"]] = answer
if len(answers) != len(predictions) or {row["instance_id"] for row in predictions} != answers.keys():
    raise ValueError("Expected one prediction per instance")

marks = []
for row in predictions:
    old = row["stats"]["chain_of_thought_correctness"]
    new = extract_answer(row["predicted_text"]) == answers[row["instance_id"]]
    if old and not new:
        raise ValueError(f"Lost a correct answer: {row['instance_id']}")
    marks.append("+" if new and not old else "1" if new else "0")

print(f"Published {marks.count('1')}, recovered {marks.count('+')}, remaining {marks.count('0')}")
Path(__file__).with_name("data").joinpath("helm.json").write_text(json.dumps("".join(marks)) + "\n", encoding="utf8")
