import os
import sys
import time
import subprocess
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("SENTINELX_WEB_URL", "http://localhost:5173")
RAW_VIDEO_DIR = str(ROOT_DIR / "artifacts" / "ui-unslop" / ".raw_video")
FINAL_VIDEO_PATH = str(ROOT_DIR / "artifacts" / "ui-unslop" / "SentinelX-UI-Showcase.mp4")
FFMPEG_BIN = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "ffmpeg"

os.makedirs(RAW_VIDEO_DIR, exist_ok=True)
os.makedirs(os.path.dirname(FINAL_VIDEO_PATH), exist_ok=True)

def inject_hud(page):
    try:
        page.evaluate("""
            () => {
                if (document.getElementById('showcase-hud')) return;
                
                // Cursor
                const cursor = document.createElement('div');
                cursor.id = 'showcase-cursor';
                cursor.style.position = 'fixed';
                cursor.style.top = '0';
                cursor.style.left = '0';
                cursor.style.width = '18px';
                cursor.style.height = '18px';
                cursor.style.borderRadius = '50%';
                cursor.style.backgroundColor = 'rgba(220, 38, 38, 0.85)';
                cursor.style.border = '2px solid rgba(255, 255, 255, 0.95)';
                cursor.style.boxShadow = '0 0 14px rgba(220, 38, 38, 0.7)';
                cursor.style.pointerEvents = 'none';
                cursor.style.zIndex = '9999999';
                cursor.style.transform = 'translate(-50%, -50%)';
                cursor.style.transition = 'transform 0.08s ease-out, background-color 0.15s ease, scale 0.15s ease';
                document.body.appendChild(cursor);

                // Lower third banner
                const hud = document.createElement('div');
                hud.id = 'showcase-hud';
                hud.style.position = 'fixed';
                hud.style.bottom = '28px';
                hud.style.right = '32px';
                hud.style.padding = '10px 18px';
                hud.style.background = 'rgba(11, 14, 20, 0.88)';
                hud.style.backdropFilter = 'blur(12px)';
                hud.style.border = '1px solid rgba(255, 255, 255, 0.12)';
                hud.style.borderRadius = '12px';
                hud.style.color = '#FFFFFF';
                hud.style.fontFamily = 'system-ui, -apple-system, sans-serif';
                hud.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.5)';
                hud.style.zIndex = '9999998';
                hud.style.display = 'flex';
                hud.style.alignItems = 'center';
                hud.style.gap = '10px';
                hud.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                hud.innerHTML = `
                    <div style="width: 8px; height: 8px; border-radius: 50%; background: #DC2626; box-shadow: 0 0 8px #DC2626;"></div>
                    <div>
                        <div id="hud-title" style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #DC2626;">SENTINELX SOC</div>
                        <div id="hud-subtitle" style="font-size: 13px; font-weight: 500; color: #F1F5F9;">Enterprise Threat Defense</div>
                    </div>
                `;
                document.body.appendChild(hud);

                window.__updateHud = (title, subtitle) => {
                    const t = document.getElementById('hud-title');
                    const s = document.getElementById('hud-subtitle');
                    if (t && s) {
                        t.textContent = title;
                        s.textContent = subtitle;
                    }
                };

                window.__updateCursor = (x, y, clicking = false) => {
                    const c = document.getElementById('showcase-cursor');
                    if (c) {
                        c.style.left = `${x}px`;
                        c.style.top = `${y}px`;
                        if (clicking) {
                            c.style.transform = 'translate(-50%, -50%) scale(0.8)';
                            c.style.backgroundColor = '#FFFFFF';
                        } else {
                            c.style.transform = 'translate(-50%, -50%) scale(1)';
                            c.style.backgroundColor = 'rgba(220, 38, 38, 0.85)';
                        }
                    }
                };

                window.addEventListener('mousemove', (e) => {
                    window.__updateCursor(e.clientX, e.clientY, false);
                });
            }
        """)
    except Exception:
        pass

def set_hud(page, title, subtitle):
    try:
        page.evaluate(
            "([t, s]) => { if (window.__updateHud) window.__updateHud(t, s); }",
            [title, subtitle],
        )
    except Exception:
        pass

def smooth_mouse_move(page, start_x, start_y, end_x, end_y, steps=20, delay=0.015):
    for i in range(1, steps + 1):
        t = i / steps
        ease = t * t * (3.0 - 2.0 * t)
        curr_x = start_x + (end_x - start_x) * ease
        curr_y = start_y + (end_y - start_y) * ease
        page.mouse.move(curr_x, curr_y)
        try:
            page.evaluate(f"window.__updateCursor && window.__updateCursor({curr_x}, {curr_y}, false);")
        except Exception:
            pass
        time.sleep(delay)

def click_point(page, x, y):
    try:
        page.evaluate(f"window.__updateCursor && window.__updateCursor({x}, {y}, true);")
    except Exception:
        pass
    page.mouse.click(x, y)
    time.sleep(0.1)
    try:
        page.evaluate(f"window.__updateCursor && window.__updateCursor({x}, {y}, false);")
    except Exception:
        pass

def move_and_click_locator(page, locator_selector, fallback_coords=(960, 540)):
    try:
        loc = page.locator(locator_selector).first
        if loc.is_visible(timeout=2000):
            box = loc.bounding_box()
            if box:
                tx = box["x"] + box["width"] / 2
                ty = box["y"] + box["height"] / 2
                smooth_mouse_move(page, fallback_coords[0], fallback_coords[1], tx, ty, steps=18)
                click_point(page, tx, ty)
                return (tx, ty)
    except Exception as e:
        print(f"Locator click failed for {locator_selector}: {e}", flush=True)
    click_point(page, fallback_coords[0], fallback_coords[1])
    return fallback_coords

def smooth_scroll(page, distance, steps=25, delay=0.02):
    step_dist = distance / steps
    for _ in range(steps):
        page.evaluate(f"window.scrollBy(0, {step_dist});")
        time.sleep(delay)

def record():
    # Clean previous raw videos
    for item in os.listdir(RAW_VIDEO_DIR):
        p = os.path.join(RAW_VIDEO_DIR, item)
        if os.path.isfile(p):
            try:
                os.remove(p)
            except Exception:
                pass

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--enable-webgl", "--enable-accelerated-2d-canvas"]
        )
        context = browser.new_context(
            viewport={"width": 1920, "height": 1080},
            record_video_dir=RAW_VIDEO_DIR,
            record_video_size={"width": 1920, "height": 1080}
        )
        page = context.new_page()

        # ==========================================
        # SCENE 1: BRAND INTRO & LANDING PAGE (0:00 - 0:22)
        # ==========================================
        print("Starting Scene 1: Landing Page Walkthrough...", flush=True)
        page.goto(f"{BASE_URL}/", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "SENTINELX CORE", "Sovereign Threat Architecture")
        smooth_mouse_move(page, 960, 540, 960, 380, steps=25)
        time.sleep(2.5)

        set_hud(page, "GLOBAL TELEMETRY", "High-Throughput Threat Ingestion")
        smooth_scroll(page, 700, steps=30, delay=0.025)
        time.sleep(2.0)

        set_hud(page, "ZERO-TRUST PIPELINE", "Autonomous Detection & Response")
        smooth_scroll(page, 750, steps=30, delay=0.025)
        time.sleep(2.0)

        smooth_scroll(page, -1450, steps=30, delay=0.02)
        time.sleep(1.0)

        # ==========================================
        # SCENE 2: ENTERPRISE AUTHENTICATION & 3D CORE (0:22 - 0:42)
        # ==========================================
        print("Starting Scene 2: Sign-in & Authentication...", flush=True)
        page.goto(f"{BASE_URL}/login", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "IDENTITY & ACCESS", "Enterprise SOC Authentication")
        time.sleep(1.5)

        admin_password = os.environ.get("SENTINELX_ADMIN_PASSWORD", "")
        if not admin_password:
            print("Error: SENTINELX_ADMIN_PASSWORD environment variable is required.", file=sys.stderr)
            sys.exit(1)

        # Fill credentials
        try:
            page.fill('input[type="text"], #login-username', "admin")
            time.sleep(0.5)
            page.fill('input[type="password"], #login-password', admin_password)
            time.sleep(0.5)
        except Exception as e:
            print(f"Error filling login inputs: {e}", flush=True)

        # Highlight 3D Fox viewer & lighting in right pane (untouched)
        set_hud(page, "SENTINEL CORE VISUALIZER", "3D Kinetic Threat Vanguard")
        smooth_mouse_move(page, 420, 420, 1340, 480, steps=30)
        time.sleep(2.5)

        # Move to submit button and click
        set_hud(page, "SESSION AUTHORIZATION", "Validating RBAC Credentials")
        btn = page.locator('button[type="submit"]')
        box = btn.bounding_box()
        if box:
            smooth_mouse_move(page, 1340, 480, box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=25)
            click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
        else:
            btn.click()

        # Wait for redirect to dashboard
        try:
            page.wait_for_url("**/dashboard", timeout=8000)
        except Exception:
            page.goto(f"{BASE_URL}/dashboard", wait_until="networkidle", timeout=15000)
        time.sleep(1.5)

        # ==========================================
        # SCENE 3: SOC DASHBOARD COMMAND CENTER (0:42 - 1:12)
        # ==========================================
        print("Starting Scene 3: SOC Dashboard Command Center...", flush=True)
        inject_hud(page)
        set_hud(page, "SOC COMMAND CENTER", "Real-Time Threat Telemetry (14.5 EPS)")
        time.sleep(2.0)

        # Top Bar telemetry exploration
        smooth_mouse_move(page, 960, 540, 1280, 28, steps=25)
        time.sleep(1.2)

        # Open Account Dropdown
        account_chip = page.locator('button:has-text("SentinelX"), [aria-label*="account" i]').first
        box = account_chip.bounding_box() if account_chip.is_visible() else None
        if box:
            smooth_mouse_move(page, 1280, 28, box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=20)
            click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
            set_hud(page, "ACCOUNT & RBAC", "SOC Lead Administrator")
            time.sleep(2.5)
            # Close Account Dropdown
            click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
            time.sleep(0.6)

        # Dashboard metrics overview
        smooth_mouse_move(page, 1280, 28, 480, 230, steps=25)
        set_hud(page, "METRICS OVERVIEW", "Active Incidents & Critical Threat Nodes")
        time.sleep(1.8)
        smooth_mouse_move(page, 480, 230, 880, 230, steps=20)
        time.sleep(1.2)

        # Scroll into Real-time charts & timeline
        set_hud(page, "STREAMING ANALYSIS", "Detection Pipeline & Attack Vectors")
        smooth_scroll(page, 450, steps=25, delay=0.025)
        time.sleep(2.5)
        smooth_scroll(page, -450, steps=25, delay=0.025)
        time.sleep(1.0)

        # ==========================================
        # SCENE 4: ALERTS MANAGEMENT & TRIAGE (1:12 - 1:35)
        # ==========================================
        print("Starting Scene 4: Alerts Management...", flush=True)
        page.goto(f"{BASE_URL}/alerts", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "ALERTS MANAGEMENT", "High-Fidelity Event Correlation")
        time.sleep(2.0)

        # Filter by Critical
        crit_btn = page.locator('button:has-text("Critical")').first
        if crit_btn.is_visible():
            box = crit_btn.bounding_box()
            if box:
                smooth_mouse_move(page, 960, 500, box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=20)
                click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                set_hud(page, "SEVERITY FILTER", "Critical Threat Telemetry Active")
                time.sleep(2.2)

        # Filter back to All
        all_btn = page.locator('button:has-text("All")').first
        if all_btn.is_visible():
            box = all_btn.bounding_box()
            if box:
                smooth_mouse_move(page, 400, 205, box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=18)
                click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                time.sleep(1.2)

        # Search filter interaction if search input exists
        search_input = page.locator('input[placeholder*="Search" i]').first
        if search_input.is_visible():
            box = search_input.bounding_box()
            if box:
                smooth_mouse_move(page, 300, 205, box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=20)
                click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                search_input.fill("Cobalt")
                set_hud(page, "INSTANT QUERY SEARCH", "Matching Active Threat Signatures")
                time.sleep(2.0)
                search_input.fill("")
                time.sleep(0.8)

        # ==========================================
        # SCENE 5: INCIDENTS & THREAT INTELLIGENCE (1:35 - 2:00)
        # ==========================================
        print("Starting Scene 5: Incidents & Threat Intel...", flush=True)
        page.goto(f"{BASE_URL}/incidents", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "INCIDENT INVESTIGATION", "Comprehensive Breach Containment")
        time.sleep(2.0)
        smooth_scroll(page, 320, steps=20, delay=0.025)
        time.sleep(1.8)
        smooth_scroll(page, -320, steps=20, delay=0.025)

        # Navigate to Threat Intel
        page.goto(f"{BASE_URL}/threat-intel", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "THREAT INTELLIGENCE", "IOC Indicators & MITRE TTP Correlation")
        time.sleep(2.5)
        smooth_mouse_move(page, 500, 400, 780, 420, steps=20)
        time.sleep(1.8)

        # Navigate to MITRE ATT&CK Matrix
        page.goto(f"{BASE_URL}/mitre-attack", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "MITRE ATT&CK MATRIX", "Enterprise Tactics & Techniques Navigator")
        time.sleep(2.5)
        smooth_scroll(page, 350, steps=20, delay=0.025)
        time.sleep(1.8)
        smooth_scroll(page, -350, steps=20, delay=0.025)

        # ==========================================
        # SCENE 6: ENDPOINTS & DETECTION RULES (2:00 - 2:20)
        # ==========================================
        print("Starting Scene 6: Endpoints & Detection Rules...", flush=True)
        page.goto(f"{BASE_URL}/endpoints", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "ENDPOINT TELEMETRY", "Fleet Monitoring & Isolation Controls")
        time.sleep(2.5)

        page.goto(f"{BASE_URL}/detection-rules", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "DETECTION RULES", "Sigma & YARA Rule Engine")
        time.sleep(2.5)

        # ==========================================
        # SCENE 7: UI AUDIT & SELF-REPAIR CENTER (2:20 - 2:40)
        # ==========================================
        print("Starting Scene 7: UI Audit & Continuous Repair...", flush=True)
        page.goto(f"{BASE_URL}/ui-audit", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "CONTINUOUS UI AUDIT", "Zero-Regression Verification Engine")
        time.sleep(2.2)

        # Explore proposals tab
        prop_tab = page.locator('button:has-text("Proposals"), [role="tab"]:has-text("Proposals")').first
        if prop_tab.is_visible():
            box = prop_tab.bounding_box()
            if box:
                smooth_mouse_move(page, 500, 500, box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=20)
                click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                set_hud(page, "AUTOMATED REPAIR PROPOSALS", "Self-Healing Design Verification")
                time.sleep(2.5)

        # ==========================================
        # SCENE 8: DUAL-THEME & SIDEBAR RESPONSIVE (2:40 - 3:00)
        # ==========================================
        print("Starting Scene 8: Dual Theme & Responsive Showcase...", flush=True)
        page.goto(f"{BASE_URL}/dashboard", wait_until="networkidle", timeout=15000)
        inject_hud(page)
        set_hud(page, "DUAL-THEME ARCHITECTURE", "High-Contrast Light Theme Adaptation")
        time.sleep(1.5)

        # Toggle to light theme
        page.evaluate("""
            document.documentElement.classList.remove('dark');
            document.documentElement.setAttribute('data-theme', 'light');
            localStorage.setItem('theme', 'light');
        """)
        time.sleep(2.5)

        # Collapse sidebar to 72px
        toggle_btn = page.locator('[aria-label*="sidebar" i], [aria-label*="collapse" i]').first
        if toggle_btn.is_visible():
            box = toggle_btn.bounding_box()
            if box:
                smooth_mouse_move(page, 960, 540, box["x"] + box["width"]/2, box["y"] + box["height"]/2, steps=25)
                click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                set_hud(page, "ADAPTIVE DOCKING", "Collapsed 72px Lit Kill-Chain Spine")
                time.sleep(2.5)
                # Expand sidebar back to 264px
                click_point(page, box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                time.sleep(1.5)

        # Toggle back to dark theme
        page.evaluate("""
            document.documentElement.classList.add('dark');
            document.documentElement.setAttribute('data-theme', 'dark');
            localStorage.setItem('theme', 'dark');
        """)
        set_hud(page, "SENTINELX SOC", "Autonomous Cyber Defense Architecture")
        time.sleep(2.5)

        # Finish recording
        context.close()
        browser.close()
        print("Playwright recording completed!", flush=True)

    # Find the recorded video file
    video_files = [os.path.join(RAW_VIDEO_DIR, f) for f in os.listdir(RAW_VIDEO_DIR) if f.endswith(('.webm', '.mp4'))]
    if not video_files:
        raise RuntimeError("No recorded video found in raw directory!")

    raw_video = video_files[0]
    print(f"Transcoding {raw_video} to {FINAL_VIDEO_PATH} via FFmpeg...", flush=True)

    cmd = [
        FFMPEG_BIN,
        "-y",
        "-i", raw_video,
        "-vf", "fps=30,scale=1920:1080:flags=lanczos",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-preset", "medium",
        "-crf", "18",
        "-movflags", "+faststart",
        FINAL_VIDEO_PATH
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print("FFmpeg error:", res.stderr, flush=True)
        sys.exit(1)

    print("Successfully produced final showcase video:", FINAL_VIDEO_PATH, flush=True)

if __name__ == "__main__":
    record()
