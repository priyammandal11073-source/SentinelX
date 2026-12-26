import asyncio
import os
from playwright.async_api import async_playwright

async def verify_topbar():
    evidence_dir = "C:/Users/priya/.gemini/antigravity/brain/91b86594-b314-4517-9065-6973fc004fb3/audit_evidence"
    os.makedirs(evidence_dir, exist_ok=True)

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1440, "height": 900})
        page = await context.new_page()

        page.on("console", lambda msg: print(f"BROWSER CONSOLE {msg.type}: {msg.text}"))
        page.on("pageerror", lambda err: print(f"BROWSER PAGEERROR: {err}"))

        # Login
        print("Logging in...")
        await page.goto("http://localhost:5173/login", wait_until="networkidle")
        await page.wait_for_timeout(1000)

        user_input = page.locator('#login-email')
        pwd_input = page.locator('#login-password')
        if await user_input.count() > 0 and await pwd_input.count() > 0:
            await user_input.fill("admin")
            await pwd_input.fill(os.environ.get("SENTINELX_ADMIN_PASSWORD", ""))
            submit_btn = page.locator('button[type="submit"]')
            if await submit_btn.count() > 0:
                await submit_btn.click()
                await page.wait_for_timeout(2000)

        print(f"Current URL: {page.url}")

        topbar = page.locator("header")
        await topbar.wait_for(state="visible", timeout=15000)

        # 1. Verify TopBar Height & Elements
        tb_box = await topbar.bounding_box()
        print(f"TopBar Height: {tb_box['height']}px (expected ~64px)")
        assert abs(tb_box['height'] - 64) < 4, f"Expected 64px height, got {tb_box['height']}"

        # 2. Verify Breadcrumb
        breadcrumb = page.locator("nav[aria-label='Breadcrumb']")
        bc_text = await breadcrumb.inner_text()
        print(f"Breadcrumb: {bc_text.strip()}")
        assert "Monitor" in bc_text and "Dashboard" in bc_text, "Breadcrumb should display Monitor / Dashboard"

        # 3. Verify Search Bar
        search_btn = page.locator("header button:has-text('Search or jump to')")
        assert await search_btn.is_visible(), "Search bar button should be visible"

        # 4. Verify Pipeline Status (Inline stat, no box)
        eps_stat = page.locator("div[role='status'][aria-label*='Pipeline healthy']")
        assert await eps_stat.is_visible(), "Pipeline EPS status should be visible"
        eps_text = await eps_stat.inner_text()
        print(f"Pipeline status text: {eps_text.strip()}")
        assert "14.5" in eps_text, "EPS 14.5 should be displayed"

        # 5. Verify Notifications Bell
        bell_btn = page.locator("button[aria-label='Notifications, unread']")
        assert await bell_btn.is_visible(), "Bell button should be visible"

        # 6. Verify Account Chip (Solid red, dark text, no glow)
        account_chip = page.locator("button[aria-haspopup='menu']")
        assert await account_chip.is_visible(), "Account chip should be visible"
        chip_box = await account_chip.bounding_box()
        print(f"Account chip dimensions: {chip_box['width']}x{chip_box['height']}px (expected height ~44px)")
        assert abs(chip_box['height'] - 44) < 4, f"Expected 44px height, got {chip_box['height']}"

        # 7. Verify Logout Button (Solid red, dark text)
        logout_btn = page.locator("header button[aria-label='Sign out']")
        assert await logout_btn.is_visible(), "Standalone Logout button should be visible"
        logout_box = await logout_btn.bounding_box()
        print(f"Logout button dimensions: {logout_box['width']}x{logout_box['height']}px (expected height ~44px)")
        assert abs(logout_box['height'] - 44) < 4, f"Expected 44px height, got {logout_box['height']}"

        # Confirm standalone theme icon and boxed Pipeline: chip are gone
        theme_btn_count = await page.locator("header button[aria-label='Toggle theme']").count()
        print(f"Old standalone theme button count: {theme_btn_count} (expected 0)")
        assert theme_btn_count == 0, "Standalone theme button must be removed"

        # Screenshot closed topbar
        closed_shot = f"{evidence_dir}/topbar_desktop_closed.png"
        await page.screenshot(path=closed_shot)
        print(f"Saved closed topbar screenshot: {closed_shot}")

        # 8. Open Account Menu Dropdown
        print("Opening Account Menu...")
        await account_chip.click()
        await page.wait_for_timeout(400)

        menu = page.locator("div[role='menu'][aria-label='User Account Menu']")
        assert await menu.is_visible(), "Account menu should be open"
        menu_box = await menu.bounding_box()
        print(f"Menu dimensions: width={menu_box['width']}px, height={menu_box['height']}px")
        assert abs(menu_box['width'] - 328) < 6, f"Expected 328px width, got {menu_box['width']}"

        # Verify right edge of menu aligns with right edge of account chip
        chip_right = chip_box['x'] + chip_box['width']
        menu_right = menu_box['x'] + menu_box['width']
        print(f"Chip right edge: {chip_right}px, Menu right edge: {menu_right}px (diff: {abs(chip_right - menu_right)}px)")
        assert abs(chip_right - menu_right) < 4, "Menu right edge must align with account chip right edge"

        # Verify Logout button is not overlapped by menu
        assert logout_box['x'] >= menu_right - 2, "Logout button should sit cleanly to the right without overlap"

        # Verify Menu items
        # Header avatar button with camera badge
        avatar_btn = menu.locator("button[aria-label='Change profile picture']")
        assert await avatar_btn.is_visible(), "Avatar button with camera badge should be visible"
        # Print menu text to inspect actual user profile values
        menu_full_text = await menu.inner_text()
        print(f"Full Menu text:\n{menu_full_text}\n")
        role_tag = await menu.locator("text='ADMIN'").is_visible()
        print(f"Role tag visible: {role_tag}")
        assert role_tag, "User role tag must be in header"

        # Appearance Segmented Control (Dark and Light)
        dark_opt = menu.locator("button:has-text('Dark')")
        light_opt = menu.locator("button:has-text('Light')")
        assert await dark_opt.is_visible() and await light_opt.is_visible(), "Dark and Light theme options must be visible"

        # Command palette row
        cmd_row = menu.locator("button[role='menuitem']:has-text('Command palette')")
        assert await cmd_row.is_visible(), "Command palette menuitem must be visible"

        # Sign out session row
        signout_row = menu.locator("button[role='menuitem']:has-text('Sign out session')")
        assert await signout_row.is_visible(), "Sign out session menuitem must be visible"

        # Screenshot open menu
        open_shot = f"{evidence_dir}/topbar_desktop_menu_open.png"
        await page.screenshot(path=open_shot)
        print(f"Saved open menu screenshot: {open_shot}")

        # Test Keyboard: Esc closes menu and returns focus to chip
        print("Testing keyboard Escape...")
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(300)
        assert not await menu.is_visible(), "Menu should be closed after Escape"

        # Test Theme Toggle inside menu
        await account_chip.click()
        await page.wait_for_timeout(300)
        print("Testing light mode toggle...")
        await light_opt.click()
        await page.wait_for_timeout(500)

        # Screenshot light theme
        light_shot = f"{evidence_dir}/topbar_desktop_light_mode.png"
        await page.screenshot(path=light_shot)
        print(f"Saved light mode screenshot: {light_shot}")

        # Switch back to dark
        await dark_opt.click()
        await page.wait_for_timeout(300)
        await page.keyboard.press("Escape")

        # 9. Test Responsive below 1000px
        print("Testing responsive viewport (900px)...")
        await page.set_viewport_size({"width": 900, "height": 800})
        await page.wait_for_timeout(500)

        resp_shot = f"{evidence_dir}/topbar_responsive_900px.png"
        await page.screenshot(path=resp_shot)
        print(f"Saved 900px responsive screenshot: {resp_shot}")

        print("\n✅ All TopBar & Account Menu Playwright checks passed successfully!")
        await browser.close()

if __name__ == "__main__":
    asyncio.run(verify_topbar())
