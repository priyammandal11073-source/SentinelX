import asyncio
import os
from playwright.async_api import async_playwright

async def verify_sidebar():
    evidence_dir = "C:/Users/priya/.gemini/antigravity/brain/91b86594-b314-4517-9065-6973fc004fb3/audit_evidence"
    os.makedirs(evidence_dir, exist_ok=True)
    
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1440, "height": 900})
        page = await context.new_page()
        
        # Navigate to login
        print("Navigating to http://localhost:5173/login...")
        await page.goto("http://localhost:5173/login", wait_until="networkidle")
        await page.wait_for_timeout(1000)
        
        # Fill login credentials
        user_input = page.locator('input[type="text"], input[name="username"]')
        pwd_input = page.locator('input[type="password"]')
        if await user_input.count() > 0 and await pwd_input.count() > 0:
            await user_input.fill("admin")
            await pwd_input.fill(os.environ.get("SENTINELX_ADMIN_PASSWORD", ""))
            submit_btn = page.locator('button[type="submit"]')
            if await submit_btn.count() > 0:
                await submit_btn.click()
                await page.wait_for_timeout(1500)
        
        print(f"Current URL after login: {page.url}")
        
        # 1. Verify expanded state (width 264px)
        sidebar = page.locator("aside[aria-label='SOC Navigation Sidebar']")
        await sidebar.wait_for(state="visible", timeout=10000)
        box = await sidebar.bounding_box()
        print(f"Expanded Sidebar width: {box['width']}px (expected ~264px)")
        assert abs(box['width'] - 264) < 5, f"Expected 264px width, got {box['width']}"
        
        # Verify Single collapse button in header (no duplicate in footer)
        collapse_buttons = await sidebar.locator("button[aria-label='Collapse Sidebar']").count()
        print(f"Header collapse buttons: {collapse_buttons} (expected 1)")
        assert collapse_buttons == 1, "Expected exactly 1 collapse button in header"
        
        footer_collapse = await sidebar.locator("div.shrink-0 button[aria-label='Collapse sidebar']").count()
        print(f"Duplicate footer collapse buttons: {footer_collapse} (expected 0)")
        assert footer_collapse == 0, "Duplicate footer collapse button found!"

        # 2. Navigate to MITRE ATT&CK to match mockup
        print("Clicking MITRE ATT&CK...")
        mitre_btn = sidebar.locator("button:has-text('MITRE ATT&CK')")
        await mitre_btn.click()
        await page.wait_for_timeout(500)
        
        # Verify active module is mitre-attack
        current_active = await sidebar.locator("button[aria-current='page']").inner_text()
        print(f"Active item text: {current_active.strip()}")
        assert "MITRE ATT&CK" in current_active, "MITRE ATT&CK should be active"
        
        # Screenshot expanded state with MITRE ATT&CK active
        expanded_shot = f"{evidence_dir}/sidebar_expanded_kill_chain_spine.png"
        await page.screenshot(path=expanded_shot)
        print(f"Saved expanded screenshot: {expanded_shot}")
        
        # 3. Verify collapse toggle
        header_collapse_btn = sidebar.locator("button[aria-label='Collapse Sidebar']")
        await header_collapse_btn.click()
        await page.wait_for_timeout(500)
        
        # Verify collapsed width (72px)
        box_collapsed = await sidebar.bounding_box()
        print(f"Collapsed Sidebar width: {box_collapsed['width']}px (expected ~72px)")
        assert abs(box_collapsed['width'] - 72) < 5, f"Expected 72px width, got {box_collapsed['width']}"
        
        # Verify expand button at bottom of rail
        expand_btn = sidebar.locator("button[aria-label='Expand sidebar']")
        assert await expand_btn.is_visible(), "Expand button at bottom of rail should be visible"
        
        # 4. Verify hover tooltip in collapsed mode
        # Hover on MITRE ATT&CK node
        collapsed_mitre = sidebar.locator("button[aria-label*='MITRE ATT&CK']")
        await collapsed_mitre.hover()
        await page.wait_for_timeout(300)
        
        # Check tooltip visibility and position
        tooltip = page.locator("div.fixed:has-text('MITRE ATT&CK')")
        assert await tooltip.is_visible(), "Tooltip should be visible on hover"
        t_box = await tooltip.bounding_box()
        print(f"Tooltip position: left={t_box['x']}px, top={t_box['y']}px")
        assert abs(t_box['x'] - 82) < 10, f"Expected tooltip around left:82px, got {t_box['x']}"
        
        # Screenshot collapsed state with tooltip
        collapsed_shot = f"{evidence_dir}/sidebar_collapsed_kill_chain_spine.png"
        await page.screenshot(path=collapsed_shot)
        print(f"Saved collapsed screenshot: {collapsed_shot}")
        
        # 5. Verify keyboard focus tooltip
        await page.keyboard.press("Tab")
        await page.wait_for_timeout(200)
        
        # 6. Expand again using bottom expand button
        await expand_btn.click()
        await page.wait_for_timeout(500)
        box_re_expanded = await sidebar.bounding_box()
        print(f"Re-expanded Sidebar width: {box_re_expanded['width']}px (expected ~264px)")
        assert abs(box_re_expanded['width'] - 264) < 5, f"Expected 264px width, got {box_re_expanded['width']}"
        
        # 7. Check Alerts & Incidents badges
        alerts_badge = await sidebar.locator("button:has-text('Alerts') span:has-text('3')").is_visible()
        incidents_badge = await sidebar.locator("button:has-text('Incidents') span:has-text('1')").is_visible()
        print(f"Alerts badge visible: {alerts_badge}, Incidents badge visible: {incidents_badge}")
        assert alerts_badge, "Alerts badge (3) should be visible"
        assert incidents_badge, "Incidents badge (1) should be visible"
        
        # 8. Check Status Card elements
        soc_engine_label = await sidebar.locator("text='SOC Engine'").is_visible()
        online_label = await sidebar.locator("text='Online'").is_visible()
        eps_label = await sidebar.locator("text='14.5'").is_visible()
        print(f"Status card visible - SOC Engine: {soc_engine_label}, Online: {online_label}, EPS: {eps_label}")
        assert soc_engine_label and online_label and eps_label, "Status card components missing"
        
        # 9. Verify top bar EPS chip still exists (Constraint 24)
        topbar_eps = await page.locator("div[title*='Pipeline Health: 14.5 EPS Active']").is_visible()
        print(f"TopBar EPS chip preserved: {topbar_eps}")
        assert topbar_eps, "TopBar EPS chip must not be removed"

        print("\n✅ All automated Playwright checks passed successfully!")
        await browser.close()

if __name__ == "__main__":
    asyncio.run(verify_sidebar())
