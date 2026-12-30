"""삼남매 앱 테스트 실행 (Node 설치 없이 파이썬 playwright 안의 node 사용)
사용: python tests/run.py [테스트파일...]   (기본: 전부)
"""
import os, sys, subprocess, pathlib
import playwright
sys.stdout.reconfigure(encoding="utf-8")
here = pathlib.Path(__file__).resolve().parent
drv = pathlib.Path(playwright.__file__).parent / "driver"
shim = here / ".pw_shim" / "playwright"
shim.mkdir(parents=True, exist_ok=True)
(shim / "index.js").write_text(f"module.exports = require({str(drv / 'package')!r});", encoding="utf-8")
env = dict(os.environ, NODE_PATH=str(shim.parent))
files = sys.argv[1:] or ["math_check.js", "story_check.js", "story_test.js", "content_check.js", "app_test.js", "inapp_test.js", "game_test.js", "back_test.js", "practice_test.js"]
bad = 0
for f in files:
    r = subprocess.run([str(drv / ("node.exe" if os.name == "nt" else "node")), f], cwd=here, env=env,
                       capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = (r.stdout + r.stderr).splitlines()
    fails = [l for l in out if l.startswith("❌")]
    print(f"== {f}: {'통과' if r.returncode == 0 else '실패'}  ({out[-1] if out else ''})")
    for l in fails[:25]:
        print("   ", l)
    if r.returncode and not fails:
        print("\n".join("    " + l for l in out[-15:]))
    bad += r.returncode != 0
sys.exit(1 if bad else 0)
