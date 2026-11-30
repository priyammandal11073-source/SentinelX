import json

with open('scratch/unslop_details.json', 'r', encoding='utf-8') as f:
    d = json.load(f)

for k in ['gradient_text', 'ambient_blur_blobs', 'colored_glows', 'emoji_in_code', 'font_weight_800_900', 'hype_words', 'greeting_headlines']:
    print(f"=== {k} ({len(d[k])}) ===")
    for item in d[k]:
        print(f"  {item['file']}:{item['line']} -> {item['code']}")
