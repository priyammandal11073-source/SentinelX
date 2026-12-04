import os
import re

total_buttons = 0
pill_buttons = []
no_motion_buttons = []
misaligned_buttons = []

for root, dirs, files in os.walk('apps/web/src'):
    for f in files:
        if f.endswith(('.tsx', '.ts')):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8', errors='ignore') as file:
                content = file.read()
                
                # Match full <button ...> or <motion.button ...> up to >
                btn_tag_pattern = re.compile(r'<(button|motion\.button)\b([^>]*?)>', re.DOTALL)
                for m in btn_tag_pattern.finditer(content):
                    total_buttons += 1
                    tag = m.group(1)
                    attrs = m.group(2)
                    line_no = content[:m.start()].count('\n') + 1
                    
                    # Check for rounded-full
                    if 'rounded-full' in attrs:
                        pill_buttons.append((path, line_no, attrs[:100].replace('\n', ' ')))
                    
                    # Check for motion
                    has_motion = any(k in attrs for k in [
                        'whileTap', 'whileHover', 'active:scale', 'active:translate',
                        'hover:-translate', 'group-hover:translate', 'hover:scale'
                    ])
                    if not has_motion:
                        no_motion_buttons.append((path, line_no, attrs[:100].replace('\n', ' ')))
                        
                    # Check for text/icon alignment
                    # If button has inline-flex or flex, does it have items-center?
                    if ('flex' in attrs or 'inline-flex' in attrs) and 'items-center' not in attrs:
                        misaligned_buttons.append((path, line_no, attrs[:100].replace('\n', ' ')))

print(f"Total buttons: {total_buttons}")
print(f"Pill-shaped buttons (rounded-full): {len(pill_buttons)}")
for p, l, a in pill_buttons:
    print(f"  PILL: {p}:{l}")

print(f"\nButtons with flex/inline-flex missing items-center: {len(misaligned_buttons)}")
for p, l, a in misaligned_buttons:
    print(f"  ALIGN: {p}:{l}")

print(f"\nButtons lacking explicit interactive motion classes/attributes: {len(no_motion_buttons)}")
for p, l, a in no_motion_buttons[:20]:
    print(f"  NO_MOTION: {p}:{l}")
if len(no_motion_buttons) > 20:
    print(f"  ... and {len(no_motion_buttons) - 20} more")
