import os
import json
import time
from playwright.sync_api import sync_playwright

def run_browser_audit():
    results = {
        "console_errors": [],
        "failed_requests": [],
        "asset_fetches": {},
        "rendered_dimensions": {},
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        page.on("console", lambda msg: results["console_errors"].append(f"[{msg.type}] {msg.text}") if msg.type in ["error"] else None)
        page.on("requestfailed", lambda req: results["failed_requests"].append(f"{req.method} {req.url} - {req.failure}"))

        # Test 1: Fetch all 16 assets directly through the browser network stack
        all_assets = [
            "/branding/logo.svg", "/branding/logo-dark.svg", "/branding/logo-light.svg",
            "/branding/logo-icon.svg", "/branding/logo-monochrome.svg",
            "/branding/logo.png", "/branding/logo-dark.png", "/branding/logo-light.png",
            "/branding/logo-icon.png", "/branding/favicon.ico", "/branding/favicon-32x32.png",
            "/branding/apple-touch-icon.png", "/branding/android-chrome-192x192.png",
            "/branding/android-chrome-512x512.png", "/branding/icon-1024x1024.png",
            "/branding/og-image.png", "/favicon.ico", "/favicon-32x32.png",
            "/apple-touch-icon.png", "/android-chrome-192x192.png",
            "/android-chrome-512x512.png", "/icon-1024x1024.png",
            "/og-image.png", "/site.webmanifest"
        ]

        print("Testing direct asset fetching on http://localhost:5173 ...")
        for asset in all_assets:
            resp = page.request.get(f"http://localhost:5173{asset}")
            results["asset_fetches"][asset] = {
                "status": resp.status,
                "content_type": resp.headers.get("content-type", ""),
                "size_bytes": len(resp.body())
            }

        # Test 2: Landing Page Dark
        print("Auditing Landing Page (Dark) ...")
        page.goto("http://localhost:5173/", wait_until="networkidle")
        time.sleep(1)

        try:
            landing_logo = page.eval_on_selector(
                'header a[href="#overview"] img',
                """img => ({
                    src: img.src,
                    currentSrc: img.currentSrc,
                    offsetWidth: img.offsetWidth,
                    offsetHeight: img.offsetHeight,
                    naturalWidth: img.naturalWidth,
                    naturalHeight: img.naturalHeight,
                    visible: img.checkVisibility()
                })"""
            )
            results["rendered_dimensions"]["landing_navbar_dark"] = landing_logo
        except Exception as e:
            results["rendered_dimensions"]["landing_navbar_dark"] = str(e)

        try:
            footer_logo = page.eval_on_selector(
                'footer img',
                """img => ({
                    src: img.src,
                    currentSrc: img.currentSrc,
                    offsetWidth: img.offsetWidth,
                    offsetHeight: img.offsetHeight,
                    naturalWidth: img.naturalWidth,
                    naturalHeight: img.naturalHeight,
                    visible: img.checkVisibility()
                })"""
            )
            results["rendered_dimensions"]["landing_footer_dark"] = footer_logo
        except Exception as e:
            results["rendered_dimensions"]["landing_footer_dark"] = str(e)

        # Test 3: Landing Page Light
        print("Toggling to light theme on Landing Page ...")
        theme_btn = page.query_selector('button[aria-label*="mode" i], button[title*="mode" i]')
        if theme_btn:
            theme_btn.click()
            time.sleep(0.5)
            try:
                landing_logo_light = page.eval_on_selector(
                    'header a[href="#overview"] img',
                    """img => ({
                        src: img.src,
                        offsetWidth: img.offsetWidth,
                        offsetHeight: img.offsetHeight,
                        visible: img.checkVisibility()
                    })"""
                )
                results["rendered_dimensions"]["landing_navbar_light"] = landing_logo_light
            except Exception as e:
                results["rendered_dimensions"]["landing_navbar_light"] = str(e)

        # Test 4: Login Page
        print("Auditing Login Page ...")
        page.goto("http://localhost:5173/login", wait_until="networkidle")
        time.sleep(1)

        try:
            login_form_logo = page.eval_on_selector(
                'main img',
                """img => ({
                    src: img.src,
                    offsetWidth: img.offsetWidth,
                    offsetHeight: img.offsetHeight,
                    naturalWidth: img.naturalWidth,
                    naturalHeight: img.naturalHeight,
                    visible: img.checkVisibility()
                })"""
            )
            results["rendered_dimensions"]["login_form_logo"] = login_form_logo
        except Exception as e:
            results["rendered_dimensions"]["login_form_logo"] = str(e)

        try:
            login_footer_logo = page.eval_on_selector(
                'footer img',
                """img => ({
                    src: img.src,
                    offsetWidth: img.offsetWidth,
                    offsetHeight: img.offsetHeight,
                    visible: img.checkVisibility()
                })"""
            )
            results["rendered_dimensions"]["login_footer_logo"] = login_footer_logo
        except Exception as e:
            results["rendered_dimensions"]["login_footer_logo"] = str(e)

        # Test 5: Dashboard (Logged in)
        print("Logging in to audit Dashboard Sidebar ...")
        user_input = page.query_selector('input[type="text"], input[name="username"]')
        pwd_input = page.query_selector('input[type="password"]')
        if user_input and pwd_input:
            user_input.fill("admin")
            pwd_input.fill(os.environ.get("SENTINELX_ADMIN_PASSWORD", ""))
            submit_btn = page.query_selector('button[type="submit"]')
            if submit_btn:
                submit_btn.click()
                try:
                    page.wait_for_url("**/dashboard**", timeout=5000)
                except:
                    pass
                time.sleep(1)

        try:
            sidebar_expanded_logo = page.eval_on_selector(
                'aside img',
                """img => ({
                    src: img.src,
                    offsetWidth: img.offsetWidth,
                    offsetHeight: img.offsetHeight,
                    naturalWidth: img.naturalWidth,
                    naturalHeight: img.naturalHeight,
                    visible: img.checkVisibility()
                })"""
            )
            results["rendered_dimensions"]["sidebar_expanded_logo"] = sidebar_expanded_logo
        except Exception as e:
            results["rendered_dimensions"]["sidebar_expanded_logo"] = str(e)

        # Collapse sidebar
        collapse_btn = page.query_selector('button[aria-label*="Collapse Sidebar" i]')
        if collapse_btn:
            collapse_btn.click()
            time.sleep(0.5)
            try:
                sidebar_collapsed_logo = page.eval_on_selector(
                    'aside img',
                    """img => ({
                        src: img.src,
                        offsetWidth: img.offsetWidth,
                        offsetHeight: img.offsetHeight,
                        visible: img.checkVisibility()
                    })"""
                )
                results["rendered_dimensions"]["sidebar_collapsed_logo"] = sidebar_collapsed_logo
            except Exception as e:
                results["rendered_dimensions"]["sidebar_collapsed_logo"] = str(e)

        # Test 6: Mobile Viewport (390x844)
        print("Auditing Mobile Viewport (390x844) on Dashboard ...")
        page.set_viewport_size({"width": 390, "height": 844})
        time.sleep(1)

        # Check mobile menu trigger in TopBar
        mobile_menu_btn = page.query_selector('button[aria-label*="Open navigation menu" i]')
        if mobile_menu_btn:
            print("Found mobile hamburger menu button. Clicking...")
            mobile_menu_btn.click()
            time.sleep(0.8)
            try:
                drawer_imgs = page.eval_on_selector_all(
                    'img',
                    """imgs => imgs.map(img => ({
                        src: img.src,
                        offsetWidth: img.offsetWidth,
                        offsetHeight: img.offsetHeight,
                        visible: img.checkVisibility(),
                        parentRole: img.closest('[role="dialog"]')?.getAttribute('role')
                    }))"""
                )
                results["rendered_dimensions"]["mobile_drawer_images"] = drawer_imgs
            except Exception as e:
                results["rendered_dimensions"]["mobile_drawer_images"] = str(e)

        browser.close()

    with open("scratch/browser_audit_results.json", "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)

    print("Browser audit completed. Saved to scratch/browser_audit_results.json")

if __name__ == "__main__":
    run_browser_audit()
