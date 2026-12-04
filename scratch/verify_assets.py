import os
import struct
import xml.etree.ElementTree as ET

EXPECTED_ASSETS = [
    'logo.svg', 'logo-dark.svg', 'logo-light.svg', 'logo-icon.svg', 'logo-monochrome.svg',
    'logo.png', 'logo-dark.png', 'logo-light.png', 'logo-icon.png',
    'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png',
    'android-chrome-192x192.png', 'android-chrome-512x512.png',
    'icon-1024x1024.png', 'og-image.png'
]

branding_dir = 'apps/web/public/branding'
print('=== CHECKING APPS/WEB/PUBLIC/BRANDING/ (16 ASSETS) ===')
for asset in EXPECTED_ASSETS:
    p = os.path.join(branding_dir, asset)
    if not os.path.exists(p):
        print(f'MISSING: {asset}')
        continue
    sz = os.path.getsize(p)
    info = ''
    if asset.endswith('.png'):
        with open(p, 'rb') as f:
            header = f.read(32)
            if header[:8] == b'\x89PNG\r\n\x1a\n':
                w, h, depth, color = struct.unpack('>IIBB', header[16:26])
                color_desc = {0: 'Grayscale', 2: 'RGB', 3: 'Palette', 4: 'Grayscale+Alpha', 6: 'RGBA'}.get(color, f'type {color}')
                info = f'{w}x{h}, {depth}-bit {color_desc}'
            else:
                info = 'INVALID PNG'
    elif asset.endswith('.svg'):
        try:
            tree = ET.parse(p)
            root = tree.getroot()
            vb = root.attrib.get('viewBox', 'no-vb')
            paths = len(root.findall('.//{http://www.w3.org/2000/svg}path'))
            info = f'viewBox={vb}, paths={paths}'
        except Exception as e:
            info = f'INVALID SVG: {e}'
    elif asset.endswith('.ico'):
        with open(p, 'rb') as f:
            data = f.read(6)
            zero, type_, count = struct.unpack('<HHH', data)
            frames = []
            for _ in range(count):
                entry = f.read(16)
                fw, fh, fcolors, _, fplanes, fbpp, fbytes, foffset = struct.unpack('<BBBBHHII', entry)
                frames.append(f'{fw or 256}x{fh or 256}@{fbpp}bpp')
            info = f'ICO valid, {count} frames: {", ".join(frames)}'
    print(f'OK: {asset:<26} size={sz:>7} bytes | {info}')

print('\n=== CHECKING APPS/WEB/PUBLIC/ ROOT ASSETS ===')
ROOT_ASSETS = [
    'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png',
    'android-chrome-192x192.png', 'android-chrome-512x512.png',
    'icon-1024x1024.png', 'og-image.png', 'site.webmanifest'
]
for asset in ROOT_ASSETS:
    p = os.path.join('apps/web/public', asset)
    exists = os.path.exists(p)
    sz = os.path.getsize(p) if exists else 0
    status = f'PRESENT ({sz} bytes)' if exists else 'MISSING'
    print(f'Root {asset:<26}: {status}')
