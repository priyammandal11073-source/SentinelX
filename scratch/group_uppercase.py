import json

with open('scratch/unslop_details.json', 'r', encoding='utf-8') as f:
    d = json.load(f)

print(f"Total uppercase_tracking: {len(d['uppercase_tracking'])}")
# Group by file
files = {}
for item in d['uppercase_tracking']:
    f = item['file']
    files[f] = files.get(f, 0) + 1

for f, count in sorted(files.items(), key=lambda x: -x[1])[:15]:
    print(f"  {f}: {count} occurrences")
