"""Wear maps for the opening's forged metal. R = brushing, G = micro-scratches, B = patina blotches. Tiles in both directions."""
import numpy as np, os, cv2
N = 512; rng = np.random.default_rng(11); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'dragon')
def smooth(a, sx, sy): f = np.fft.fft2(a); fx, fy = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N)); a = np.fft.ifft2(f * np.exp(-2 * np.pi ** 2 * ((fx * sx) ** 2 + (fy * sy) ** 2))).real; return (a - a.mean()) / a.std()
brush = .5 + .16 * smooth(rng.random((N, N)), 60, .7) + .07 * smooth(rng.random((N, N)), 14, .5)
sc = np.zeros((N, N), np.uint8)
for _ in range(150):
    x, y = rng.integers(0, N, 2); a = rng.normal(0, .5) + (np.pi / 2 if rng.random() < .15 else 0); l = rng.exponential(38) + 8; v = int(rng.uniform(60, 220))
    for ox in (-N, 0, N):
        for oy in (-N, 0, N): cv2.line(sc, (int(x + ox), int(y + oy)), (int(x + ox + np.cos(a) * l), int(y + oy + np.sin(a) * l)), v, 1, cv2.LINE_AA)
patina = .5 + .17 * smooth(rng.random((N, N)), 26, 22) + .09 * smooth(rng.random((N, N)), 7, 6) + .05 * smooth(rng.random((N, N)), 2, 2)
img = np.clip(np.stack([patina * 255, sc.astype(float), brush * 255], -1), 0, 255).astype(np.uint8); cv2.imwrite(OUT + '/metal.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 82])
