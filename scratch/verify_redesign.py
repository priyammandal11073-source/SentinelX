import os
import shutil
import time
import json
from playwright.sync_api import sync_playwright

OUT_DIR = "audit_evidence"
os.makedirs(OUT_DIR, exist_ok=True)
ARTIFACT_DIR = r"C:\Users\priya\.gemini\antigravity\brain\91b86594-b314-4517-9065-6973fc004fb3\audit_evidence"
os.makedirs(ARTIFACT_DIR, exist_ok=True)

def copy_evidence(filename):
    src = os.path.join(OUT_DIR, filename)
    if os.path.exists(src):
        dst = os.path.join(ARTIFACT_DIR, filename)
        shutil.copy2(src, dst)

def check_overflow(page):
    return page.evaluate("""() => {
        const docEl = document.documentElement;
        const body = document.body;
        const overflow = (docEl.scrollWidth > window.innerWidth + 2) || (body.scrollWidth > window.innerWidth + 2);
        return {
            overflow: overflow,
            scrollWidth: Math.max(docEl.scrollWidth, body.scrollWidth),
            innerWidth: window.innerWidth
        };
    }""")

def set_theme(page, theme):
    page.evaluate(f"""(t) => {{
        if (t === 'dark') {{
            document.documentElement.classList.add('dark');
            localStorage.setItem('sentinelx_theme', 'dark');
        }} else {{
            document.documentElement.classList.remove('dark');
            localStorage.setItem('sentinelx_theme', 'light');
        }}
    }}""", theme)
    time.sleep(0.3)

def main():
    results = {}
    console_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # 1. Desktop Context
        desktop_ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = desktop_ctx.new_page()

        page.on("console", lambda msg: console_errors.append(f"CONSOLE {msg.type}: {msg.text}") if msg.type == "error" else None)
        page.on("pageerror", lambda err: console_errors.append(f"PAGEERROR: {err}"))

        # Login
        print("Navigating to login...")
        page.goto("http://localhost:5173/login", wait_until="networkidle")
        time.sleep(1)

        user_input = page.query_selector('input[type="text"], input[name="username"]')
        pwd_input = page.query_selector('input[type="password"]')
        if user_input and pwd_input:
            user_input.fill("admin")
            pwd_input.fill(os.environ.get("SENTINELX_ADMIN_PASSWORD", ""))
            submit_btn = page.query_selector('button[type="submit"]')
            if submit_btn:
                submit_btn.click()
                time.sleep(2)

        # Confirm dashboard
        print(f"Current URL after login: {page.url}")

        routes = [
            ("dashboard", "/dashboard"),
            ("ui_audit", "/ui-audit"),
            ("alerts", "/alerts"),
            ("incidents", "/incidents"),
            ("endpoints", "/endpoints"),
            ("log_sources", "/log-sources"),
            ("mitre_attack", "/mitre-attack"),
            ("playbooks", "/playbooks"),
            ("reports", "/reports"),
            ("admin", "/admin"),
            ("settings", "/settings")
        ]

        # Verify Desktop Light & Dark
        for name, route in routes:
            print(f"Verifying {name} on Desktop...")
            page.goto(f"http://localhost:5173{route}", wait_until="networkidle")
            time.sleep(0.8)

            # Dark theme
            set_theme(page, "dark")
            of_dark = check_overflow(page)
            dark_shot = f"redesign_{name}_desktop_dark.png"
            page.screenshot(path=os.path.join(OUT_DIR, dark_shot))
            copy_evidence(dark_shot)

            # Light theme
            set_theme(page, "light")
            of_light = check_overflow(page)
            light_shot = f"redesign_{name}_desktop_light.png"
            page.screenshot(path=os.path.join(OUT_DIR, light_shot))
            copy_evidence(light_shot)

            results[f"{name}_desktop"] = {
                "overflow_dark": of_dark["overflow"],
                "overflow_light": of_light["overflow"],
                "scrollWidth_dark": of_dark["scrollWidth"],
                "scrollWidth_light": of_light["scrollWidth"]
            }

        # UI Audit Tabs specific verification
        print("Verifying UI Audit tabs...")
        page.goto("http://localhost:5173/ui-audit", wait_until="networkidle")
        set_theme(page, "dark")
        time.sleep(0.5)

        tab_buttons = page.query_selector_all('div[role="tablist"] button[role="tab"]')
        tab_names = ["overview", "issues", "proposals", "history"]
        for idx, btn in enumerate(tab_buttons):
            if idx < len(tab_names):
                btn.click()
                time.sleep(0.5)
                tab_shot = f"redesign_ui_audit_tab_{tab_names[idx]}.png"
                page.screenshot(path=os.path.join(OUT_DIR, tab_shot))
                copy_evidence(tab_shot)

        # 2. Tablet Context (768x1024)
        print("Testing Tablet (768x1024)...")
        tablet_ctx = browser.new_context(viewport={"width": 768, "height": 1024})
        # Reuse storage state from desktop if available or login again
        tablet_page = tablet_ctx.new_page()
        tablet_page.goto("http://localhost:5173/login", wait_until="networkidle")
        time.sleep(0.5)
        user_input = tablet_page.query_selector('input[type="text"], input[name="username"]')
        pwd_input = tablet_page.query_selector('input[type="password"]')
        if user_input and pwd_input:
            user_input.fill("admin")
            pwd_input.fill(os.environ.get("SENTINELX_ADMIN_PASSWORD", ""))
            submit_btn = tablet_page.query_selector('button[type="submit"]')
            if submit_btn:
                submit_btn.click()
                time.sleep(2)

        for name, route in [("dashboard", "/dashboard"), ("ui_audit", "/ui-audit"), ("alerts", "/alerts")]:
            tablet_page.goto(f"http://localhost:5173{route}", wait_until="networkidle")
            set_theme(tablet_page, "dark")
            time.sleep(0.5)
            of = check_overflow(tablet_page)
            shot = f"redesign_{name}_tablet_768.png"
            tablet_page.screenshot(path=os.path.join(OUT_DIR, shot))
            copy_evidence(shot)
            results[f"{name}_tablet"] = of

        # 3. Mobile Context (390x844)
        print("Testing Mobile (390x844)...")
        mobile_ctx = browser.new_context(viewport={"width": 390, "height": 844})
        mobile_page = mobile_ctx.new_page()
        mobile_page.goto("http://localhost:5173/login", wait_until="networkidle")
        time.sleep(0.5)
        user_input = mobile_page.query_selector('input[type="text"], input[name="username"]')
        pwd_input = mobile_page.query_selector('input[type="password"]')
        if user_input and pwd_input:
            user_input.fill("admin")
            pwd_input.fill(os.environ.get("SENTINELX_ADMIN_PASSWORD", ""))
            submit_btn = mobile_page.query_selector('button[type="submit"]')
            if submit_btn:
                submit_btn.click()
                time.sleep(2)

        for name, route in [("dashboard", "/dashboard"), ("ui_audit", "/ui-audit"), ("alerts", "/alerts")]:
            mobile_page.goto(f"http://localhost:5173{route}", wait_until="networkidle")
            set_theme(mobile_page, "dark")
            time.sleep(0.5)
            of = check_overflow(mobile_page)
            shot = f"redesign_{name}_mobile_390.png"
            mobile_page.screenshot(path=os.path.join(OUT_DIR, shot))
            copy_evidence(shot)
            results[f"{name}_mobile"] = of

        # 4. Landing Page
        print("Testing Landing page...")
        page.goto("http://localhost:5173/", wait_until="networkidle")
        set_theme(page, "dark")
        time.sleep(1)
        landing_shot = "redesign_landing_dark.png"
        page.screenshot(path=os.path.join(OUT_DIR, landing_shot))
        copy_evidence(landing_shot)

        # Scroll to architecture pipeline
        arch = page.query_selector("#architecture")
        if arch:
            arch.scroll_into_view_if_needed()
            time.sleep(0.5)
            arch_shot = "redesign_landing_pipeline_architecture.png"
            page.screenshot(path=os.path.join(OUT_DIR, arch_shot))
            copy_evidence(arch_shot)

        browser.close()

    with open("scratch/redesign_verification_summary.json", "w") as fp:
        json.dump({"results": results, "errors": console_errors}, fp, indent=2)

    print("Verification completed successfully!")
    print(f"Results summary: {json.dumps(results, indent=2)}")

if __name__ == "__main__":
    main()
