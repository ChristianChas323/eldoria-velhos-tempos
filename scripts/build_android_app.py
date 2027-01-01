#!/usr/bin/env python3
"""
Eldoria: Velhos Tempos — Android APK & GitHub OTA Manifest Builder (pure Python + PIL).
- --manifest-only: generates app_update.json with SHA-256 + byte sizes for every tracked runtime file.
- default: generates app_update.json, all mipmap densities + adaptive icons + splash emblem,
  writes Android XML resources & AndroidManifest.xml, stages assets, compiles (aapt2 + javac + d8),
  aligns (zipalign), signs (apksigner v1/v2/v3 via env vars — never hardcoded passwords!), and verifies.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANDROID_DIR = os.path.join(ROOT, "android_app")
BUILD_DIR = os.path.join(ANDROID_DIR, "build")
ASSETS_STAGE = os.path.join(ANDROID_DIR, "assets")
RES_DIR = os.path.join(ANDROID_DIR, "res")
DIST_DIR = os.path.join(ROOT, "dist")
OUT_APK = os.path.join(DIST_DIR, "Eldoria_Velhos_Tempos.apk")
UPDATE_JSON = os.path.join(ROOT, "app_update.json")
ICON_SRC = os.path.join(ROOT, "icon-512.png")
INDEX_HTML = os.path.join(ROOT, "index.html")
MAIN_JAVA = os.path.join(ANDROID_DIR, "src", "com", "eldoria", "velhostempos", "MainActivity.java")

PKG_NAME = "com.eldoria.velhostempos"
BG_HEX = "#0b0913"
GITHUB_REPO = "ChristianChas323/eldoria-velhos-tempos"
GITHUB_PAGES_BASE = f"https://christianchas323.github.io/eldoria-velhos-tempos/"
GITHUB_RAW_BASE = f"https://raw.githubusercontent.com/{GITHUB_REPO}/main/"
APK_RELEASE_URL = f"https://github.com/{GITHUB_REPO}/releases/latest/download/Eldoria_Velhos_Tempos.apk"
MIN_NATIVE_VERSION_CODE = 51

DENSITIES = [
    ("mdpi", 48, 108),
    ("hdpi", 72, 162),
    ("xhdpi", 96, 216),
    ("xxhdpi", 144, 324),
    ("xxxhdpi", 192, 432),
]

ROOT_RUNTIME_FILES = [
    "index.html",
    "manifest.webmanifest",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
    "apple-touch-icon.png",
]


def read_build_meta():
    txt = open(INDEX_HTML, "r", encoding="utf-8").read()
    m = re.search(r'"versionCode"\s*:\s*(\d+)\s*,\s*"versionName"\s*:\s*"([^"]+)"', txt)
    if not m:
        raise RuntimeError("Could not parse versionCode/versionName from index.html")
    return int(m.group(1)), m.group(2)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def collect_runtime_files():
    rels = []
    for fn in ROOT_RUNTIME_FILES:
        if os.path.isfile(os.path.join(ROOT, fn)):
            rels.append(fn)
    for folder in ("assets", "media"):
        d = os.path.join(ROOT, folder)
        if not os.path.isdir(d):
            continue
        for dp, _, fns in os.walk(d):
            for fn in sorted(fns):
                full = os.path.join(dp, fn)
                rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
                rels.append(rel)
    return sorted(set(rels))


def generate_update_manifest(version_code, version_name, notes=None):
    files_map = {}
    total_bytes = 0
    for rel in collect_runtime_files():
        full = os.path.join(ROOT, rel)
        sz = os.path.getsize(full)
        total_bytes += sz
        files_map[rel] = {
            "sha256": sha256_file(full),
            "size": sz,
        }
    if notes is None and os.path.isfile(UPDATE_JSON):
        try:
            old = json.load(open(UPDATE_JSON, "r", encoding="utf-8"))
            if old.get("versionCode") == version_code and old.get("notes"):
                notes = old["notes"]
        except Exception:
            pass
    manifest = {
        "repo": GITHUB_REPO,
        "versionCode": version_code,
        "versionName": version_name,
        "minNativeVersionCode": MIN_NATIVE_VERSION_CODE,
        "notes": notes or f"Eldoria {version_name}: App Mobile instalável, novo ícone e atualizações automáticas via GitHub.",
        "pagesBaseUrl": GITHUB_PAGES_BASE,
        "rawBaseUrl": GITHUB_RAW_BASE,
        "apkUrl": APK_RELEASE_URL,
        "totalFiles": len(files_map),
        "totalBytes": total_bytes,
        "files": files_map,
    }
    with open(UPDATE_JSON, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(f"OK app_update.json: v{version_name} (code {version_code}), {len(files_map)} files, {total_bytes/1024/1024:.2f} MB")
    return manifest


def find_sdk_paths():
    sdk_root = os.environ.get("ANDROID_SDK_ROOT") or os.environ.get("ANDROID_HOME") or "/opt/android-sdk"
    bt_dir = os.path.join(sdk_root, "build-tools")
    pl_dir = os.path.join(sdk_root, "platforms")
    if not os.path.isdir(bt_dir) or not os.path.isdir(pl_dir):
        raise RuntimeError(f"Android SDK not found under {sdk_root}")
    bts = sorted(os.listdir(bt_dir))
    pls = sorted(os.listdir(pl_dir))
    # Prefer 35.0.0 / android-35 when available
    bt = "35.0.0" if "35.0.0" in bts else bts[-1]
    pl = "android-35" if "android-35" in pls else pls[-1]
    build_tools = os.path.join(bt_dir, bt)
    android_jar = os.path.join(pl_dir, pl, "android.jar")
    return {
        "aapt2": os.path.join(build_tools, "aapt2"),
        "d8": os.path.join(build_tools, "d8"),
        "zipalign": os.path.join(build_tools, "zipalign"),
        "apksigner": os.path.join(build_tools, "apksigner"),
        "android_jar": android_jar,
    }


def make_circle_mask(size):
    ss = size * 4
    m = Image.new("L", (ss, ss), 0)
    ImageDraw.Draw(m).ellipse((0, 0, ss - 1, ss - 1), fill=255)
    return m.resize((size, size), Image.Resampling.LANCZOS)


def make_rounded_mask(size, r_ratio=0.18):
    ss = size * 4
    m = Image.new("L", (ss, ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, ss - 1, ss - 1), radius=int(ss * r_ratio), fill=255)
    return m.resize((size, size), Image.Resampling.LANCZOS)


def make_feather_mask(size, feather_ratio=0.08):
    m = Image.new("L", (size, size), 255)
    px = m.load()
    f = max(4.0, size * feather_ratio)
    for y in range(size):
        dy = min(y, size - 1 - y)
        ay = 1.0 if dy >= f else dy / f
        for x in range(size):
            dx = min(x, size - 1 - x)
            ax = 1.0 if dx >= f else dx / f
            a = ax * ay
            a = a * a * (3.0 - 2.0 * a)
            px[x, y] = int(round(a * 255))
    return m


def generate_android_icons():
    if not os.path.isfile(ICON_SRC):
        raise FileNotFoundError(f"Missing icon source: {ICON_SRC}")
    src_rgb = Image.open(ICON_SRC).convert("RGB")
    w, h = src_rgb.size
    side = min(w, h)
    src_rgb = src_rgb.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    src_rgba = src_rgb.convert("RGBA")

    for dens, legacy_px, fg_px in DENSITIES:
        out_dir = os.path.join(RES_DIR, f"mipmap-{dens}")
        os.makedirs(out_dir, exist_ok=True)

        sq = src_rgba.resize((legacy_px, legacy_px), Image.Resampling.LANCZOS)
        sq_out = Image.new("RGBA", (legacy_px, legacy_px), (0, 0, 0, 0))
        sq_out.paste(sq, (0, 0), make_rounded_mask(legacy_px, 0.18))
        sq_out.save(os.path.join(out_dir, "ic_launcher.png"), "PNG", optimize=True)

        rnd_out = Image.new("RGBA", (legacy_px, legacy_px), (0, 0, 0, 0))
        rnd_out.paste(sq, (0, 0), make_circle_mask(legacy_px))
        rnd_out.save(os.path.join(out_dir, "ic_launcher_round.png"), "PNG", optimize=True)

        art_px = int(round(fg_px * 0.72))
        art_scaled = src_rgba.resize((art_px, art_px), Image.Resampling.LANCZOS)
        fg = Image.new("RGBA", (fg_px, fg_px), (0, 0, 0, 0))
        off = (fg_px - art_px) // 2
        fg.paste(art_scaled, (off, off), make_feather_mask(art_px, 0.09))
        fg.save(os.path.join(out_dir, "ic_launcher_foreground.png"), "PNG", optimize=True)

    anydpi = os.path.join(RES_DIR, "mipmap-anydpi-v26")
    os.makedirs(anydpi, exist_ok=True)
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
"""
    for fn in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(anydpi, fn), "w", encoding="utf-8") as f:
            f.write(adaptive_xml)

    nodpi = os.path.join(RES_DIR, "mipmap-nodpi")
    os.makedirs(nodpi, exist_ok=True)
    emb_sz = 256
    emb_src = src_rgba.resize((emb_sz, emb_sz), Image.Resampling.LANCZOS)
    emb = Image.new("RGBA", (emb_sz, emb_sz), (0, 0, 0, 0))
    emb.paste(emb_src, (0, 0), make_circle_mask(emb_sz))
    # Subtle golden ring
    ImageDraw.Draw(emb).ellipse((3, 3, emb_sz - 4, emb_sz - 4), outline=(228, 184, 92, 220), width=4)
    emb.save(os.path.join(nodpi, "splash_emblem.png"), "PNG", optimize=True)
    print("OK generated Android mipmaps, adaptive XMLs, and splash_emblem.png")


def write_android_resources(version_code, version_name):
    values_dir = os.path.join(RES_DIR, "values")
    values_v28_dir = os.path.join(RES_DIR, "values-v28")
    drawable_dir = os.path.join(RES_DIR, "drawable")
    for d in (values_dir, values_v28_dir, drawable_dir):
        os.makedirs(d, exist_ok=True)

    with open(os.path.join(values_dir, "strings.xml"), "w", encoding="utf-8") as f:
        f.write("""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Eldoria: Velhos Tempos</string>
    <string name="launcher_name">Eldoria</string>
</resources>
""")

    with open(os.path.join(values_dir, "colors.xml"), "w", encoding="utf-8") as f:
        f.write(f"""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">{BG_HEX}</color>
    <color name="eldoria_bg">{BG_HEX}</color>
</resources>
""")

    with open(os.path.join(drawable_dir, "launch_splash.xml"), "w", encoding="utf-8") as f:
        f.write("""<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/eldoria_bg" />
    <item
        android:width="148dp"
        android:height="148dp"
        android:gravity="center">
        <bitmap
            android:gravity="center"
            android:src="@mipmap/splash_emblem" />
    </item>
</layer-list>
""")

    with open(os.path.join(values_dir, "styles.xml"), "w", encoding="utf-8") as f:
        f.write("""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="EldoriaTheme" parent="@android:style/Theme.DeviceDefault.NoActionBar">
        <item name="android:windowBackground">@drawable/launch_splash</item>
        <item name="android:colorBackground">@color/eldoria_bg</item>
        <item name="android:windowFullscreen">true</item>
        <item name="android:statusBarColor">@color/eldoria_bg</item>
        <item name="android:navigationBarColor">@color/eldoria_bg</item>
    </style>
</resources>
""")

    with open(os.path.join(values_v28_dir, "styles.xml"), "w", encoding="utf-8") as f:
        f.write("""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="EldoriaTheme" parent="@android:style/Theme.DeviceDefault.NoActionBar">
        <item name="android:windowBackground">@drawable/launch_splash</item>
        <item name="android:colorBackground">@color/eldoria_bg</item>
        <item name="android:windowFullscreen">true</item>
        <item name="android:statusBarColor">@color/eldoria_bg</item>
        <item name="android:navigationBarColor">@color/eldoria_bg</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
    </style>
</resources>
""")

    with open(os.path.join(ANDROID_DIR, "AndroidManifest.xml"), "w", encoding="utf-8") as f:
        f.write(f"""<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="{PKG_NAME}"
    android:versionCode="{version_code}"
    android:versionName="{version_name}">

    <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="35" />

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.VIBRATE" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="false"
        android:theme="@style/EldoriaTheme"
        android:usesCleartextTraffic="false"
        android:enableOnBackInvokedCallback="true">

        <activity
            android:name=".MainActivity"
            android:label="@string/launcher_name"
            android:exported="true"
            android:launchMode="singleTask"
            android:hardwareAccelerated="true"
            android:configChanges="orientation|screenSize|screenLayout|smallestScreenSize|keyboardHidden|keyboard|navigation|uiMode"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="eldoria" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="christianchas323.github.io" android:pathPrefix="/eldoria-velhos-tempos" />
            </intent-filter>
        </activity>

    </application>
</manifest>
""")

    # Sync bundled version constants inside MainActivity.java so OTA stale-purge is exact
    if os.path.isfile(MAIN_JAVA):
        java_txt = open(MAIN_JAVA, "r", encoding="utf-8").read()
        java_txt = re.sub(
            r"private static final int BUNDLED_VERSION_CODE = \d+;",
            f"private static final int BUNDLED_VERSION_CODE = {version_code};",
            java_txt,
        )
        java_txt = re.sub(
            r'private static final String BUNDLED_VERSION_NAME = "[^"]+";',
            f'private static final String BUNDLED_VERSION_NAME = "{version_name}";',
            java_txt,
        )
        open(MAIN_JAVA, "w", encoding="utf-8").write(java_txt)
    print(f"OK Android XMLs, launch_splash.xml, and AndroidManifest.xml (v{version_name} / code {version_code})")


def stage_assets():
    if os.path.exists(ASSETS_STAGE):
        shutil.rmtree(ASSETS_STAGE)
    os.makedirs(ASSETS_STAGE, exist_ok=True)
    to_copy = collect_runtime_files() + ["app_update.json"]
    total = 0
    for rel in to_copy:
        src = os.path.join(ROOT, rel)
        dst = os.path.join(ASSETS_STAGE, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
        total += os.path.getsize(dst)
    print(f"OK staged {len(to_copy)} offline assets into android_app/assets ({total/1024/1024:.2f} MB)")


def run(cmd):
    print("  $", " ".join(cmd))
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({res.returncode}):\nSTDOUT:\n{res.stdout}\nSTDERR:\n{res.stderr}")
    if res.stdout.strip():
        for line in res.stdout.strip().splitlines()[:40]:
            print("   ", line)
    return res


def ensure_keystore():
    ks_path = os.environ.get("ELDORIA_KEYSTORE_PATH") or os.path.join(BUILD_DIR, "debug_fallback.jks")
    ks_pass = os.environ.get("ELDORIA_KEYSTORE_PASS") or "androiddebug"
    os.environ["ELDORIA_KEYSTORE_PASS"] = ks_pass
    ks_alias = os.environ.get("ELDORIA_KEY_ALIAS") or "eldoria_debug"
    if not os.path.isfile(ks_path):
        if os.environ.get("ELDORIA_KEYSTORE_PATH"):
            raise FileNotFoundError(f"ELDORIA_KEYSTORE_PATH not found: {ks_path}")
        print("WARN: ELDORIA_KEYSTORE_PATH not set — generating temporary fallback keystore in android_app/build/.")
        os.makedirs(os.path.dirname(ks_path), exist_ok=True)
        run([
            "keytool", "-genkeypair", "-v",
            "-keystore", ks_path,
            "-storepass:env", "ELDORIA_KEYSTORE_PASS",
            "-keypass:env", "ELDORIA_KEYSTORE_PASS",
            "-alias", ks_alias,
            "-keyalg", "RSA",
            "-keysize", "2048",
            "-validity", "10000",
            "-dname", "CN=Eldoria Velhos Tempos, OU=Eldoria, O=Eldoria, L=Sao Paulo, S=SP, C=BR",
        ])
    return ks_path, ks_pass, ks_alias


def compile_and_sign(version_code, version_name):
    sdk = find_sdk_paths()
    if os.path.exists(BUILD_DIR):
        shutil.rmtree(BUILD_DIR)
    os.makedirs(BUILD_DIR, exist_ok=True)
    os.makedirs(DIST_DIR, exist_ok=True)

    res_zip = os.path.join(BUILD_DIR, "compiled_res.zip")
    gen_java = os.path.join(BUILD_DIR, "gen")
    classes_dir = os.path.join(BUILD_DIR, "classes")
    dex_dir = os.path.join(BUILD_DIR, "dex")
    unaligned = os.path.join(BUILD_DIR, "eldoria_unaligned.apk")
    aligned = os.path.join(BUILD_DIR, "eldoria_aligned.apk")
    for d in (gen_java, classes_dir, dex_dir):
        os.makedirs(d, exist_ok=True)

    print("[1/6] aapt2 compile")
    run([sdk["aapt2"], "compile", "--dir", RES_DIR, "-o", res_zip])

    print("[2/6] aapt2 link")
    run([
        sdk["aapt2"], "link",
        "-I", sdk["android_jar"],
        "--manifest", os.path.join(ANDROID_DIR, "AndroidManifest.xml"),
        "-A", ASSETS_STAGE,
        "--java", gen_java,
        "--min-sdk-version", "24",
        "--target-sdk-version", "35",
        "--version-code", str(version_code),
        "--version-name", version_name,
        "-0", "webp",
        "-0", "mp3",
        "-o", unaligned,
        res_zip,
    ])

    print("[3/6] javac")
    srcs = []
    for base in (os.path.join(ANDROID_DIR, "src"), gen_java):
        for dp, _, fns in os.walk(base):
            for fn in fns:
                if fn.endswith(".java"):
                    srcs.append(os.path.join(dp, fn))
    run([
        "javac", "-source", "11", "-target", "11",
        "-Xlint:-options", "-encoding", "UTF-8",
        "-classpath", sdk["android_jar"],
        "-d", classes_dir,
        *srcs,
    ])

    print("[4/6] d8")
    clss = []
    for dp, _, fns in os.walk(classes_dir):
        for fn in fns:
            if fn.endswith(".class"):
                clss.append(os.path.join(dp, fn))
    run([
        sdk["d8"], "--release", "--min-api", "24",
        "--lib", sdk["android_jar"],
        "--output", dex_dir,
        *clss,
    ])
    dex_path = os.path.join(dex_dir, "classes.dex")
    if not os.path.isfile(dex_path):
        raise RuntimeError("d8 did not produce classes.dex")
    with zipfile.ZipFile(unaligned, "a", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(dex_path, "classes.dex")

    print("[5/6] zipalign")
    run([sdk["zipalign"], "-p", "-f", "4", unaligned, aligned])

    print("[6/6] apksigner")
    ks_path, _ks_pass, ks_alias = ensure_keystore()
    run([
        sdk["apksigner"], "sign",
        "--ks", ks_path,
        "--ks-pass", "env:ELDORIA_KEYSTORE_PASS",
        "--ks-key-alias", ks_alias,
        "--key-pass", "env:ELDORIA_KEYSTORE_PASS",
        "--v1-signing-enabled", "true",
        "--v2-signing-enabled", "true",
        "--v3-signing-enabled", "true",
        "--out", OUT_APK,
        aligned,
    ])

    print("[VERIFY] apksigner verify")
    run([sdk["apksigner"], "verify", "--verbose", "--print-certs", OUT_APK])
    print("[VERIFY] aapt2 dump badging")
    run([sdk["aapt2"], "dump", "badging", OUT_APK])
    print(f"SUCCESS APK: {OUT_APK} ({os.path.getsize(OUT_APK)/1024/1024:.2f} MB)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest-only", action="store_true", help="Only generate app_update.json")
    ap.add_argument("--notes", type=str, default=None, help="Release notes for app_update.json")
    args = ap.parse_args()

    ver_code, ver_name = read_build_meta()
    generate_update_manifest(ver_code, ver_name, notes=args.notes)
    if args.manifest_only:
        return

    generate_android_icons()
    write_android_resources(ver_code, ver_name)
    stage_assets()
    compile_and_sign(ver_code, ver_name)


if __name__ == "__main__":
    main()
