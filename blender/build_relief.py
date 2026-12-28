"""Cloud-scroll relief for the opening rings' outer band. RG = normal, B = height."""
import numpy as np, os
from PIL import Image
W, H = 512, 256; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'dragon'); x, y = np.meshgrid((np.arange(W) + .5) / H, (np.arange(H) + .5) / H); h = np.zeros((H, W))
ss = lambda v, a, b: (lambda q: q * q * (3 - 2 * q))(np.clip((v - a) / (b - a), 0, 1))
def spiral(cx, cy, R, hand, turn, rot):
    out = np.zeros_like(h)
    for ox in (-2, 0, 2):
        dx, dy = x - cx - ox, (y - cy) * hand; r = np.hypot(dx, dy); a = (np.arctan2(dy, dx) + rot) / (2 * np.pi); f = (r / R * turn - a) % 1; d = np.abs(f - .5) * R / turn; w = .30 * R / turn; out = np.maximum(out, np.sqrt(np.clip(1 - (d / w) ** 2, 0, 1)) * ss(-r, -R, -R * .93))
    return out
h = np.maximum.reduce([spiral(.5, .40, .33, 1, 2.2, 0), spiral(1.5, .60, .33, -1, 2.2, np.pi), spiral(.98, .74, .16, -1, 1.5, 1), spiral(1.98, .26, .16, 1, 1.5, 2)])
for k in range(3): c = .5 + .30 * np.sin(x * np.pi + .5 + k * .16) + (k - 1) * .085; h = np.maximum(h, .8 * np.sqrt(np.clip(1 - ((y - c) / .026) ** 2, 0, 1)) * (h < .02))
h *= ss(y, .03, .08) * ss(-y, -.97, -.92); gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 5; l = np.sqrt(gx ** 2 + gy ** 2 + 1)
Image.fromarray((np.clip(np.stack([-gx / l * .5 + .5, -gy / l * .5 + .5, h], -1), 0, 1) * 255).astype(np.uint8)).save(OUT + '/relief.webp', quality=88)
