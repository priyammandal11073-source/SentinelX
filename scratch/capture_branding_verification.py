import os
import shutil
import time
from playwright.sync_api import sync_playwright

OUT_DIR = "audit_evidence"
os.makedirs(OUT_DIR, exist_ok=True)
ARTIFACT_DIR = r"C:\Users\priya\.gemini\antigravity\brain\91b86594-b314-4517-9065-6973fc004fb3\audit_evidence"
os.makedirs(ARTIFACT_DIR, exist_ok=True)

def copy_to_artifact(src_name):
    src = os.path.join(OUT_DIR, src_name)
    dst = os.path.join(ARTIFACT_DIR, src_name)
    shutil.copy2(src, dst)
    print(f"Copied {src_name} to artifact directory")

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        print("Navigating to http://localhost:5173/ ...")
        page.goto("http://localhost:5173/", wait_until="networkidle")
        time.sleep(1)

        # 1. Landing Page Dark Navbar
        page.screenshot(path=os.path.join(OUT_DIR, "sprint10_landing_dark.png"), full_page=False)
        copy_to_artifact("sprint10_landing_dark.png")

        # Scroll to footer
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        time.sleep(1)
        page.screenshot(path=os.path.join(OUT_DIR, "sprint10_landing_footer.png"), full_page=False)
        copy_to_artifact("sprint10_landing_footer.png")

        # Toggle to light theme
        page.evaluate("window.scrollTo(0, 0)")
        time.sleep(0.5)
        # Click theme toggle button in navbar
        theme_btn = page.query_selector('button[aria-label*="mode" i], button[title*="mode" i]')
        if theme_btn:
            theme_btn.click()
            time.sleep(0.5)
            page.screenshot(path=os.path.join(OUT_DIR, "sprint10_landing_light.png"), full_page=False)
            copy_to_artifact("sprint10_landing_light.png")

        # 2. Login Page
        print("Navigating to http://localhost:5173/login ...")
        page.goto("http://localhost:5173/login", wait_until="networkidle")
        time.sleep(1)
        page.screenshot(path=os.path.join(OUT_DIR, "sprint10_login_light.png"), full_page=False)
        copy_to_artifact("sprint10_login_light.png")

        # Toggle to dark mode on login
        login_theme_btn = page.query_selector('button[aria-label*="mode" i], button[title*="mode" i]')
        if login_theme_btn:
            login_theme_btn.click()
            time.sleep(0.5)
            page.screenshot(path=os.path.join(OUT_DIR, "sprint10_login_dark.png"), full_page=False)
            copy_to_artifact("sprint10_login_dark.png")

        # 3. Perform login to reach dashboard
        print("Logging in as admin...")
        user_input = page.query_selector('input[type="text"], input[name="username"], input[autocomplete="username"]')
        pwd_input = page.query_selector('input[type="password"]')
        if user_input and pwd_input:
            user_input.fill("admin")
            pwd_input.fill(os.environ.get("SENTINELX_ADMIN_PASSWORD", ""))
            submit_btn = page.query_selector('button[type="submit"]')
            if submit_btn:
                submit_btn.click()
                time.sleep(2)

        # Wait for dashboard
        page.wait_for_url("**/dashboard**", timeout=5000)
        time.sleep(1)
        page.screenshot(path=os.path.join(OUT_DIR, "sprint10_dashboard_sidebar_expanded.png"), full_page=False)
        copy_to_artifact("sprint10_dashboard_sidebar_expanded.png")

        # Collapse sidebar
        collapse_btn = page.query_selector('button[aria-label*="Collapse Sidebar" i]')
        if collapse_btn:
            collapse_btn.click()
            time.sleep(0.5)
            page.screenshot(path=os.path.join(OUT_DIR, "sprint10_dashboard_sidebar_collapsed.png"), full_page=False)
            copy_to_artifact("sprint10_dashboard_sidebar_collapsed.png")

        # 4. Mobile Viewport (390x844)
        print("Testing mobile viewport (390x844)...")
        mobile_context = browser.new_context(viewport={"width": 390, "height": 844})
        mobile_page = mobile_context.new_page()
        mobile_page.goto("http://localhost:5173/login", wait_until="networkidle")
        time.sleep(1)
        mobile_page.screenshot(path=os.path.join(OUT_DIR, "sprint10_mobile_login.png"), full_page=False)
        copy_to_artifact("sprint10_mobile_login.png")

        browser.close()
        print("All visual verification screenshots captured successfully!")

if __name__ == "__main__":
    main()
