"""Body scale tile: overlapping keeled scales, 4 x 4 per tile. Writes a normal map and a mask (rim, height, tint)."""
import numpy as np, os
from PIL import Image
N = 1024; C = 4; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'dragon')
u, v = np.meshgrid((np.arange(N) + .5) / N * C, (np.arange(N) + .5) / N * C); H = np.full((N, N), -1.); E = np.zeros((N, N)); T = np.zeros((N, N)); rng = np.random.default_rng(4); tint = rng.random((C, C)); LEN = 1.72
for r in range(C + 2, -4, -1):                      # painted from tail to head, so front scales overlap the ones behind
    for c in range(-1, C + 2):
        x = u - (c + (.5 if r % 2 else 0) + .5); y = (v - r) / LEN; w = .60 * np.sqrt(np.clip(1 - np.clip(y, 0, 1) ** 3.2, 0, 1)) * (1 - .10 * np.clip(y, 0, 1)); inside = (y > 0) & (y < 1) & (np.abs(x) < w); q = np.abs(x) / np.maximum(w, 1e-4)
        rim = np.minimum((1 - q) * w, (1 - y) * LEN * .55); h = .55 + .45 * y - .30 * q ** 2 + .16 * np.exp(-(x / .055) ** 2) * (1 - y) ** .5 - .5 * np.exp(-(rim / .035)) + .018 * np.sin(y * 40 + q * 4) * (1 - q)
        H = np.where(inside, h, H); E = np.where(inside, np.exp(-(rim / .075) ** 2), E); T = np.where(inside, tint[r % C, c % C], T)
gy, gx = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * N / C / 2, (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * N / C / 2; k = .16; nx, ny = -np.clip(gx, -7, 7) * k, np.clip(gy, -7, 7) * k; l = np.sqrt(nx ** 2 + ny ** 2 + 1)
Image.fromarray((np.stack([nx / l, ny / l, 1 / l], -1) * 127.5 + 127.5).astype(np.uint8)).save(OUT + '/scale-normal.webp', quality=88); Image.fromarray((np.clip(np.stack([E, (H - H.min()) / np.ptp(H), T], -1), 0, 1) * 255).astype(np.uint8)).save(OUT + '/scale-mask.webp', quality=84)
