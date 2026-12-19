"""Walks through the app on an emulator: progress, work without internet, page and app updates.

Usage: test.py <folder with test1.apk, test2.apk, kazakh-a1.apk> <index.html> <folder for screenshots>
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import websocket

APP = "io.github.kovid0716_gif.a1"
apks, page_path, shots = sys.argv[1:4]
os.makedirs(shots, exist_ok=True)
files = {}
asked = []
slow = set()  # paths the server sends little by little


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        asked.append(self.path)
        body = files.get(self.path)
        self.send_response(200 if body else 404)
        self.send_header("Content-Length", str(len(body or b"")))
        self.end_headers()
        if self.path in slow:
            for i in range(0, len(body), 32768):
                self.wfile.write(body[i:i + 32768])
                time.sleep(1)
        else:
            self.wfile.write(body or b"")

    def log_message(self, fmt, *args):
        print("   server:", fmt % args, flush=True)


def adb(*args, check=True):
    r = subprocess.run(["adb", *args], capture_output=True, timeout=180)
    if check and r.returncode:
        raise RuntimeError(f"adb {args}: {r.stdout.decode()} {r.stderr.decode()}")
    return r.stdout.decode(errors="replace").strip()


def wait(what, test, seconds=60):
    end, last = time.time() + seconds, None
    while time.time() < end:
        try:
            last = test()
            if last:
                return last
        except Exception as e:  # the page or the screen may not be ready yet
            last = repr(e)
        time.sleep(1)
    shot("failed")
    print("On screen:", texts(), flush=True)
    log = adb("logcat", "-d", "-b", "all", check=False).splitlines()
    mine = [x for x in log if re.search(r"kovid0716_gif|KazakhA1|AndroidRuntime|am_kill|am_proc_died|lmkd|F DEBUG", x)]
    print("Android log:", *mine[-120:], sep="\n", flush=True)
    raise AssertionError(f"Not reached: {what}. Last: {last}")


def shot(name):
    png = subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True, timeout=60).stdout
    with open(os.path.join(shots, name + ".png"), "wb") as f:
        f.write(png)


def step(text):
    print("==", text, flush=True)


def js(code):
    pid = adb("shell", "pidof", APP).split()[0]
    adb("forward", "tcp:9222", f"localabstract:webview_devtools_remote_{pid}")
    with urllib.request.urlopen("http://127.0.0.1:9222/json", timeout=10) as r:
        target = next(t for t in json.load(r) if t["type"] == "page")
    ws = websocket.create_connection(target["webSocketDebuggerUrl"], suppress_origin=True, timeout=20)
    try:
        ws.send(json.dumps({"id": 1, "method": "Runtime.evaluate",
                            "params": {"expression": code, "returnByValue": True, "awaitPromise": True}}))
        while True:
            answer = json.loads(ws.recv())
            if answer.get("id") == 1:
                break
    finally:
        ws.close()
    if "exceptionDetails" in answer["result"]:
        raise RuntimeError(answer["result"]["exceptionDetails"])
    return answer["result"]["result"].get("value")


def nodes():
    adb("shell", "rm", "-f", "/sdcard/ui.xml")
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml", check=False)
    return list(ET.fromstring(adb("shell", "cat", "/sdcard/ui.xml")).iter("node"))


def texts():
    try:
        return [n.get("text") or n.get("content-desc") for n in nodes() if n.get("text") or n.get("content-desc")]
    except Exception as e:
        return [repr(e)]


def on_screen(name):
    # Android may show the text of its own buttons in capitals
    return name.lower() in [t.lower() for t in texts()]


def tap_now(*names):
    names = [n.lower() for n in names]
    for n in nodes():
        if (n.get("text") or n.get("content-desc") or "").lower() in names:
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
            adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))
            return n.get("text") or n.get("content-desc")
    return None


def tap(name):
    wait("button " + name, lambda: tap_now(name), 30)


def start():
    adb("shell", "am", "force-stop", APP)
    adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")


def version(expected):
    wait("version " + expected, lambda: js("KzApp.version()") == expected)


def progress():
    got = js("[localStorage['kz-a1-test-v1'],localStorage['kz-a1-history-v1']].map(x=>Object.keys(JSON.parse(x).res).length).join()")
    assert got == "1,2", f"Progress is lost: {got}"


def publish(page_version, app_version, page, page_sum=None, **app_needs):
    with open(os.path.join(apks, "test2.apk"), "rb") as f:
        apk = f.read()

    def info(path, body, number, checksum=None):
        files[path] = body
        return {"version": number, "url": "http://10.0.2.2:8000" + path, "size": len(body),
                "sha256": checksum or hashlib.sha256(body).hexdigest()}

    files["/update.json"] = json.dumps({
        "page": info("/index.html", page, page_version, page_sum),
        "app": {**info("/kazakh-a1.apk", apk, app_version), **app_needs},
    }).encode()


def main():
    with open(page_path, "rb") as f:
        page = f.read()
    threading.Thread(target=ThreadingHTTPServer(("0.0.0.0", 8000), Handler).serve_forever, daemon=True).start()
    publish(1, 1, page)

    step("The first start")
    adb("install", os.path.join(apks, "test1.apk"))
    start()
    version("1.1, материалы 1")
    time.sleep(3)
    shot("1-home")
    assert not on_screen("Показать") and not on_screen("Скачать")

    step("Answers in both subjects, Back, the question before erasing the progress")
    js("$('[data-sub=kz]').click()")
    js("$('[data-a=order]').click()")
    wait("a question", lambda: js("view()") == "quiz")
    js("$(`[data-o=\"${cur().a}\"]`).click()")
    js("$('[data-sub=hi]').click()")
    js("$('[data-a=order]').click()")
    wait("a question", lambda: js("view()+SUB") == "quizhi")
    js("$(`[data-o=\"${cur().a}\"]`).click()")
    js("move(1)")
    js("$(`[data-o=\"${(cur().a+1)%5}\"]`).click()")
    progress()
    wait("the explanation", lambda: any(t.startswith("Неверно") for t in texts()))
    shot("2-answer")
    js("botShow(true)")
    adb("shell", "input", "keyevent", "BACK")
    wait("Back closes the chat", lambda: js("bot.open") is False and js("view()") == "quiz")
    adb("shell", "input", "keyevent", "BACK")
    wait("Back opens the home screen", lambda: js("view()") == "home")
    tap("Конспект")
    wait("the notes", lambda: js("view()") == "rules")
    adb("shell", "input", "keyevent", "BACK")
    wait("Back returns to the home screen", lambda: js("view()") == "home")
    js("setTimeout(()=>$('[data-a=reset]').click(),50)&&1")
    wait("the question", lambda: on_screen("Отмена"))
    shot("3-confirm")
    tap("Отмена")
    time.sleep(1)
    progress()

    step("Without internet")
    adb("shell", "cmd", "connectivity", "airplane-mode", "enable")
    time.sleep(2)
    start()
    version("1.1, материалы 1")
    progress()
    adb("shell", "cmd", "connectivity", "airplane-mode", "disable")

    step("A damaged page is not accepted")
    newer = page.replace(b"</body>", b"<script>window.NEWER=1</script></body>")
    assert newer != page
    publish(2, 1, newer, page_sum="0" * 64)
    asked.clear()
    wait("the damaged page is downloaded", lambda: js("KzApp.check()") or "/index.html" in asked)
    time.sleep(3)
    assert not on_screen("Показать")
    start()
    version("1.1, материалы 1")

    step("A new page that does not work on this phone")
    publish(2, 2, page.replace(b"const KZ=", b"const const KZ="), minSdk=99)
    js("KzApp.check()")
    wait("the bar about the new page", lambda: on_screen("Показать"))
    tap("Показать")
    wait("the page inside the app is back", lambda: js("KzApp.version()") == "1.1, материалы 1" and js("KzPage.ready"))
    progress()
    asked.clear()
    js("KzApp.check()")
    wait("the next check", lambda: "/update.json" in asked)
    time.sleep(3)
    assert "/index.html" not in asked and not on_screen("Показать"), "The page that does not work is offered again"
    assert not on_screen("Скачать"), "A version for a newer Android is offered"
    start()
    version("1.1, материалы 1")

    step("The app is closed and opened again during a slow download")
    publish(3, 1, newer)
    slow.add("/index.html")
    asked.clear()
    js("KzApp.check()")
    wait("the download has started", lambda: "/index.html" in asked)
    for _ in range(3):
        adb("shell", "input", "keyevent", "BACK")
        time.sleep(1)
        adb("shell", "am", "start", "-W", "-n", f"{APP}/.MainActivity")
    wait("the bar about the new page", lambda: on_screen("Показать"))
    slow.clear()
    assert asked.count("/index.html") == 1, asked

    step("A new page")
    js("KzApp.check()")
    wait("the bar about the new page", lambda: on_screen("Показать"))
    shot("4-page-update")
    assert js("window.NEWER") is None
    tap("Показать")
    version("1.1, материалы 3")
    wait("the new page", lambda: js("window.NEWER") == 1)
    progress()
    start()
    version("1.1, материалы 3")

    step("A new version of the app")
    publish(3, 2, newer)
    for _ in range(10):
        start()
        version("1.1, материалы 3")
        pid = adb("shell", "pidof", APP)
        js("KzApp.check()")
        wait("the bar about the new version", lambda: on_screen("Скачать"))
        assert adb("shell", "pidof", APP) == pid, "The app has restarted"
    shot("5-app-update")
    tap("Скачать")
    installed = lambda: "versionCode=2 " in adb("shell", "dumpsys", "package", APP)
    wait("the installer", lambda: on_screen("Cancel") or on_screen("Update"))
    shot("6-installer")

    def install():
        if installed():
            return True
        seen = texts()
        print("   installer:", seen, flush=True)
        if on_screen("Allow from this source"):
            if any(n.get("checked") == "true" for n in nodes()):
                adb("shell", "input", "keyevent", "BACK")
            else:
                tap_now("Allow from this source")
        else:
            tap_now("Settings", "Update", "Install", "Установить")
        time.sleep(2)
        return installed()

    wait("the new version is installed", install, 120)
    time.sleep(2)
    shot("7-installed")
    start()
    version("1.2, материалы 4")
    progress()
    time.sleep(3)
    assert not on_screen("Скачать") and not on_screen("Установить")

    step("The real app")
    adb("uninstall", APP)
    adb("logcat", "-c")
    adb("install", os.path.join(apks, "kazakh-a1.apk"))
    start()
    wait("the home screen", lambda: any("Тест по казахскому" in t for t in texts()))
    time.sleep(3)
    shot("8-real")
    for _ in range(12):
        if any(t.startswith("Версия 1.") for t in texts()):
            break
        adb("shell", "input", "swipe", "540", "1900", "540", "500", "300")
        time.sleep(1)
    else:
        raise AssertionError(f"No version on the home screen: {texts()}")
    shot("9-real-version")
    crash = adb("logcat", "-d", "-b", "crash")
    assert APP not in crash, crash
    print("Everything works", flush=True)


main()
