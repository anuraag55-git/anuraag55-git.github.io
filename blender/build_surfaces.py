"""Tiling surface detail for the whole site. RG = normal, B = wear (drives roughness and a little colour).
   stone: honed slate with veins, chips and pores.   metal: brushed, scratched, handled."""
import numpy as np, cv2, os
N = 512; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'scene'); rng = np.random.default_rng(8)
fx, fy = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N)); F = np.hypot(fx, fy)
def filt(k): a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * k).real; return (a - a.mean()) / a.std()
def fractal(p, lo=1 / N): return filt(np.where(F > lo, np.maximum(F, 1 / N) ** -p, 0))
def lines(n, L, spread, base=0.):
    im = np.zeros((N, N), np.uint8)
    for _ in range(n):
        x, y = rng.integers(0, N, 2); a = base + rng.normal(0, spread); l = rng.exponential(L) + 6; v = int(rng.uniform(50, 230))
        for ox in (-N, 0, N):
            for oy in (-N, 0, N): cv2.line(im, (int(x + ox), int(y + oy)), (int(x + ox + np.cos(a) * l), int(y + oy + np.sin(a) * l)), v, 1, cv2.LINE_AA)
    return im / 255.
def save(name, h, wear, k): gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); im = np.stack([wear, -gy / l * .5 + .5, -gx / l * .5 + .5], -1); cv2.imwrite(f'{OUT}/{name}.webp', (np.clip(im, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84]); print(name, os.path.getsize(f'{OUT}/{name}.webp'))
big = fractal(1.7); mid = fractal(1.15, .01); v = np.exp(-np.abs(fractal(1.9)) * 26) * (fractal(1.4) > -.2); pores = np.clip(fractal(.5, .06) - 1.7, 0, 1); chips = np.clip(fractal(1.1, .02) - 1.6, 0, 1)
save('stone', .10 * big + .16 * mid - .7 * v - .9 * pores - .7 * chips, .5 + .10 * big + .07 * mid + .35 * v + .3 * chips - .15 * pores, 1.5)
br = filt(np.exp(-((fx * 70) ** 2 + (fy * .8) ** 2) * 19.7)); sc = lines(170, 40, .5) + .8 * lines(40, 70, 1.6); hand = fractal(1.8)
save('metal', .10 * br - .5 * sc + .05 * mid, .5 + .13 * br + .3 * sc + .12 * hand, 1.1)
