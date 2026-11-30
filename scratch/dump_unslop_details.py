import os
import re
import json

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
    "transition_all": []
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
                    signs["gradient_text"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Ambient blur blobs
                if ('blur-2xl' in line or 'blur-3xl' in line or 'blur-xl' in line or 'blur-[' in line) and ('rounded-full' in line or 'absolute' in line):
                    signs["ambient_blur_blobs"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Colored glows
                if 'shadow-[0_0_' in line or 'drop-shadow-[' in line or 'shadow-glow' in line or 'shadow-glass-glow' in line:
                    signs["colored_glows"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Emojis
                emojis_found = emoji_pattern.findall(line)
                if emojis_found:
                    signs["emoji_in_code"].append({"file": rel_path, "line": idx+1, "emojis": emojis_found, "code": line.strip()})
                
                # Font weight 800/900
                if 'font-extrabold' in line or 'font-black' in line:
                    signs["font_weight_800_900"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Uppercase tracking
                if 'uppercase' in line and ('tracking-wider' in line or 'tracking-widest' in line or 'tracking-[' in line):
                    signs["uppercase_tracking"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Hype words
                m = hype_pattern.search(line)
                if m:
                    signs["hype_words"].append({"file": rel_path, "line": idx+1, "word": m.group(0), "code": line.strip()})
                
                # Greeting headlines
                if re.search(r'Welcome\s+back|Good\s+(morning|afternoon|evening)', line, re.I):
                    signs["greeting_headlines"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Pulse / Ping
                if 'animate-pulse' in line or 'animate-ping' in line:
                    signs["animate_pulse_ping"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Glassmorphism
                if 'backdrop-blur' in line:
                    signs["glassmorphism_overuse"].append({"file": rel_path, "line": idx+1, "code": line.strip()})
                
                # Transition-all
                if 'transition-all' in line:
                    signs["transition_all"].append({"file": rel_path, "line": idx+1, "code": line.strip()})

with open('scratch/unslop_details.json', 'w', encoding='utf-8') as f:
    json.dump(signs, f, indent=2)

print("Saved unslop details to scratch/unslop_details.json")
