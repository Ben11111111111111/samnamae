"""기본 단어의 원어민(미국) 발음 녹음 주소를 위키미디어 공용(Wikimedia Commons)에서 찾아 content/audio.js 로 저장
사용: python tools/build_audio.py
- 파일 이름 규칙 'En-us-단어.ogg' (위키낱말사전 발음 녹음, CC BY-SA 등 자유 이용 허락)
- 아이폰에서도 나오도록 위키미디어가 만들어 둔 mp3 변환본 주소를 씀
"""
import json, re, sys, time, urllib.request, urllib.error, urllib.parse, pathlib
sys.stdout.reconfigure(encoding="utf-8")
ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = {"User-Agent": "SamnamaeStudyApp/1.0 (family study app; build script)"}
src = (ROOT / "content" / "words.js").read_text(encoding="utf-8")
words = sorted({w.strip() for w in re.findall(r'en:\s*"([^"]+)"', src)})
def title(w): return "File:En-us-" + w + ".ogg"
import hashlib
found = {}
def mp3_path(fname):   # 위키미디어 파일 저장 규칙: md5 앞 글자로 폴더를 나눔
    f = fname.replace(" ", "_")
    h = hashlib.md5(f.encode("utf-8")).hexdigest()
    return f"{h[0]}/{h[:2]}/{f}/{f}"
for i in range(0, len(words), 50):
    chunk = words[i:i + 50]
    q = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "titles": "|".join(title(w) for w in chunk), "format": "json", "formatversion": "2"})
    for tries in range(6):   # 너무 자주 물으면 잠깐 막히므로 기다렸다 다시
        try:
            d = json.load(urllib.request.urlopen(urllib.request.Request(q, headers=UA), timeout=30)); break
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(15 * (tries + 1))
    else:
        raise SystemExit("위키미디어가 계속 바빠요. 잠시 뒤 다시 실행해 주세요.")
    norm = {n["to"]: n["from"] for n in d["query"].get("normalized", [])}
    back = {title(w): w for w in chunk}
    for p in d["query"]["pages"]:
        if p.get("missing"): continue
        w = back.get(norm.get(p["title"], p["title"])) or back.get(p["title"])
        if w: found[w.lower()] = mp3_path(p["title"][len("File:"):])
    time.sleep(2)
out = "// 기본 단어 원어민(미국) 발음 녹음: Wikimedia Commons (위키낱말사전 녹음, 자유 이용 허락) — tools/build_audio.py 로 만듦\n"
out += "window.SN_AUDIO_BASE = \"https://upload.wikimedia.org/wikipedia/commons/transcoded/\";\n"
out += "window.SN_AUDIO = " + json.dumps(dict(sorted(found.items())), ensure_ascii=False, indent=0) + ";\n"
(ROOT / "content" / "audio.js").write_text(out, encoding="utf-8")
print(f"단어 {len(words)}개 중 원어민 녹음 {len(found)}개 ({round(len(found) / len(words) * 100)}%)")
miss = [w for w in words if w.lower() not in found]
print("녹음 없는 단어 예:", ", ".join(miss[:40]))
