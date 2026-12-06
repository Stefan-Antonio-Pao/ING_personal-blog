"""Compare the previous release and the candidate with cold mobile Chromium visits."""

from argparse import ArgumentParser
from contextlib import ExitStack, contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from statistics import median
from threading import Thread
from time import monotonic

from playwright.sync_api import sync_playwright


PROBE = """(() => {
  const metrics = window.siteBenchmark = {lcpMs: null, lcpTarget: null, cls: 0};
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      metrics.lcpMs = entry.startTime;
      metrics.lcpTarget = entry.url ? new URL(entry.url).pathname : entry.element?.tagName ?? null;
    }
  }).observe({type: 'largest-contentful-paint', buffered: true});
  let sessionStart = 0, previous = 0, sessionValue = 0;
  new PerformanceObserver(list => {
    for (const shift of list.getEntries()) {
      if (shift.hadRecentInput) continue;
      if (!previous || shift.startTime - previous >= 1000 || shift.startTime - sessionStart >= 5000) {
        sessionStart = shift.startTime;
        sessionValue = 0;
      }
      previous = shift.startTime;
      sessionValue += shift.value;
      metrics.cls = Math.max(metrics.cls, sessionValue);
    }
  }).observe({type: 'layout-shift', buffered: true});
})();"""

READ = """() => {
  const resources = performance.getEntriesByType('resource').map(entry => ({
    url: new URL(entry.name).pathname, type: entry.initiatorType,
    decodedBytes: entry.decodedBodySize, encodedBytes: entry.encodedBodySize,
  }));
  const size = (pattern) => resources.filter(entry => pattern.test(entry.url))
    .reduce((total, entry) => total + entry.decodedBytes, 0);
  return {
    ...window.siteBenchmark,
    dclMs: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
    cssDecodedBytes: size(/\\.css$/i),
    jsDecodedBytes: size(/\\.m?js$/i),
    imageDecodedBytes: size(/\\.(avif|jpe?g|png|svg|webp|gif)$/i),
    resources,
  };
}"""

MOBILE = {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 2,
          "is_mobile": True, "has_touch": True, "color_scheme": "light"}
NETWORK = {"offline": False, "latency": 150, "downloadThroughput": 200_000,
           "uploadThroughput": 93_750, "connectionType": "cellular4g"}
CPU_RATE = 4
SAMPLE_MS = 6000
ASSET_TYPES = {"script", "stylesheet", "image", "font"}


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


@contextmanager
def origin_for(argument: str):
    if argument.startswith(("http://", "https://")):
        yield argument
        return
    directory = Path(argument).resolve()
    if not (directory / "zh/index.html").is_file():
        raise ValueError(f"{directory} is missing zh/index.html")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(directory))) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            worker.join()


def visit(browser, origin: str, route: str, run: int) -> dict:
    context = browser.new_context(**MOBILE)
    try:
        context.add_init_script(PROBE)
        page = context.new_page()
        errors: list[str] = []
        failed_resources: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        def reject_asset(request, detail):
            if request.resource_type in ASSET_TYPES and request.url.startswith(origin.rstrip("/") + "/"):
                failed_resources.append(f"{request.url}: {detail}")
        page.on("requestfailed", lambda request: reject_asset(request, request.failure))
        page.on("response", lambda response: reject_asset(response.request, response.status) if response.status >= 400 else None)
        protocol = context.new_cdp_session(page)
        protocol.send("Network.enable")
        protocol.send("Network.setCacheDisabled", {"cacheDisabled": True})
        protocol.send("Network.emulateNetworkConditions", NETWORK)
        protocol.send("Emulation.setCPUThrottlingRate", {"rate": CPU_RATE})
        start = monotonic()
        response = page.goto(origin.rstrip("/") + route, wait_until="load")
        if response is None or not response.ok:
            raise RuntimeError(f"{origin}{route} did not return a successful document")
        remaining = SAMPLE_MS - (monotonic() - start) * 1000
        if remaining > 0:
            page.wait_for_timeout(remaining)
        if failed_resources:
            raise RuntimeError(f"Failed cached or loaded resources at {origin}{route}: {failed_resources}")
        values = page.evaluate(READ)
        return {**values, "run": run, "pageErrors": errors, "sampleMs": round((monotonic() - start) * 1000)}
    finally:
        context.close()


def summarize(samples: list[dict]) -> dict:
    stats = {}
    for name in ("lcpMs", "cls", "dclMs", "cssDecodedBytes", "jsDecodedBytes", "imageDecodedBytes"):
        values = [entry[name] for entry in samples if entry[name] is not None]
        stats[name] = round(median(values), 3) if values else None
    return stats


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("baseline", help="Previous release's extracted directory or HTTP origin")
    parser.add_argument("candidate", help="Candidate's extracted directory or HTTP origin")
    parser.add_argument("--route", default="/zh/")
    parser.add_argument("--runs", type=int, default=5)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "output/performance.json")
    parser.add_argument("--chrome", type=Path, default=Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
    args = parser.parse_args()
    if args.runs < 1:
        parser.error("--runs must be positive")
    with ExitStack() as stack:
        origins = {
            "baseline": stack.enter_context(origin_for(args.baseline)),
            "candidate": stack.enter_context(origin_for(args.candidate)),
        }
        results = {label: [] for label in origins}
        playwright = stack.enter_context(sync_playwright())
        launch_options = {"executable_path": str(args.chrome)} if args.chrome.is_file() else {}
        browser = playwright.chromium.launch(headless=True, **launch_options)
        try:
            for run in range(1, args.runs + 1):
                order = list(origins) if run % 2 else list(reversed(origins))
                for label in order:
                    data = visit(browser, origins[label], args.route, run)
                    results[label].append(data)
                    print(f"{label} {run}: LCP {data['lcpMs']} ms, CLS {data['cls']:.3f}, errors {len(data['pageErrors'])}", flush=True)
            report = {
                "chromium": browser.version, "origins": origins, "route": args.route,
                "viewport": MOBILE, "network": NETWORK, "cpuRate": CPU_RATE,
                "cache": "fresh browser context and cache disabled for each run",
                "sampleMs": SAMPLE_MS,
                "median": {label: summarize(entries) for label, entries in results.items()},
                "runs": results,
            }
        finally:
            browser.close()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report["median"], indent=2))
    print(args.output)


if __name__ == "__main__":
    main()
