import json

with open('scratch/unslop_details.json', 'r', encoding='utf-8') as f:
    d = json.load(f)

for item in d['uppercase_tracking'][:20]:
    print(f"{item['file']}:{item['line']} -> {item['code']}")
