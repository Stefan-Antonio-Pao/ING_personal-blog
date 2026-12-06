"""Serve dist on an ephemeral loopback port and run the performance regressions."""
from __future__ import annotations

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
import sys
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--runs', type=int, default=3)
parser.add_argument('--bench-only', action='store_true')
args = parser.parse_args()
if args.runs < 1:
    parser.error('--runs must be positive')
if not (ROOT / 'dist/zh/index.html').is_file():
    raise SystemExit('Build dist first: npm run build')
if not args.bench_only:
    subprocess.run([sys.executable, str(ROOT / 'tests/performance_budget.py')], cwd=ROOT, check=True)

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT / 'dist')))
thread = Thread(target=server.serve_forever, daemon=True)
thread.start()
url = f'http://127.0.0.1:{server.server_port}'
try:
    environment = os.environ.copy()
    environment['ARCHIVE_TEST_URL'] = url
    if not args.bench_only:
        for name in environment.get('ARCHIVE_TEST_BROWSERS', 'chromium,firefox,webkit').split(','):
            environment['ARCHIVE_TEST_BROWSER'] = name.strip()
            subprocess.run([sys.executable, str(ROOT / 'tests/performance_lifecycle_runtime.py')], env=environment, cwd=ROOT, check=True)
    environment['ARCHIVE_TEST_BROWSER'] = 'chromium'
    subprocess.run([
        sys.executable, str(ROOT / 'tests/performance_runtime.py'), '--url', url,
        '--report', str(ROOT / 'tests/artifacts/performance-after.json'),
        '--runs', str(args.runs), '--verify',
    ], env=environment, cwd=ROOT, check=True)
finally:
    server.shutdown()
    server.server_close()
    thread.join()
