#!/usr/bin/env python3
"""Generate the placeholder Discord Rich Presence art assets.

These are abstract, shape-based recreations of each provider's mark, not
official brand artwork. Replace them with official logos before publishing a
public Discord application.

Requires Pillow: python -m pip install pillow
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SIZE = 1024
SUPERSAMPLE = 4
OUT = Path(__file__).resolve().parent

MONO_CANDIDATES = [
    "C:/Windows/Fonts/consolab.ttf",
    "C:/Windows/Fonts/consola.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "DejaVuSansMono-Bold.ttf",
]


def load_font(candidates, size):
    for name in candidates:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def square_gradient(top, bottom, size=SIZE):
    grad = Image.new("RGB", (1, size))
    for y in range(size):
        t = y / (size - 1)
        grad.putpixel((0, y), tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3)))
    return grad.resize((size, size))


def opencode():
    image, sd = large_canvas((11, 18, 32), (17, 24, 39))
    sd.rounded_rectangle((246, 336, 778, 688), radius=48, fill=(15, 23, 42), outline=(94, 234, 212), width=10)
    mono = load_font(MONO_CANDIDATES, 230 * SUPERSAMPLE)
    sd.draw.text((318 * SUPERSAMPLE, 408 * SUPERSAMPLE), ">", font=mono, fill=(94, 234, 212))
    sd.rounded_rectangle((500, 560, 650, 600), radius=20, fill=(125, 211, 252))
    save_model(image, "opencode-logo.png")


class ScaledDraw:
    """ImageDraw proxy that scales 1024-space coordinates for supersampling."""

    def __init__(self, draw, scale):
        self.draw = draw
        self.s = scale

    def _xy(self, xy):
        if isinstance(xy[0], (int, float)):
            return [v * self.s for v in xy]
        return [(x * self.s, y * self.s) for x, y in xy]

    def _kw(self, kw):
        for key in ("width", "radius"):
            if kw.get(key) is not None:
                kw[key] = int(kw[key] * self.s)
        return kw

    def ellipse(self, xy, **kw):
        self.draw.ellipse(self._xy(xy), **self._kw(kw))

    def rectangle(self, xy, **kw):
        self.draw.rectangle(self._xy(xy), **self._kw(kw))

    def rounded_rectangle(self, xy, **kw):
        self.draw.rounded_rectangle(self._xy(xy), **self._kw(kw))

    def line(self, xy, **kw):
        self.draw.line(self._xy(xy), **self._kw(kw))

    def polygon(self, xy, **kw):
        self.draw.polygon(self._xy(xy), **self._kw(kw))

    def arc(self, xy, start, end, **kw):
        self.draw.arc(self._xy(xy), start, end, **self._kw(kw))

    def pieslice(self, xy, start, end, **kw):
        self.draw.pieslice(self._xy(xy), start, end, **self._kw(kw))

    def chord(self, xy, start, end, **kw):
        self.draw.chord(self._xy(xy), start, end, **self._kw(kw))


def large_canvas(top, bottom):
    size = SIZE * SUPERSAMPLE
    image = square_gradient(top, bottom, size)
    return image, ScaledDraw(ImageDraw.Draw(image), SUPERSAMPLE)


def model_canvas(top, bottom, accent=None):
    # Large Discord images are square; the accent color is only used by the mark.
    return large_canvas(top, bottom)


def save_model(image, name):
    image.resize((SIZE, SIZE), Image.LANCZOS).save(OUT / name)


def point(cx, cy, radius, degrees):
    a = math.radians(degrees)
    return cx + math.cos(a) * radius, cy + math.sin(a) * radius


def rotated_rect(cx, cy, length, width, degrees):
    hx, hy = length / 2, width / 2
    a = math.radians(degrees)
    cos_a, sin_a = math.cos(a), math.sin(a)
    corners = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    return [
        (cx + x * cos_a - y * sin_a, cy + x * sin_a + y * cos_a)
        for x, y in corners
    ]


def model_anthropic():
    accent = (212, 162, 127)
    light = (245, 208, 181)
    dark = (20, 12, 30)
    image, sd = model_canvas((26, 16, 37), (15, 10, 24), accent)

    # Claude's spark: eight rays alternating long and short, with a ringed core.
    for i in range(8):
        radius = 232 if i % 2 == 0 else 176
        x, y = point(512, 512, radius, i * 45)
        sd.line([(512, 512), (x, y)], fill=accent, width=44)
        sd.ellipse((x - 22, y - 22, x + 22, y + 22), fill=accent)
    sd.ellipse((446, 446, 578, 578), fill=light)
    sd.ellipse((482, 482, 542, 542), fill=dark)
    save_model(image, "model-anthropic.png")


def model_openai():
    accent = (16, 163, 127)
    light = (52, 211, 153)
    image, sd = model_canvas((11, 21, 18), (8, 14, 12), accent)

    # Three interlocking rounded rectangles suggest OpenAI's knot.
    for angle, color in ((0, accent), (60, light), (120, accent)):
        pts = rotated_rect(512, 512, 392, 150, angle)
        sd.line(pts + [pts[0]], fill=color, width=26, joint="curve")
        for x, y in pts:
            sd.ellipse((x - 13, y - 13, x + 13, y + 13), fill=color)
    sd.ellipse((494, 494, 530, 530), fill=light)
    save_model(image, "model-openai.png")


def model_google():
    blue = (66, 133, 244)
    red = (234, 67, 53)
    yellow = (251, 188, 5)
    green = (52, 168, 83)
    image, sd = model_canvas((11, 18, 32), (10, 14, 25), blue)

    # Four arcs and a crossbar make an abstract Google G.
    box = (292, 292, 732, 732)
    sd.arc(box, 274, 356, fill=blue, width=70)
    sd.arc(box, 186, 266, fill=red, width=70)
    sd.arc(box, 94, 178, fill=yellow, width=70)
    sd.arc(box, 4, 86, fill=green, width=70)
    sd.rounded_rectangle((512, 477, 760, 547), radius=35, fill=blue)
    save_model(image, "model-google.png")


def model_deepseek():
    accent = (77, 107, 254)
    light = (129, 140, 248)
    pale = (199, 210, 254)
    image, sd = model_canvas((11, 16, 32), (9, 11, 24), light)

    # A blue disc with a pale wave and tail reads as an abstract whale.
    sd.ellipse((312, 312, 712, 712), fill=accent)
    sd.arc((300, 360, 724, 660), 20, 160, fill=pale, width=54)
    sd.polygon([(330, 520), (238, 448), (270, 596)], fill=light)
    sd.ellipse((596, 428, 628, 460), fill=(9, 11, 24))
    save_model(image, "model-deepseek.png")


def model_meta():
    accent = (8, 102, 255)
    light = (96, 165, 250)
    image, sd = model_canvas((8, 14, 32), (5, 9, 20), light)

    # Two overlapping loops form an infinity mark.
    sd.ellipse((250, 382, 560, 642), outline=accent, width=46)
    sd.ellipse((464, 382, 774, 642), outline=light, width=46)
    save_model(image, "model-meta.png")


def model_mistral():
    accent = (255, 112, 0)
    light = (253, 186, 116)
    image, sd = model_canvas((26, 15, 10), (17, 10, 7), accent)

    # A geometric M: warm legs with orange diagonals.
    path = [(280, 704), (280, 340), (512, 604), (744, 340), (744, 704)]
    sd.line(path, fill=accent, width=86, joint="curve")
    sd.line([(280, 704), (280, 380)], fill=light, width=86)
    sd.line([(744, 704), (744, 380)], fill=light, width=86)
    sd.ellipse((238, 662, 322, 746), fill=light)
    sd.ellipse((702, 662, 786, 746), fill=light)
    save_model(image, "model-mistral.png")


def model_ollama():
    accent = (209, 213, 219)
    light = (243, 244, 246)
    dark = (20, 20, 20)
    image, sd = model_canvas((17, 17, 17), (8, 8, 8), accent)

    # A minimal llama face: long ears, rounded head, muzzle, eyes.
    sd.rounded_rectangle((408, 212, 462, 430), radius=27, fill=accent)
    sd.rounded_rectangle((562, 212, 616, 430), radius=27, fill=accent)
    sd.rounded_rectangle((350, 356, 674, 724), radius=156, fill=accent)
    sd.ellipse((428, 546, 596, 694), fill=light)
    sd.ellipse((444, 462, 484, 502), fill=dark)
    sd.ellipse((540, 462, 580, 502), fill=dark)
    sd.ellipse((466, 600, 490, 624), fill=dark)
    sd.ellipse((534, 600, 558, 624), fill=dark)
    save_model(image, "model-ollama.png")


def model_xai():
    accent = (245, 245, 245)
    light = (156, 163, 175)
    dark = (0, 0, 0)
    image, sd = model_canvas((5, 5, 5), (0, 0, 0), accent)

    # Two crossing strokes with a diamond cut at the intersection.
    sd.line([(300, 300), (724, 724)], fill=accent, width=84, joint="curve")
    sd.line([(724, 300), (300, 724)], fill=light, width=84, joint="curve")
    for x, y in ((300, 300), (724, 724)):
        sd.ellipse((x - 42, y - 42, x + 42, y + 42), fill=accent)
    for x, y in ((724, 300), (300, 724)):
        sd.ellipse((x - 42, y - 42, x + 42, y + 42), fill=light)
    sd.polygon([(512, 470), (554, 512), (512, 554), (470, 512)], fill=dark)
    save_model(image, "model-xai.png")


def model_other():
    accent = (167, 139, 250)
    light = (196, 181, 253)
    dark = (20, 12, 30)
    image, sd = model_canvas((26, 16, 37), (15, 10, 24), accent)

    # A generic network/atom mark for providers without a dedicated icon.
    nodes = [point(512, 512, 228, -90), point(512, 512, 228, 30), point(512, 512, 228, 150)]
    sd.line(nodes + [nodes[0]], fill=accent, width=24, joint="curve")
    for x, y in nodes:
        sd.ellipse((x - 62, y - 62, x + 62, y + 62), fill=accent)
        sd.ellipse((x - 28, y - 28, x + 28, y + 28), fill=light)
    sd.ellipse((468, 468, 556, 556), fill=light)
    sd.ellipse((492, 492, 532, 532), fill=dark)
    save_model(image, "model-other.png")


def main():
    opencode()
    model_anthropic()
    model_openai()
    model_google()
    model_deepseek()
    model_meta()
    model_mistral()
    model_ollama()
    model_xai()
    model_other()


if __name__ == "__main__":
    main()
