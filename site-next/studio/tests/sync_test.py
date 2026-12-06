"""Exercise the SSH publication protocol against an isolated local fixture."""

import fcntl
import hashlib
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path


STUDIO = Path(__file__).resolve().parents[1]
SITE = "https://example.test"
ROUTES = (
    "404.html", "index.html", "sitemap.xml", "zh/index.html", "en/index.html",
    "zh/projects/index.html", "en/projects/index.html", "_astro/example.css",
)


SSH = """import json, shlex, sys
namespace = {"__name__": "__sync_test__"}
exec(compile(sys.stdin.read(), "remote-release.py", "exec"), namespace)

def swap(left, right):
    temporary = left.with_name("sync-test-swap")
    left.rename(temporary)
    right.rename(left)
    temporary.rename(right)

namespace["exchange_function"] = lambda: None
namespace["atomic_exchange"] = swap
command = shlex.split(sys.argv[-1])
assert command[:2] == ["python3", "-"], command
assert "StrictHostKeyChecking=yes" in sys.argv
sys.argv = ["remote-release.py", *command[2:]]
namespace["main"]()
"""

SCP = """import shutil, sys
from pathlib import Path
assert "StrictHostKeyChecking=yes" in sys.argv
destination = Path(sys.argv[-1].split(":", 1)[1])
for value in sys.argv[-5:-1]:
    shutil.copyfile(value, destination / Path(value).name)
"""

CURL = """import os, sys
from pathlib import Path
from urllib.parse import urlsplit
path = urlsplit(sys.argv[-1]).path.lstrip("/")
if path.endswith("/"): path += "index.html"
data = (Path(os.environ["STUDIO_SYNC_ROOT"]) / path).read_bytes()
if os.getenv("SYNC_TEST_PUBLIC_FAILURE") == "1" and "--resolve" not in sys.argv:
    data = b"incorrect old CDN body"
sys.stdout.buffer.write(data)
"""


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def fixture_package(path, *, link=False):
    path.mkdir()
    archive = path / "release.tar.gz"
    assets = {name: ("candidate " + name + "\n").encode() for name in ROUTES}
    with tarfile.open(archive, "w:gz") as writer:
        for name, data in assets.items():
            info = tarfile.TarInfo(name)
            if link and name == "_astro/example.css":
                info.type = tarfile.SYMTYPE
                info.linkname = "../unrelated"
                writer.addfile(info)
            else:
                info.size = len(data)
                writer.addfile(info, io.BytesIO(data))
    checksum = sha256(archive.read_bytes())
    contents = "".join(f"{sha256(data)}  {name}\n" for name, data in assets.items()).encode()
    (path / "release.tar.gz.sha256").write_text(f"{checksum}  release.tar.gz\n")
    (path / "release-files.sha256").write_bytes(contents)
    (path / "release-manifest.json").write_text(json.dumps({
        "site": SITE, "releaseSha256": checksum, "treeSha256": sha256(contents), "files": len(assets),
    }))
    return checksum


class SyncProtocolTest(unittest.TestCase):
    def setUp(self):
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        self.folder = Path(fixture.name).resolve()
        self.root = self.folder / "site" / "dist"
        for name in ROUTES:
            file = self.root / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text("previous " + name + "\n")
        binaries = self.folder / "bin"
        binaries.mkdir()
        for name, program in (("ssh", SSH), ("scp", SCP), ("curl", CURL)):
            command = binaries / name
            command.write_text(f"#!{sys.executable}\n" + program)
            command.chmod(0o755)
        self.package = self.folder / "release"
        self.digest = fixture_package(self.package)
        self.env = {
            **os.environ, "STUDIO_SYNC_SSH": "fixture", "STUDIO_SYNC_ORIGIN": SITE,
            "STUDIO_SYNC_ROOT": str(self.root), "STUDIO_SYNC_SUDO": "", "SYNC_TEST_PUBLIC_FAILURE": "",
            "PATH": str(binaries) + os.pathsep + os.environ["PATH"],
        }

    def run_sync(self, mode, checksum=None):
        javascript = """
import { checkSyncTarget, syncRelease } from './sync.mjs';
const [mode, packageDir, expectedSha256] = process.argv.slice(1);
try {
  console.log(JSON.stringify(mode === 'check' ? await checkSyncTarget()
    : await syncRelease({packageDir, expectedSha256, stageOnly: mode === 'stage'})));
} catch (error) {
  console.log(JSON.stringify({error: error.message}));
}
"""
        result = subprocess.run(
            ["node", "--input-type=module", "-e", javascript, mode, str(self.package), checksum or self.digest],
            cwd=STUDIO, env=self.env, capture_output=True, check=True, text=True,
        )
        return json.loads(result.stdout)

    def check_previous(self):
        self.assertEqual((self.root / "zh/index.html").read_text(), "previous zh/index.html\n")

    def test_verified_staging_and_publication(self):
        self.assertTrue(self.run_sync("check")["ready"])
        staged = self.run_sync("stage")
        self.assertEqual(staged["state"], "staged")
        self.assertEqual(staged["sha256"], self.digest)
        self.assertEqual(Path(staged["stagedPath"]).stat().st_mode & 0o777, 0o700)
        self.check_previous()

        published = self.run_sync("publish")
        self.assertEqual(published["state"], "published")
        self.assertEqual(published["verified"]["public"], ["zh/index.html", "en/index.html"])
        self.assertEqual((self.root / "zh/index.html").read_text(), "candidate zh/index.html\n")
        rollback = Path(published["rollbackPath"])
        self.assertEqual((rollback / "zh/index.html").read_text(), "previous zh/index.html\n")

    def test_failed_public_verification_rolls_back(self):
        self.env["SYNC_TEST_PUBLIC_FAILURE"] = "1"
        result = self.run_sync("publish")
        self.assertIn("已切回上一个版本", result["error"])
        self.check_previous()
        self.assertFalse(list(self.root.parent.glob(".dist-rollback-studio-*")))

    def test_preserves_live_tree_while_another_publish_holds_lock(self):
        with (self.root.parent / ".dist.studio.lock").open("w") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            self.assertIn("已有同步任务", self.run_sync("publish")["error"])
        self.check_previous()

    def test_approval_digest_and_symlink_are_rejected(self):
        self.assertIn("摘要", self.run_sync("publish", "0" * 64)["error"])
        self.package = self.folder / "link-release"
        self.digest = fixture_package(self.package, link=True)
        self.assertIn("链接或重复条目", self.run_sync("publish")["error"])
        self.check_previous()


if __name__ == "__main__":
    unittest.main()
