"""Hero silhouette: the owner's cut-out headshot -> near-black portrait with faint rim detail.
Usage: python3 scripts/process-silhouette.py <cutout.png>   (writes assets/photos/hero-silhouette-{800,1200}.webp)"""
import sys
from PIL import Image, ImageFilter, ImageOps

src = Image.open(sys.argv[1]).convert('RGBA')
alpha = src.getchannel('A')
bbox = alpha.getbbox()
src, alpha = src.crop(bbox), alpha.crop(bbox)
gray = ImageOps.grayscale(src.convert('RGB'))
# Crush to near-black, keep only the brightest highlights (hair rim, collar) as faint grey.
gray = gray.point(lambda v: int(min(255, max(0, (v - 70) * 0.55))))
for width in (800, 1200):
    h = round(src.height * width / src.width)
    g = gray.resize((width, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
    a = alpha.resize((width, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
    out = Image.merge('RGBA', (g, g, g, a))
    out.save(f'assets/photos/hero-silhouette-{width}.webp', 'WEBP', quality=82, method=6)
    print(f'wrote assets/photos/hero-silhouette-{width}.webp {width}x{h}')
