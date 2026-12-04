import os
import re

web_src = r'apps\web\src'
btn_tags = []

for root, dirs, files in os.walk(web_src):
    for f in files:
        if f.endswith('.tsx'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as fp:
                lines = fp.readlines()
            for idx, line in enumerate(lines):
                if '<button' in line or '<motion.button' in line:
                    chunk = ''.join(lines[idx:min(len(lines), idx+8)])
                    m = re.search(r'className=(?:"([^"]*)"|{\s*cn\(([^)]+)\)|{`([^`]+)`})', chunk)
                    cls = ''
                    if m:
                        cls = (m.group(1) or m.group(2) or m.group(3) or '')
                    btn_tags.append((path, idx+1, cls))

print(f"Total buttons found: {len(btn_tags)}")

# Check for rounded-full on any button
pill_btns = [b for b in btn_tags if 'rounded-full' in b[2]]
print(f"Buttons with rounded-full: {len(pill_btns)}")
for p in pill_btns:
    print(f"  {p[0]}:{p[1]} -> {p[2][:80]}")

# Check for buttons with flex but not items-center
misaligned = [b for b in btn_tags if ('flex' in b[2] and 'items-center' not in b[2] and 'flex-col' not in b[2])]
print(f"Buttons with flex but not items-center: {len(misaligned)}")
for m in misaligned:
    print(f"  {m[0]}:{m[1]} -> {m[2][:80]}")

# Check for any button with pill or rounded-full in className or surrounding 3 lines
print("\nChecking any raw rounded-full in button tags...")
for root, dirs, files in os.walk(web_src):
    for f in files:
        if f.endswith('.tsx'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as fp:
                text = fp.read()
            # find button opening tags
            for match in re.finditer(r'<button\b[^>]*>|<motion\.button\b[^>]*>', text):
                tag_content = match.group(0)
                if 'rounded-full' in tag_content:
                    print(f"Found rounded-full in button tag: {path} -> {tag_content[:80]}")
