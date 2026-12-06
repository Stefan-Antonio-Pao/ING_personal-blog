"""Comparable local-browser measurements; timings are not field Web Vitals."""
from __future__ import annotations

import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser_runtime import launch_browser

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--url", default="http://127.0.0.1:4381")
parser.add_argument("--report", type=Path, required=True)
parser.add_argument("--runs", type=int, default=3)
parser.add_argument("--verify", action="store_true")
args = parser.parse_args()

PROBE = """(() => {
  window.__performanceProbe = {ready: 0, draws: {}, lcp: 0, cls: 0, longTasks: 0};
  const probe = window.__performanceProbe;
  const clear = CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect = function(...args) {
    const key = this.canvas.hasAttribute('data-particle-field') ? 'particles'
      : this.canvas.hasAttribute('data-vortex-canvas') ? 'vortex'
      : this.canvas.hasAttribute('data-interaction-canvas') || this.canvas.hasAttribute('data-inner-interaction-canvas') ? 'cursor' : 'other';
    probe.draws[key] = (probe.draws[key] || 0) + 1;
    return clear.apply(this, args);
  };
  new MutationObserver(() => {
    if (probe.ready) return;
    const root = document.querySelector('[data-archive-experience]');
    if (root ? ['ready', 'entered'].includes(root.dataset.state)
      : document.body?.classList.contains('inner-page') && !document.documentElement.classList.contains('subhall-pending')) {
      probe.ready = performance.now();
    }
  }).observe(document, {subtree: true, attributes: true, childList: true});
  for (const type of ['largest-contentful-paint', 'layout-shift', 'longtask']) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    new PerformanceObserver(list => list.getEntries().forEach(entry => {
      if (type === 'largest-contentful-paint') probe.lcp = entry.startTime;
      if (type === 'layout-shift' && !entry.hadRecentInput) probe.cls += entry.value;
      if (type === 'longtask') probe.longTasks += entry.duration;
    })).observe({type, buffered: true});
  }
})();"""

cases = [
    ("home-auto", "/zh/", "auto", False, False),
    ("home-quiet", "/zh/", "quiet", False, False),
    ("projects-auto", "/zh/projects/", "auto", False, False),
    ("projects-quiet", "/zh/projects/", "quiet", False, False),
    ("home-mobile", "/zh/", "auto", True, False),
    ("projects-mobile", "/zh/projects/", "auto", True, False),
    ("projects-reduced", "/zh/projects/", "auto", False, True),
]
results = []
with sync_playwright() as playwright:
    browser = launch_browser(playwright)
    for run in range(args.runs):
        for name, route, effects, mobile, reduced in cases:
            context = browser.new_context(
                viewport={"width": 390, "height": 844} if mobile else {"width": 1440, "height": 900},
                device_scale_factor=2 if mobile else 1,
                has_touch=mobile,
                is_mobile=mobile,
                reduced_motion="reduce" if reduced else "no-preference",
            )
            context.add_init_script(f"localStorage.setItem('archive-effects', {json.dumps(effects)});")
            context.add_init_script(PROBE)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            cdp = context.new_cdp_session(page)
            cdp.send("Performance.enable")
            page.goto(args.url + route, wait_until="networkidle")
            page.wait_for_function("() => window.__performanceProbe.ready > 0")
            page.wait_for_timeout(1800)
            before = {item["name"]: item["value"] for item in cdp.send("Performance.getMetrics")["metrics"]}
            page.evaluate("() => { window.__performanceProbe.draws = {}; }")
            page.wait_for_timeout(2000)
            after = {item["name"]: item["value"] for item in cdp.send("Performance.getMetrics")["metrics"]}
            data = page.evaluate("""() => ({
              ...window.__performanceProbe,
              resources: performance.getEntriesByType('resource').map(r => ({
                path: new URL(r.name).pathname, bytes: r.decodedBodySize, type: r.initiatorType
              })),
              domNodes: document.querySelectorAll('*').length,
              dcl: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
            })""")
            data.update(case=name, run=run + 1, errors=errors)
            data["idleMs"] = {
                key: round((after[key] - before[key]) * 1000, 2)
                for key in ("TaskDuration", "ScriptDuration", "LayoutDuration", "RecalcStyleDuration")
            }
            data["cssBytes"] = sum(r["bytes"] for r in data["resources"] if r["path"].endswith(".css"))
            results.append(data)
            print(json.dumps({k: data[k] for k in ("case", "run", "ready", "cssBytes", "draws", "idleMs")}), flush=True)
            if args.verify:
                assert not errors, errors
                assert data["draws"].get("cursor", 0) == 0, f"Idle cursor still repaints: {name}"
                if effects == "quiet" or reduced:
                    assert data["draws"].get("particles", 0) == 0, f"Static particles still repaint: {name}"
                if name.startswith("home"):
                    assert data["draws"].get("vortex", 0) == 0, "Hidden main-hall vortex still repaints"
            context.close()
    browser.close()
args.report.parent.mkdir(parents=True, exist_ok=True)
args.report.write_text(json.dumps({"environment": "Local Chromium, unthrottled static HTTP, cold browser contexts; 2 s idle sample", "url": args.url, "results": results}, ensure_ascii=False, indent=2) + "\n")
