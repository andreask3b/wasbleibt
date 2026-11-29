"""Generate og-image.png (1200x630) in the site colours. Requires Pillow.

Usage: python3 scripts/make-og-image.py
Fonts: DejaVu Sans (Bitstream Vera licence), as installed on most Linux systems.
"""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
NAVY = (26, 68, 128)        # --accent-primary
GREEN = (22, 163, 74)       # --c-was-bleibt
GREEN_FILL = (22, 163, 74, 40)
BG = (247, 248, 250)        # --gray-50
TEXT2 = (90, 97, 107)       # --gray-600
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

img = Image.new("RGBA", (W, H), BG + (255,))
d = ImageDraw.Draw(img, "RGBA")

# left accent bar
d.rectangle([0, 0, 18, H], fill=NAVY)

# decorative "was bleibt" area chart on the right
pts = [(640, 520), (700, 505), (760, 470), (820, 470), (880, 468), (940, 430), (1000, 380), (1060, 330), (1120, 280), (1160, 250)]
overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(overlay).polygon(pts + [(1160, 560), (640, 560)], fill=GREEN_FILL)
img = Image.alpha_composite(img, overlay)
d = ImageDraw.Draw(img, "RGBA")
d.line(pts, fill=GREEN, width=8, joint="curve")
d.line([(640, 560), (1160, 560)], fill=(212, 216, 221), width=3)

title = ImageFont.truetype(FONT_BOLD, 110)
sub = ImageFont.truetype(FONT, 38)
small = ImageFont.truetype(FONT_BOLD, 34)

d.text((80, 110), "was bleibt", font=title, fill=NAVY)
d.text((84, 270), "Was vom Einkommen wirklich bleibt:", font=sub, fill=TEXT2)
d.text((84, 320), "Steuern, Sozialleistungen, Wohnen.", font=sub, fill=TEXT2)
d.text((84, 520), "was-bleibt.at", font=small, fill=GREEN)
d.text((84, 565), "Haushaltsrechner Österreich · Rechenstand 2026", font=ImageFont.truetype(FONT, 26), fill=TEXT2)

img.convert("RGB").save("og-image.png", optimize=True)
print("og-image.png written", img.size)
