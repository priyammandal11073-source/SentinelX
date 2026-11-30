import os
import re

web_src = r'apps\web\src'

results = []
for root, dirs, files in os.walk(web_src):
    for f in files:
        if f.endswith(('.tsx', '.css', '.html')):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as fp:
                lines = fp.readlines()
            for idx, line in enumerate(lines):
                if 'rounded-full' in line:
                    results.append((path, idx+1, line.strip()))

print(f"Total lines with rounded-full: {len(results)}")
for r in results:
    rel_path = os.path.relpath(r[0], web_src)
    print(f"{rel_path}:{r[1]} -> {r[2]}")
