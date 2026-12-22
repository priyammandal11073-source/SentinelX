import os
import sys
import time
import shutil
import argparse
import subprocess
from playwright.sync_api import sync_playwright

BASE_URL = os.environ.get("SENTINELX_WEB_URL", "http://localhost:5174")
ADMIN_USER = os.environ.get("SENTINELX_ADMIN_USER", "admin")
ADMIN_PASS = os.environ.get("SENTINELX_ADMIN_PASS", "AdminP@ssw0rd2026!")

FFMPEG_BIN = (
    r"C:\Users\priya\AppData\Local\Microsoft\WinGet\Packages"
    r"\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe"
    r"\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
)
if not os.path.exists(FFMPEG_BIN):
    FFMPEG_BIN = shutil.which("ffmpeg") or "ffmpeg"

ROOT_DIR = r"e:\Projects\SentinelX"
RAW_DIR = os.path.join(ROOT_DIR, "scratch", "raw_walkthrough_video")
os.makedirs(RAW_DIR, exist_ok=True)

SOC_PAGES = [
    ("dashboard", "Command Center"),
    ("alerts", "Alerts"),
    ("incidents", "Incidents"),
    ("endpoints", "Endpoints"),
    ("log-sources", "Log Sources"),
    ("threat-intel", "Threat Intel"),
    ("detection-rules", "Detection Rules"),
    ("events", "Events"),
    ("mitre-attack", "MITRE ATT&CK"),
    ("playbooks", "Playbooks"),
    ("reports", "Reports & Compliance"),
    ("admin", "System Admin"),
    ("ui-audit", "UI Audit"),
    ("settings", "Settings"),
]


def get_scroll_info(page):
    """Find the primary scrollable container (usually <main> inside AppShell)."""
    return page.evaluate(
        """() => {
            const candidates = [];
            const main = document.querySelector('main');
            if (main) candidates.push(main);
            document.querySelectorAll('div, section').forEach(el => {
                const style = window.getComputedStyle(el);
                if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && el.clientHeight >= 300) {
                    candidates.push(el);
                }
            });
            let best = null;
            let bestOverflow = 0;
            for (const el of candidates) {
                const overflow = el.scrollHeight - el.clientHeight;
                if (overflow > bestOverflow) {
                    bestOverflow = overflow;
                    best = el;
                }
            }
            if (best && bestOverflow > 40) {
                return {
                    type: 'element',
                    scrollHeight: best.scrollHeight,
                    clientHeight: best.clientHeight,
                    overflow: bestOverflow,
                };
            }
            const docOverflow = document.documentElement.scrollHeight - window.innerHeight;
            return {
                type: 'window',
                scrollHeight: document.documentElement.scrollHeight,
                clientHeight: window.innerHeight,
                overflow: Math.max(0, docOverflow),
            };
        }"""
    )


def set_scroll_top(page, target_y):
    page.evaluate(
        """(y) => {
            const candidates = [];
            const main = document.querySelector('main');
            if (main) candidates.push(main);
            document.querySelectorAll('div, section').forEach(el => {
                const style = window.getComputedStyle(el);
                if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && el.clientHeight >= 300) {
                    candidates.push(el);
                }
            });
            let best = null;
            let bestOverflow = 0;
            for (const el of candidates) {
                const overflow = el.scrollHeight - el.clientHeight;
                if (overflow > bestOverflow) {
                    bestOverflow = overflow;
                    best = el;
                }
            }
            if (best && bestOverflow > 40) {
                best.scrollTop = y;
            } else {
                window.scrollTo(0, y);
            }
        }""",
        target_y,
    )


def smooth_scroll_range(page, start_y, end_y, duration_sec=4.0, fps=25):
    """Smoothly ease-scroll from start_y to end_y over duration_sec."""
    total_steps = max(1, int(duration_sec * fps))
    step_delay = duration_sec / total_steps
    for i in range(1, total_steps + 1):
        t = i / total_steps
        ease = t * t * (3.0 - 2.0 * t)
        y = start_y + (end_y - start_y) * ease
        set_scroll_top(page, y)
        time.sleep(step_delay)


def spa_navigate(page, module_id):
    """Navigate strictly within the SPA so the in-memory access token is preserved."""
    clicked = page.evaluate(
        """(modId) => {
            const hrefTarget = '/' + modId;
            const links = Array.from(document.querySelectorAll('aside a, aside button, nav a, nav button'));
            for (const el of links) {
                const href = el.getAttribute('href') || '';
                const dataRoute = el.getAttribute('data-route') || el.getAttribute('data-module') || '';
                if (href === hrefTarget || href.endsWith(hrefTarget) || dataRoute === modId) {
                    el.click();
                    return 'click';
                }
            }
            // Fallback: SPA pushState + popstate (never reloads the page!)
            window.history.pushState({}, '', hrefTarget);
            window.dispatchEvent(new PopStateEvent('popstate'));
            return 'pushState';
        }""",
        module_id,
    )
    return clicked


def wait_for_page_ready(page, timeout_sec=6.0):
    try:
        page.wait_for_load_state("networkidle", timeout=int(timeout_sec * 1000))
    except Exception:
        pass
    try:
        page.wait_for_function(
            """() => !document.querySelector('[aria-label="Loading module"]')""",
            timeout=5000,
        )
    except Exception:
        pass


def enforce_theme(page, mode: str):
    page.evaluate(
        f"""() => {{
            try {{ localStorage.setItem('sentinelx_theme', '{mode}'); }} catch (e) {{}}
            document.documentElement.classList.toggle('dark', '{mode}' === 'dark');
            document.documentElement.setAttribute('data-theme', '{mode}');
            document.documentElement.style.colorScheme = '{mode}';
        }}"""
    )


def record_mode(mode: str, output_path: str):
    assert mode in ("dark", "light")
    mode_raw_dir = os.path.join(RAW_DIR, mode)
    if os.path.exists(mode_raw_dir):
        shutil.rmtree(mode_raw_dir, ignore_errors=True)
    os.makedirs(mode_raw_dir, exist_ok=True)

    print(f"\n=== Recording {mode.upper()} mode -> {output_path} ===", flush=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=[
                "--enable-webgl",
                "--enable-accelerated-2d-canvas",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ],
        )
        context = browser.new_context(
            viewport={"width": 1920, "height": 1080},
            color_scheme=mode,
            record_video_dir=mode_raw_dir,
            record_video_size={"width": 1920, "height": 1080},
        )
        context.add_init_script(
            f"""
            try {{ localStorage.setItem('sentinelx_theme', '{mode}'); }} catch (e) {{}}
            document.documentElement.classList.toggle('dark', '{mode}' === 'dark');
            document.documentElement.setAttribute('data-theme', '{mode}');
            document.documentElement.style.colorScheme = '{mode}';
            """
        )

        # Playwright starts recording when the page is created
        record_start_time = time.time()
        page = context.new_page()

        # Login cleanly inside the same context so in-memory accessToken stays alive
        print(f"[{mode}] Logging in at {BASE_URL}/login ...", flush=True)
        page.goto(f"{BASE_URL}/login", wait_until="domcontentloaded", timeout=30000)
        page.wait_for_selector("input[type='password']", timeout=20000)
        page.fill("input[type='text'], input[type='email']", ADMIN_USER)
        page.fill("input[type='password']", ADMIN_PASS)
        page.click("button[type='submit']")

        # Wait strictly until authenticated AND sidebar/main shell is rendered
        page.wait_for_function(
            """() => Boolean(
                window.__AUTH_DEBUG__ &&
                window.__AUTH_DEBUG__.isAuthenticated &&
                window.__AUTH_DEBUG__.user &&
                document.querySelector('aside')
            )""",
            timeout=20000,
        )
        wait_for_page_ready(page, timeout_sec=8.0)
        enforce_theme(page, mode)
        time.sleep(1.5)

        # Mark exact timestamp where the authenticated Dashboard is ready (trim login frames before this!)
        trim_start_sec = max(0.0, time.time() - record_start_time)
        print(f"[{mode}] Authenticated & Dashboard ready! Will trim first {trim_start_sec:.2f}s (login).", flush=True)

        for idx, (module_id, title) in enumerate(SOC_PAGES, start=1):
            if idx > 1:
                method = spa_navigate(page, module_id)
                wait_for_page_ready(page, timeout_sec=6.0)
                time.sleep(1.0)
                enforce_theme(page, mode)
            else:
                method = "initial"

            # Verify we are still authenticated!
            is_auth = page.evaluate(
                "() => Boolean(window.__AUTH_DEBUG__ && window.__AUTH_DEBUG__.isAuthenticated)"
            )
            print(
                f"[{mode}] ({idx}/{len(SOC_PAGES)}) {title} (/{module_id}) via={method} auth={is_auth} url={page.url}",
                flush=True,
            )

            set_scroll_top(page, 0)
            time.sleep(3.5)

            info = get_scroll_info(page)
            overflow = info.get("overflow", 0)
            if overflow > 80:
                scroll_dur = max(3.5, min(10.0, overflow / 160.0))
                smooth_scroll_range(page, 0, overflow, duration_sec=scroll_dur, fps=25)
                time.sleep(2.5)
                return_dur = max(2.0, min(5.0, overflow / 320.0))
                smooth_scroll_range(page, overflow, 0, duration_sec=return_dur, fps=25)
                time.sleep(1.0)
            else:
                time.sleep(2.0)

        time.sleep(1.0)
        total_wall = time.time() - record_start_time
        print(
            f"[{mode}] Capture finished (raw ~{total_wall:.1f}s, kept ~{total_wall - trim_start_sec:.1f}s), closing context...",
            flush=True,
        )

        video_obj = page.video
        context.close()
        browser.close()

        raw_webm = video_obj.path() if video_obj else None
        if not raw_webm or not os.path.exists(raw_webm):
            files = [
                os.path.join(mode_raw_dir, f)
                for f in os.listdir(mode_raw_dir)
                if f.endswith(".webm")
            ]
            raw_webm = files[0] if files else None

        if not raw_webm or not os.path.exists(raw_webm):
            raise RuntimeError(f"No recorded webm found in {mode_raw_dir}")

        print(f"[{mode}] Transcoding {raw_webm} -> {output_path} (trim {trim_start_sec:.2f}s)", flush=True)
        cmd = [
            FFMPEG_BIN,
            "-y",
            "-ss",
            f"{trim_start_sec:.2f}",
            "-i",
            raw_webm,
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-an",
            output_path,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            print(res.stderr, file=sys.stderr, flush=True)
            raise RuntimeError(f"FFmpeg failed with code {res.returncode}")

        size_mb = os.path.getsize(output_path) / (1024 * 1024)
        print(f"[{mode}] Done! Saved {output_path} ({size_mb:.2f} MB)", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["dark", "light", "both"], default="both")
    args = parser.parse_args()

    if args.mode in ("dark", "both"):
        record_mode("dark", os.path.join(ROOT_DIR, "sentinelx_walkthrough.mp4"))
    if args.mode in ("light", "both"):
        record_mode("light", os.path.join(ROOT_DIR, "sentinelx_walkthrough_light.mp4"))


if __name__ == "__main__":
    main()
