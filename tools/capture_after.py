import os
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("SENTINELX_WEB_URL", "http://localhost:5173")
AFTER_DIR = str(ROOT_DIR / "artifacts" / "ui-unslop" / "before-after" / "after")
SCREENSHOTS_DIR = str(ROOT_DIR / "artifacts" / "ui-unslop" / "screenshots")

os.makedirs(AFTER_DIR, exist_ok=True)
os.makedirs(SCREENSHOTS_DIR, exist_ok=True)

ROUTES = [
    ("landing", "/"),
    ("login", "/login"),
    ("dashboard", "/dashboard"),
    ("alerts", "/alerts"),
    ("incidents", "/incidents"),
    ("events", "/events"),
    ("endpoints", "/endpoints"),
    ("log_sources", "/log-sources"),
    ("threat_intel", "/threat-intel"),
    ("detection_rules", "/detection-rules"),
    ("mitre_attack", "/mitre-attack"),
    ("playbooks", "/playbooks"),
    ("reports", "/reports"),
    ("admin", "/admin"),
    ("settings", "/settings"),
    ("ui_audit", "/ui-audit")
]

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1920, "height": 1080})
        page = context.new_page()

        # 1. Login first
        print("Logging in...")
        page.goto(f"{BASE_URL}/login")
        page.wait_for_timeout(1000)
        
        admin_password = os.environ.get("SENTINELX_ADMIN_PASSWORD", "")
        if not admin_password:
            print("Error: SENTINELX_ADMIN_PASSWORD environment variable is required.", file=sys.stderr)
            sys.exit(1)

        try:
            page.fill('input[type="text"], input[name="username"], input[placeholder*="username" i], input[placeholder*="email" i]', "admin")
            page.fill('input[type="password"]', admin_password)
            page.click('button[type="submit"]')
            page.wait_for_timeout(2000)
            print("Login submitted.")
        except Exception as e:
            print(f"Login error or already logged in: {e}")

        # Loop through routes in dark and light mode for AFTER comparisons
        for theme in ["dark", "light"]:
            print(f"--- Capturing After Theme: {theme} ---")
            for name, path in ROUTES:
                url = f"{BASE_URL}{path}"
                try:
                    page.goto(url, wait_until="networkidle", timeout=15000)
                except Exception:
                    page.goto(url, wait_until="load", timeout=15000)

                # Set theme
                page.evaluate(f"""
                    document.documentElement.classList.remove('dark', 'light');
                    if ('{theme}' === 'dark') {{
                        document.documentElement.classList.add('dark');
                        document.documentElement.setAttribute('data-theme', 'dark');
                    }} else {{
                        document.documentElement.setAttribute('data-theme', 'light');
                    }}
                    localStorage.setItem('theme', '{theme}');
                """)
                page.wait_for_timeout(1000)

                filename = f"{name}_{theme}.png"
                filepath = os.path.join(AFTER_DIR, filename)
                page.screenshot(path=filepath, full_page=False)
                print(f"Saved after: {filepath}")

        # Responsive captures for key routes
        print("--- Capturing Responsive Viewports ---")
        responsive_targets = [
            ("dashboard", "/dashboard"),
            ("alerts", "/alerts"),
            ("incidents", "/incidents"),
            ("landing", "/"),
            ("ui_audit", "/ui-audit")
        ]

        viewports = [
            ("desktop_1920", {"width": 1920, "height": 1080}),
            ("tablet_1024", {"width": 1024, "height": 768}),
            ("mobile_390", {"width": 390, "height": 844})
        ]

        # Reset to dark mode for evidence screenshots
        page.evaluate("""
            document.documentElement.classList.add('dark');
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
        """)

        for vp_name, vp in viewports:
            page.set_viewport_size(vp)
            for r_name, r_path in responsive_targets:
                try:
                    page.goto(f"{BASE_URL}{r_path}", wait_until="networkidle", timeout=15000)
                except Exception:
                    page.goto(f"{BASE_URL}{r_path}", wait_until="load", timeout=15000)
                page.wait_for_timeout(1000)
                shot_path = os.path.join(SCREENSHOTS_DIR, f"{r_name}_{vp_name}.png")
                page.screenshot(path=shot_path, full_page=False)
                print(f"Saved responsive screenshot: {shot_path}")

        browser.close()
        print("All after and responsive screenshots successfully captured!")

if __name__ == "__main__":
    run()
