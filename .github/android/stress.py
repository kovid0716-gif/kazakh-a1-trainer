import sys
src = open(".github/android/test.py", encoding="utf-8").read()
assert src.rstrip().endswith("main()")
exec(src.rstrip()[:-len("main()")])

with open(page_path, "rb") as f:
    page = f.read()
threading.Thread(target=ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever, daemon=True).start()
publish(1, 2, page)
adb("install", os.path.join(apks, "test1.apk"))
lost = 0
for i in range(25):
    adb("logcat", "-c", check=False)
    start()
    pid = None
    end = time.time() + 40
    ok = False
    while time.time() < end:
        try:
            pid = pid or adb("shell", "pidof", APP)
            if js("KzApp.version()"):
                js("KzApp.check()")
                ok = on_screen("Скачать")
                if ok:
                    break
        except Exception as e:
            last = repr(e)
        time.sleep(0.5)
    same = adb("shell", "pidof", APP, check=False) == pid
    print("RESULT", i, "bar" if ok else "NO BAR", "same process" if same else "PROCESS GONE", flush=True)
    if not ok or not same:
        lost += 1
        for x in adb("logcat", "-d", "-b", "all", check=False).splitlines():
            if re.search(r"am_kill|am_proc_died|am_crash|am_anr|wm_finish|FATAL|Killing|has died|depends on", x):
                print("  WHY", x[:260], flush=True)
print("LOST", lost, "of 25", flush=True)
