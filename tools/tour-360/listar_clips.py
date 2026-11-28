"""Escribe clips/clips.json con los clips de transición presentes (clips/A__B.mp4), que es lo que lee index.html.

    python tools/tour-360/listar_clips.py storage/demo/tour-villa-6-360
"""

import json
import sys
from pathlib import Path

CLIPS = Path(sys.argv[1]) / "clips"
nombres = sorted(clip.name for clip in CLIPS.glob("*__*.mp4"))
(CLIPS / "clips.json").write_text(json.dumps(nombres), encoding="utf-8")
print(f"{len(nombres)} clips en clips.json")
