#!/usr/bin/env python3
"""Serve the repo on localhost like `python3 -m http.server`, but tell the browser not to cache,
so a plain reload always picks up changed files (ES modules are otherwise cached by guesswork).

    python3 tools/serve.py          # http://localhost:8000/
    python3 tools/serve.py 8080
"""
import functools
import http.server
import os
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Access-Control-Allow-Origin', '*')   # lets a kits.json served here be tried from the app on another port
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    handler = functools.partial(NoCache, directory=root)
    with http.server.ThreadingHTTPServer(('127.0.0.1', port), handler) as httpd:
        print(f'Serving {root} at http://localhost:{port}/ (no cache)')
        httpd.serve_forever()
