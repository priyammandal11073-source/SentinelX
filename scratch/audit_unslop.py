import os
import re

web_src = r'apps\web\src'

signs = {
    "gradient_text": [],
    "ambient_blur_blobs": [],
    "colored_glows": [],
    "emoji_in_code": [],
    "font_weight_800_900": [],
    "uppercase_tracking": [],
    "hype_words": [],
    "exclamation_in_copy": [],
    "greeting_headlines": [],
    "animate_pulse_ping": [],
    "glassmorphism_overuse": [],
    "transition_all": [],
    "sparkles_or_ai_badges": []
}

hype_pattern = re.compile(r'\b(supercharge|seamless|unlock|magic|revolutionize|next-gen|cutting-edge|unparalleled|groundbreaking|game-changing)\b', re.I)
emoji_pattern = re.compile(r'[\U00010000-\U0010ffff]|[\u2600-\u27ff]|✨|🚀|⚡|🔥|👋|🛡️|⚠️|💡|🎯|🚨')

for root, dirs, files in os.walk(web_src):
    for f in files:
        if f.endswith(('.tsx', '.jsx', '.css')):
            path = os.path.join(root, f)
            rel_path = os.path.relpath(path, web_src)
            with open(path, 'r', encoding='utf-8') as fp:
                lines = fp.readlines()
            for idx, line in enumerate(lines):
                # Gradient text
                if 'bg-clip-text' in line or 'text-transparent' in line:
                    signs["gradient_text"].append((rel_path, idx+1, line.strip()))
                
                # Ambient blur blobs
                if ('blur-2xl' in line or 'blur-3xl' in line or 'blur-xl' in line or 'blur-[' in line) and ('rounded-full' in line or 'absolute' in line):
                    signs["ambient_blur_blobs"].append((rel_path, idx+1, line.strip()))
                
                # Colored glows
                if 'shadow-[0_0_' in line or 'drop-shadow-[' in line or 'shadow-glow' in line or 'shadow-glass-glow' in line:
                    signs["colored_glows"].append((rel_path, idx+1, line.strip()))
                
                # Emojis
                emojis_found = emoji_pattern.findall(line)
                if emojis_found:
                    signs["emoji_in_code"].append((rel_path, idx+1, ''.join(emojis_found), line.strip()))
                
                # Font weight 800/900
                if 'font-extrabold' in line or 'font-black' in line or 'font-bold' in line:
                    if 'font-extrabold' in line or 'font-black' in line:
                        signs["font_weight_800_900"].append((rel_path, idx+1, line.strip()))
                
                # Uppercase tracking
                if 'uppercase' in line and ('tracking-wider' in line or 'tracking-widest' in line or 'tracking-[' in line):
                    signs["uppercase_tracking"].append((rel_path, idx+1, line.strip()))
                
                # Hype words in copy
                m = hype_pattern.search(line)
                if m:
                    signs["hype_words"].append((rel_path, idx+1, m.group(0), line.strip()))
                
                # Exclamations in copy
                if '!' in line and not line.strip().startswith(('//', '/*', '*', 'import', 'export', 'type', 'interface', 'const', 'let', 'var', 'if (', '} else', 'return !', '!important')):
                    # Check if inside JSX text or string literal
                    if re.search(r'>[^<]*![^<]*<|"[^"]*![^"]*"|\'[^\']*![^\']*\'|`[^`]*![^`]*`', line):
                        # Filter out code expressions like !var or !==
                        clean = re.sub(r'!==?|!isIn|!has|!is|!val|!props|!item|!err|!res|!disabled|!open|!active|!selected', '', line)
                        if '!' in clean and not 'import' in clean:
                            signs["exclamation_in_copy"].append((rel_path, idx+1, line.strip()))
                
                # Greeting headlines
                if re.search(r'Welcome\s+back|Good\s+(morning|afternoon|evening)', line, re.I):
                    signs["greeting_headlines"].append((rel_path, idx+1, line.strip()))
                
                # Pulse / Ping
                if 'animate-pulse' in line or 'animate-ping' in line:
                    signs["animate_pulse_ping"].append((rel_path, idx+1, line.strip()))
                
                # Glassmorphism overuse
                if 'backdrop-blur' in line and ('bg-white/' in line or 'bg-surface/' in line or 'bg-[#08090D]/' in line or 'bg-slate-950/' in line):
                    signs["glassmorphism_overuse"].append((rel_path, idx+1, line.strip()))
                
                # Transition-all
                if 'transition-all' in line:
                    signs["transition_all"].append((rel_path, idx+1, line.strip()))
                
                # Sparkles or AI badges
                if '✨' in line or 'AI-Powered' in line or 'AI Powered' in line or 'Next-Gen' in line:
                    signs["sparkles_or_ai_badges"].append((rel_path, idx+1, line.strip()))

print("=== UNSLOP AUDIT SCAN SUMMARY ===")
for category, items in signs.items():
    print(f"{category}: {len(items)} occurrences")
