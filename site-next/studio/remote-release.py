"""Private receiver for an approved static release, executed over SSH."""

import ctypes
import fcntl
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path
from urllib.parse import quote, urlsplit
from uuid import uuid4


HOME_PAGES = ("zh/index.html", "en/index.html")
CHECK_PAGES = (*HOME_PAGES, "zh/projects/index.html", "en/projects/index.html", "sitemap.xml")
UPLOAD_PATTERN = r"/tmp/nocturnal-studio-[a-z0-9_]{8}"
PATH_PATTERN = r"[A-Za-z0-9_-][A-Za-z0-9_.-]*(?:/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*"
AT_FDCWD = -100
RENAME_EXCHANGE = 2


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    with path.open("rb") as source:
        checksum = hashlib.sha256()
        for block in iter(lambda: source.read(1024 * 1024), b""):
            checksum.update(block)
        return checksum.hexdigest()


def check_root(root):
    if not root.is_absolute() or not root.is_dir() or root.resolve() != root:
        raise ValueError("找不到配置中的真实站点目录，请核对 STUDIO_SYNC_ROOT。")
    if not (root / HOME_PAGES[0]).is_file() or not (root / HOME_PAGES[1]).is_file():
        raise ValueError("站点目录缺少中英文首页，请核对发布路径。")
    if not os.access(root.parent, os.W_OK | os.X_OK):
        raise PermissionError("发布账号无法写入站点目录的上一级，请核对权限或现有的非交互 sudo 配置。")


def fingerprint(root):
    info = root.stat()
    pages = [file_digest(root / path) for path in HOME_PAGES]
    return digest(":".join(map(str, (info.st_dev, info.st_ino, *pages))).encode())


def exchange_function():
    if sys.platform != "linux":
        raise OSError("生产服务器需要 Linux 的目录原子交换功能。")
    exchange = getattr(ctypes.CDLL(None, use_errno=True), "renameat2", None)
    if exchange is None:
        raise OSError("服务器上的 libc 不提供 renameat2 目录交换。")
    exchange.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint]
    exchange.restype = ctypes.c_int
    return exchange


def atomic_exchange(left, right):
    if exchange_function()(AT_FDCWD, os.fsencode(left), AT_FDCWD, os.fsencode(right), RENAME_EXCHANGE) != 0:
        error = ctypes.get_errno()
        raise OSError(error, "无法原子切换目录。" + os.strerror(error))


def verify_http(site, paths, *, loopback):
    url = urlsplit(site)
    base = [
        "curl", "--disable", "--fail", "--silent", "--show-error",
        "--connect-timeout", "4", "--max-time", "9", "--noproxy", "*",
        "--header", "Accept-Encoding: identity", "--header", "Cache-Control: no-cache",
    ]
    if loopback:
        base += ["--resolve", f"{url.hostname}:{url.port or 443}:127.0.0.1"]
    for path, expected in paths.items():
        route = path[:-len("index.html")] if path.endswith("/index.html") else path
        url_path = "/" + quote(route) + "?studio=" + uuid4().hex
        response = subprocess.run([*base, site + url_path], capture_output=True, check=False)
        label = "服务器本机 HTTPS" if loopback else "公网 HTTPS"
        if response.returncode:
            detail = response.stderr.decode(errors="replace").strip()
            raise RuntimeError(f"{label}验收失败（/{route}）。{detail}")
        if digest(response.stdout) != expected:
            raise RuntimeError(f"{label}返回的 /{route} 与发布文件不一致。")


def preflight(root, site):
    check_root(root)
    exchange_function()
    if shutil.which("curl") is None:
        raise OSError("服务器需要 curl 来核对 HTTPS。")
    verify_http(site, {path: file_digest(root / path) for path in HOME_PAGES}, loopback=True)
    return {"current": fingerprint(root)}


def upload_directory(value):
    directory = Path(value)
    if not re.fullmatch(UPLOAD_PATTERN, value) or not directory.is_dir() or directory.is_symlink():
        raise ValueError("找不到这个候选的临时上传目录。")
    return directory


def read_checksums(path):
    checksums = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        match = re.fullmatch(r"([0-9a-f]{64})  (" + PATH_PATTERN + r")", line)
        if match is None or match[2] in checksums:
            raise ValueError("文件校验清单包含无效或重复的路径。")
        checksums[match[2]] = match[1]
    if not all(path in checksums for path in (*CHECK_PAGES, "index.html", "404.html")):
        raise ValueError("候选包缺少站点入口。")
    return checksums


def verify_upload(upload, site, archive_sha, tree_sha):
    filenames = ("release.tar.gz", "release.tar.gz.sha256", "release-files.sha256", "release-manifest.json")
    archive, sum_file, contents, manifest_file = [upload / name for name in filenames]
    if any(not path.is_file() or path.is_symlink() for path in (archive, sum_file, contents, manifest_file)):
        raise ValueError("上传不完整，请重新同步。")
    manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
    if (
        manifest["site"] != site
        or manifest["releaseSha256"] != archive_sha
        or manifest["treeSha256"] != tree_sha
        or sum_file.read_text(encoding="utf-8").rstrip() != f"{archive_sha}  release.tar.gz"
        or file_digest(archive) != archive_sha
        or file_digest(contents) != tree_sha
    ):
        raise ValueError("服务器收到的文件与批准的候选包不一致。")
    checksums = read_checksums(contents)
    if manifest["files"] != len(checksums):
        raise ValueError("候选包里的文件数与清单不一致。")
    return archive, checksums


def extract_archive(archive, checksums, destination):
    seen = set()
    with tarfile.open(archive, "r|gz") as bundle:
        for member in bundle:
            name = member.name
            if (
                name not in checksums or name in seen or member.sparse
                or member.type not in (tarfile.REGTYPE, tarfile.AREGTYPE)
            ):
                raise ValueError("候选包包含清单之外的文件、链接或重复条目。")
            if member.size > shutil.disk_usage(destination).free:
                raise OSError("服务器空间不足，无法解包。")
            seen.add(name)
            target = destination / name
            target.parent.mkdir(parents=True, exist_ok=True)
            checksum = hashlib.sha256()
            with bundle.extractfile(member) as source, target.open("xb") as output:
                for block in iter(lambda: source.read(1024 * 1024), b""):
                    checksum.update(block)
                    output.write(block)
            if checksum.hexdigest() != checksums[name]:
                raise ValueError(f"解包校验失败（{name}）。")
    if seen != checksums.keys():
        raise ValueError("候选包未包含清单中的全部文件。")


def switch_release(root, prepared, site, checksums, previous):
    if fingerprint(root) != previous:
        raise RuntimeError("线上版本在准备期间发生变化，请重新同步。")
    backup = root.parent / f".{root.name}-rollback-studio-{uuid4().hex}"
    new_inode = prepared.stat().st_ino
    try:
        prepared.chmod(0o755)
        prepared.rename(backup)
        atomic_exchange(root, backup)
        local = {path: checksums[path] for path in CHECK_PAGES}
        asset = next((path for path in checksums if path.startswith("_astro/") and path.endswith(".css")), None)
        if asset:
            local[asset] = checksums[asset]
        verify_http(site, local, loopback=True)
        verify_http(site, {path: local[path] for path in HOME_PAGES}, loopback=False)
    except BaseException as error:
        if root.stat().st_ino == new_inode:
            try:
                atomic_exchange(root, backup)
                if fingerprint(root) != previous:
                    raise RuntimeError("恢复后线上目录摘要不符。")
            except BaseException as rollback_error:
                raise RuntimeError(f"线上验收失败，自动回滚也失败。保留目录 {backup}。{rollback_error}") from error
            shutil.rmtree(backup, ignore_errors=True)
            raise RuntimeError(f"线上验收失败，已切回上一个版本。{error}") from error
        shutil.rmtree(backup, ignore_errors=True)
        raise
    return {
        "state": "published", "rollbackPath": str(backup), "site": site,
        "verified": {"local": list(local), "public": list(HOME_PAGES)},
    }


def stage_or_publish(mode, root, site, upload, archive_sha, tree_sha, previous):
    check_root(root)
    archive, checksums = verify_upload(upload, site, archive_sha, tree_sha)
    if mode == "publish":
        lock_path = root.parent / f".{root.name}.studio.lock"
        file_descriptor = os.open(lock_path, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
        with os.fdopen(file_descriptor, "rb") as lock:
            try:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as error:
                raise RuntimeError("这个站点已有同步任务，请稍后再试。") from error
            if fingerprint(root) != previous:
                raise RuntimeError("线上版本在上传期间发生变化，请重新同步。")
            return prepare_release(mode, root, site, archive, checksums, archive_sha, previous)
    return prepare_release(mode, root, site, archive, checksums, archive_sha, previous)


def prepare_release(mode, root, site, archive, checksums, archive_sha, previous):
    prepared = Path(tempfile.mkdtemp(prefix=f".{root.name}-studio-candidate-", dir=root.parent))
    try:
        extract_archive(archive, checksums, prepared)
        if mode == "stage":
            return {"state": "staged", "sha256": archive_sha, "stagedPath": str(prepared), "files": len(checksums)}
        return {**switch_release(root, prepared, site, checksums, previous), "sha256": archive_sha}
    except BaseException:
        shutil.rmtree(prepared, ignore_errors=True)
        raise


def interrupted(_signal, _frame):
    raise InterruptedError("SSH 发布操作中断。")


def main():
    os.umask(0o022)
    for signum in (signal.SIGHUP, signal.SIGTERM, signal.SIGINT):
        signal.signal(signum, interrupted)
    operation, *args = sys.argv[1:]
    try:
        if operation == "preflight":
            result = preflight(Path(args[0]), args[1])
        elif operation == "allocate":
            result = {"uploadPath": tempfile.mkdtemp(prefix="nocturnal-studio-", dir="/tmp")}
        elif operation == "cleanup":
            shutil.rmtree(upload_directory(args[0]))
            result = {"removed": True}
        elif operation in ("stage", "publish"):
            root, site, upload_path, archive_sha, tree_sha, previous = args
            result = stage_or_publish(operation, Path(root), site, upload_directory(upload_path), archive_sha, tree_sha, previous)
        else:
            raise ValueError("未知的发布操作。")
    except (Exception, KeyboardInterrupt) as error:
        result = {"error": str(error)}
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
