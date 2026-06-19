import http.server
import socketserver
import threading
import urllib.request
import os

os.chdir(r"C:\Users\asus\Documents\Codex\2026-06-19\javascript-steam-draw-guess-ui-2\outputs\draw-guess-game")

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

httpd = socketserver.TCPServer(("localhost", 8083), QuietHandler)
t = threading.Thread(target=httpd.serve_forever, daemon=True)
t.start()

resp = urllib.request.urlopen("http://localhost:8083/index.html")
content = resp.read().decode("utf-8")
print("Status:", resp.status)
print("Content length:", len(content))
print("Has game-play page:", "page-game-play" in content)
print("Has drawing.js src:", "drawing.js" in content)
print("Has app.js src:", "app.js" in content)
print("Has data-page:", "data-page" in content)
httpd.shutdown()
print("Server test OK")
