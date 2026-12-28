"""Dragon sculpt, step 1: the head, jaw and claws as signed-distance fields.
Smooth unions behave like clay, so every part flows into the next. +Z is forward, +Y up."""
import numpy as np
from skimage.measure import marching_cubes
F = np.float32

def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def warp(p):  # proportions: a shorter, deeper, nobler face
    x, y, z = p; return x / 1.05, y / 1.13 + np.clip(z - 1.2, 0, None) * -.05, np.where(z > .9, .9 + (z - .9) * 1.2, z)
def unwarp(v):
    x, y, z = v; z2 = .9 + (z - .9) / 1.2 if z > .9 else z; return (x * 1.05, (y + max(0, z2 - 1.2) * .05) * 1.13, z2)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(p, c, r, rot=None):
    x, y, z = (p[i] - c[i] for i in range(3))
    if rot is not None:  # pitch about x
        s, q = np.sin(rot), np.cos(rot); y, z = y * q - z * s, y * s + z * q
    k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-5)
def cone(p, a, b, ra, rb, flat=1.0):
    a = np.array(a, F); b = np.array(b, F); ab = b - a
    q = [p[i] - a[i] for i in range(3)]; t = np.clip((q[0] * ab[0] + q[1] * ab[1] + q[2] * ab[2]) / float(ab @ ab), 0, 1)
    d = np.sqrt((q[0] - t * ab[0]) ** 2 + ((q[1] - t * ab[1]) * flat) ** 2 + (q[2] - t * ab[2]) ** 2); return d - (ra + (rb - ra) * t)
def chain(p, pts, k=.03, flat=1.0):
    d = None
    for (a, ra), (b, rb) in zip(pts, pts[1:]):
        c = cone(p, a, b, ra, rb, flat); d = c if d is None else smin(d, c, k)
    return d

def grid(lo, hi, h):
    ax = [np.arange(l, u + h, h, dtype=F) for l, u in zip(lo, hi)]; return ax, np.meshgrid(*ax, indexing='ij', sparse=True)

# the profile of the mouth line: lifts towards the cheek, dips and curls at the lip
def lipline(z): return -.035 - .05 * np.sin((z - .55) * 2.6) + .07 * np.exp(-((z - 2.02) / .16) ** 2) - .05 * np.clip((.8 - z), 0, 1)

def skull(p):
    x, y, z = p; ax = np.abs(x); q = (ax, y, z)
    d = ell(q, (0, .29, .24), (.41, .41, .52), -.1)                                   # cranium
    d = smin(d, cone(q, (0, .02, -.75), (0, .1, .1), .50, .45), .22)                  # neck
    d = smin(d, chain(q, [((0, .20, .72), .29), ((0, .13, 1.35), .235), ((0, .10, 1.92), .215)], .08), .16)   # muzzle
    d = smin(d, ell(q, (.10, .155, 1.98), (.185, .135, .225)), .09)                   # broad nose pad
    d = smin(d, ell(q, (.165, .235, 2.03), (.085, .075, .115), .25), .05)              # nostril wing
    d = smin(d, ell(q, (.33, .06, .50), (.145, .27, .36), .1), .13)                    # jaw muscle
    d = smin(d, chain(q, [((.12, .37, 1.20), .055), ((.29, .455, .96), .085), ((.40, .50, .66), .085), ((.50, .60, .36), .045), ((.56, .70, .14), .012)], .05), .075)   # brow, sweeping out to a point
    d = smin(d, chain(q, [((.20, .15, 1.42), .045), ((.315, .16, 1.05), .07), ((.40, .10, .66), .075), ((.50, .06, .36), .035), ((.60, .03, .10), .010)], .05), .07)   # cheekbone
    d = smin(d, chain(q, [((0, .43, .95), .07), ((0, .365, 1.35), .062), ((0, .325, 1.72), .055)], .04), .10)                                            # bridge
    for zz, r in ((1.02, .06), (1.2, .055), (1.38, .05), (1.55, .044)): d = smin(d, ell(q, (0, .455 - (zz - 1.0) * .20, zz), (r * .8, r, r * 1.35), -.5), .035)      # bridge plates
    d = smin(d, chain(q, [((.215, .0, .78), .055), ((.235, -.02, 1.1), .06), ((.235, .0, 1.45), .058), ((.225, -.015, 1.78), .062), ((.15, .03, 2.06), .06), ((0, .035, 2.15), .06)], .05), .05)   # rolled upper lip
    d = smin(d, chain(q, [((.10, .27, 1.88), .03), ((.20, .225, 1.62), .034), ((.235, .15, 1.38), .02)], .04), .05)                                       # snarl folds
    d = smin(d, chain(q, [((.12, .33, 1.68), .024), ((.21, .28, 1.42), .03), ((.24, .2, 1.22), .016)], .04), .045)
    # eye socket, then lids
    eye = (.300, .305, .90)
    d = smax(d, -(ell(q, (.345, .30, .92), (.135, .125, .17))), .05)
    d = smin(d, chain(q, [((.255, .345, 1.075), .028), ((.338, .425, .935), .042), ((.392, .385, .76), .036)], .03), .035)
    d = smin(d, chain(q, [((.262, .275, 1.075), .022), ((.348, .200, .94), .032), ((.400, .248, .77), .028)], .03), .03)
    # nostrils
    d = smax(d, -chain(q, [((.175, .235, 2.17), .034), ((.185, .262, 2.06), .046), ((.150, .27, 1.93), .024)], .03), .025)
    # open the mouth: everything between the lip line and the jaw goes
    m = np.maximum(y - (lipline(z) - .045), -(z - .62)); m = np.maximum(m, ax - .5)
    d = smax(d, -np.maximum(m, y * 0 - (y + .75)), .03)
    pal = ell(q, (0, -.11, 1.35), (.165, .125, .72)); d = smax(d, -pal, .03)            # palate
    return d

def horn_path(): return [((.17, .50, .20), .115), ((.27, .74, -.12), .105), ((.42, .98, -.50), .088), ((.56, 1.16, -.98), .068), ((.58, 1.36, -1.46), .046), ((.46, 1.62, -1.82), .022), ((.36, 1.80, -1.94), .006)]
def horns(p):
    x, y, z = p; q = (np.abs(x), y, z); d = chain(q, horn_path(), .05)
    d = smin(d, chain(q, [((.44, 1.0, -.55), .066), ((.70, 1.20, -.62), .046), ((.86, 1.46, -.80), .024), ((.88, 1.66, -.98), .006)], .04), .06)
    d = smin(d, chain(q, [((.57, 1.24, -1.18), .044), ((.78, 1.40, -1.40), .026), ((.86, 1.58, -1.62), .005)], .03), .05)
    s = (.30 * (np.abs(x)) + .55 * y - .78 * z); groove = np.abs(np.sin(s * 26 + np.arctan2(y - .9 - (-z) * .4, np.abs(x) - .45) * 1.0)) ** .6
    fade = np.clip((-z + .15) * 1.2, 0, 1) * np.clip((2.0 + z) * 1.5, 0, 1); return d - .011 * groove * fade

def jaw(p):
    x, y, z = p; ax = np.abs(x); q = (ax, y, z)
    d = chain(q, [((.30, -.10, .42), .10), ((.245, -.20, .85), .085), ((.185, -.235, 1.35), .075), ((.12, -.225, 1.78), .064), ((0, -.215, 1.90), .064)], .06)
    d = smin(d, chain(q, [((0, -.26, .60), .12), ((0, -.285, 1.2), .085), ((0, -.27, 1.8), .085)], .06), .10)
    d = smin(d, ell(q, (0, -.285, 1.80), (.085, .06, .11)), .07)                        # chin
    d = smin(d, chain(q, [((.235, -.105, .92), .035), ((.195, -.13, 1.35), .036), ((.13, -.12, 1.78), .04), ((0, -.115, 1.96), .042)], .04), .045)   # lower lip
    d = smin(d, chain(q, [((.30, -.24, .74), .045), ((.335, -.31, .48), .03), ((.36, -.40, .22), .006)], .03), .05)                                 # jaw spur
    d = smax(d, -ell(q, (0, -.045, 1.35), (.135, .135, .62)), .035)
    t = chain(q, [((0, -.15, .75), .085), ((0, -.125, 1.2), .075), ((0, -.10, 1.55), .058), ((0, -.045, 1.80), .03)], .05, 1.6); return smin(d, t, .015)

def teeth(p, upper=True):
    x, y, z = p; q = (np.abs(x), y, z); T = []
    if upper:
        T += [([(.185, .0, 1.90), (.205, -.13, 1.935), (.19, -.255, 1.90)], .042), ([(.10, .0, 2.08), (.105, -.06, 2.11), (.10, -.115, 2.10)], .024), ([(.035, .0, 2.12), (.036, -.05, 2.15), (.034, -.09, 2.145)], .018)]
        T += [([(.222, .0, zz), (.232, -.05, zz + .01), (.222, -.10 + .018 * i, zz)], .025 - .002 * i) for i, zz in enumerate((1.72, 1.57, 1.42, 1.27, 1.13))]
    else:
        T += [([(.115, -.13, 1.86), (.135, .0, 1.885), (.125, .105, 1.85)], .034), ([(.04, -.12, 1.95), (.042, -.05, 1.975), (.04, -.015, 1.97)], .017)]
        T += [([(.165 + .012 * i, -.13, zz), (.18 + .012 * i, -.075, zz), (.172 + .012 * i, -.035 - .008 * i, zz)], .021) for i, zz in enumerate((1.64, 1.50, 1.36, 1.22))]
    d = None
    for pts, r in T:
        c = chain(q, [(pts[0], r), (pts[1], r * .72), (pts[2], .002)], .01); d = c if d is None else np.minimum(d, c)
    return d

def ears(p):
    x, y, z = p; q = (np.abs(x), y, z)
    d = chain(q, [((.40, .30, .22), .07), ((.62, .33, -.02), .115), ((.84, .30, -.34), .075), ((1.0, .24, -.60), .006)], .05, 1.25)
    return smax(d, -chain(q, [((.50, .40, .16), .03), ((.68, .46, -.02), .085), ((.86, .40, -.32), .05), ((.98, .30, -.54), .003)], .04, 1.15), .03)

def cells(P, size):
    """rounded overlapping scales from a 3-D cell pattern; returns height 0..1"""
    g = P / size; b = np.floor(g); best = np.full(len(P), 9., F); sec = best.copy(); rng = np.random.default_rng(3)
    H = rng.random((17, 17, 17, 3)).astype(F) * .62 + .19
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for k in (-1, 0, 1):
                c = b + (i, j, k); ci = (c.astype(int)) % 17; o = H[ci[:, 0], ci[:, 1], ci[:, 2]]; r = g - c - o; r = r * (1, 1, .78); d = (r * r).sum(1)
                n = d < best; sec = np.where(n, best, np.minimum(sec, d)); best = np.where(n, d, best)
    return np.clip((np.sqrt(sec) - np.sqrt(best)) * 1.7, 0, 1)

def mesh(f, lo, hi, h, mirror=True):
    ax, p = grid((0 - 2 * h if mirror else lo[0], lo[1], lo[2]), hi, h); d = np.broadcast_to(f(p), [len(a) for a in ax]).astype(F)
    v, fa, n, _ = marching_cubes(d, 0, spacing=(h, h, h)); v += (ax[0][0], ax[1][0], ax[2][0]); return v, fa

EYE = ((.276, .310, .905), .122)

def leg(p):   # shoulder at the origin, reaching out, down and forward
    q = p; d = chain(q, [((-.16, .16, -.05), .30), ((.10, -.08, -.10), .27), ((.30, -.42, -.36), .165), ((.36, -.56, -.44), .135)], .10)
    d = smin(d, chain(q, [((.36, -.56, -.44), .13), ((.44, -.74, -.14), .125), ((.50, -.90, .16), .085), ((.52, -.95, .26), .10)], .06), .07)
    d = smin(d, chain(q, [((.37, -.56, -.46), .07), ((.44, -.58, -.68), .035), ((.50, -.52, -.86), .004)], .03), .05)     # elbow spur
    d = smin(d, ell(q, (.53, -.965, .34), (.155, .085, .15)), .05)
    for i, a in enumerate((-.62, -.2, .22, .64)):
        s, c = np.sin(a), np.cos(a); b = (.53 + s * .10, -.955, .40 + c * .05); k = (.53 + s * .22, -.905, .40 + c * .20); t = (.53 + s * .31, -1.0, .40 + c * .33); d = smin(d, chain(q, [(b, .062), (k, .052), (t, .042)], .03), .03)
    d = smin(d, chain(q, [((.44, -.97, .26), .05), ((.38, -.96, .16), .045), ((.35, -1.03, .08), .036)], .03), .03); return d
def talons(p):
    T = []
    for a in (-.62, -.2, .22, .64):
        s, c = np.sin(a), np.cos(a); T.append([((.53 + s * .305, -.995, .40 + c * .32), .04), ((.53 + s * .375, -1.06, .40 + c * .42), .029), ((.53 + s * .39, -1.17, .40 + c * .445), .002)])
    T.append([((.352, -1.02, .085), .034), ((.335, -1.09, .02), .024), ((.338, -1.18, .0), .002)]); d = None
    for t in T: c = chain(p, t, .015); d = c if d is None else np.minimum(d, c)
    return d
