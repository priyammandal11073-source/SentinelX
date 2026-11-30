from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto("http://localhost:5173/login", wait_until="networkidle")
    info = page.eval_on_selector(
        'main img[src*="logo-icon"]',
        """img => ({
            src: img.src,
            offsetWidth: img.offsetWidth,
            offsetHeight: img.offsetHeight,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            visible: img.checkVisibility()
        })"""
    )
    print("Login horizontal BrandLogo icon:", info)
    browser.close()
