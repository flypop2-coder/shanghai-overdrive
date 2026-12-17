#!/bin/zsh
cd -- "${0:A:h}/dist" || exit 1
exec python3 - <<'PY'
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading
import webbrowser

with ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler) as server:
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"沪上狂飙已启动。浏览器地址 {url}", flush=True)
    print("关闭本窗口或按 Control-C 退出游戏服务。", flush=True)
    threading.Timer(0.4, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
PY
