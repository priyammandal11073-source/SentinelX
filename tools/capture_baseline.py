import os
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("SENTINELX_WEB_URL", "http://localhost:5173")
OUTPUT_DIR = str(ROOT_DIR / "artifacts" / "ui-unslop" / "before-after" / "before")
os.makedirs(OUTPUT_DIR, exist_ok=True)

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

        # Fill credentials
        try:
            page.fill('input[type="text"], input[name="username"], input[placeholder*="username" i], input[placeholder*="email" i]', "admin")
            page.fill('input[type="password"]', admin_password)
            page.click('button[type="submit"]')
            page.wait_for_timeout(2000)
            print("Login submitted.")
        except Exception as e:
            print(f"Login error or already logged in: {e}")

        # Loop through routes in dark and light mode
        for theme in ["dark", "light"]:
            print(f"--- Capturing Theme: {theme} ---")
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
                page.wait_for_timeout(800)

                filename = f"{name}_{theme}.png"
                filepath = os.path.join(OUTPUT_DIR, filename)
                page.screenshot(path=filepath, full_page=False)
                print(f"Saved: {filepath}")

        browser.close()
        print("Done capturing baseline!")

if __name__ == "__main__":
    run()
