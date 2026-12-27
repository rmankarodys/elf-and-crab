"""
Packs the game's icons (docs/requirements/icons.md) into one picture.

  python3 scripts/icons.py [folder]

`folder` holds new or changed PNGs as <kind>/<name>.png; they are kept, smaller, in art/icons/.
Writes src/assets/icons.webp and src/iconNames.ts. Needs Pillow.
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
KEEP = ROOT / 'art/icons'
CELL, COLS, KEPT = 160, 12, 256

if len(sys.argv) > 1:
    for p in sorted(Path(sys.argv[1]).glob('*/*.png')):
        to = KEEP / p.parent.name / f'{p.stem}.webp'
        to.parent.mkdir(parents=True, exist_ok=True)
        Image.open(p).convert('RGBA').resize((KEPT, KEPT), Image.LANCZOS).save(to, quality=95, method=6)

files = sorted(KEEP.glob('*/*.webp'))
names = [f'{p.parent.name}/{p.stem}' for p in files]
rows = -(-len(files) // COLS)
sheet = Image.new('RGBA', (COLS * CELL, rows * CELL))
for i, p in enumerate(files):
    sheet.paste(Image.open(p).convert('RGBA').resize((CELL, CELL), Image.LANCZOS), (i % COLS * CELL, i // COLS * CELL))
out = ROOT / 'src/assets/icons.webp'
sheet.save(out, quality=88, method=6)
(ROOT / 'src/iconNames.ts').write_text(
    '/** Written by scripts/icons.py: the icons in src/assets/icons.webp, row by row. Do not edit. */\n'
    f'export const ICON_CELL = {CELL};\nexport const ICON_COLS = {COLS};\nexport const ICON_ROWS = {rows};\n'
    'export const ICON_NAMES = [\n' + ''.join(f"  '{n}',\n" for n in names) + '] as const;\n')
print(len(names), 'icons,', out.stat().st_size // 1024, 'KB')
