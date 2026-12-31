#!/usr/bin/env python3
"""Builds the game's sprite sheets in src/assets from the CC0 packs in art/packs.

Run with:  bun run art      (needs Python 3 and Pillow)
"""
import colorsys, json, math, os, random
from PIL import Image, ImageChops, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS, OUT = ROOT + '/art/packs/', ROOT + '/src/assets/'
meta = {}


def load(path):
    return Image.open(PACKS + path).convert('RGBA')


def rgb(c):
    c = c if len(c) == 7 else '#' + ''.join(x * 2 for x in c[1:])
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def rgba(c):
    return rgb(c) + (255,)


def frames(sheet, w):
    return [sheet.crop((i * w, 0, i * w + w, sheet.height)) for i in range(sheet.width // w)]


def flip(im):
    return im.transpose(Image.FLIP_LEFT_RIGHT)


def double(im):
    return im.resize((im.width * 2, im.height * 2), 0)


def tight(im):
    return im.crop(im.getchannel('A').getbbox())


def ramp(im, cols, gamma=1.0, only=None):
    """Recolour by brightness: darkest pixel gets the first colour, brightest the last."""
    c = [rgb(x) for x in cols]
    lut = []
    for i in range(256):
        t = (i / 255) ** gamma * (len(c) - 1)
        k = min(int(t), len(c) - 2)
        lut.append(tuple(round(c[k][j] + (c[k + 1][j] - c[k][j]) * (t - k)) for j in range(3)))
    src, out = im.load(), im.copy()
    dst = out.load()
    bright = lambda p: max(p[:3]) * .5 + sum(p[:3]) / 6
    vals = [bright(src[x, y]) for y in range(im.height) for x in range(im.width) if src[x, y][3]]
    lo, hi = min(vals), max(vals)
    for y in range(im.height):
        for x in range(im.width):
            p = src[x, y]
            if p[3] and (only is None or only(*p[:3])):
                dst[x, y] = lut[int(255 * (bright(p) - lo) / max(1, hi - lo))] + (p[3],)
    return out


def hue(im, deg, s=1.0, v=1.0):
    a = im.getchannel('A')
    h, ss, vv = im.convert('RGB').convert('HSV').split()
    h = h.point(lambda x: (x + int(deg * 255 / 360)) % 256)
    ss = ss.point(lambda x: int(min(255, x * s)))
    vv = vv.point(lambda x: int(min(255, x * v)))
    o = Image.merge('HSV', (h, ss, vv)).convert('RGBA')
    o.putalpha(a)
    return o


def dim(im, k):
    return Image.merge('RGBA', [c.point(lambda v: int(min(255, v * k))) for c in im.split()[:3]] + [im.getchannel('A')])


def same_box(fr):
    """Trim every frame with one shared box, so the animation does not jump."""
    b = None
    for f in fr:
        q = f.getchannel('A').getbbox()
        b = q if not b else (min(b[0], q[0]), min(b[1], q[1]), max(b[2], q[2]), max(b[3], q[3]))
    return [f.crop(b) for f in fr]


def save(im, name):
    im.save(OUT + name + '.png', optimize=True)


# ---- terrain: one 72x78 patch per theme, cut from the big rock of Warped Caves
ROCK = load('warped-caves/tilesets.png')
THEMES = {
    'snow': ['#141c2c', '#33455e', '#7a94ac', '#dcebf4', '#ffffff'],
    'ice': ['#081535', '#123a75', '#2a72b8', '#74c6f0', '#e0faff'],
    'salt': ['#06141b', '#0f3238', '#1d5b58', '#45967c', '#b5e3a4'],
    'grass': ['#101c20', '#1f3a30', '#3f7a3a', '#a8c83a', '#f0f08a'],
    'hard': ['#15121c', '#2e2a3a', '#565068', '#8f88a4', '#d6d0e4'],
    'amber': ['#2a0f04', '#6b2f08', '#b9650f', '#f0a92a', '#fff0a6'],
    'pink': ['#2a1420', '#6a3448', '#b8748a', '#f0bcc4', '#fff4f0'],
    'bloom': None, 'flesh': ['#2a0f2e', '#6b2a5e', '#b0527e', '#e8a0a0', '#ffe6d2'], 'hedge': ['#0a1c1c', '#17483c', '#2f8a5a', '#8ce07a', '#f0ffc0'],
    'hot': ['#141a0c', '#33421a', '#5f7a26', '#a3cc3a', '#efff9c'], 'honey': ['#2a1204', '#7a3a0a', '#c87a14', '#f0ac2e', '#fff0a6'],
    'lava': ['#3a0c06', '#8a1f0a', '#d8481a', '#ff9a2a', '#fff0a0'], 'scorch': ['#1c0a0e', '#4a1c1c', '#8a3a30', '#d8786a', '#ffe0c8'], 'storm': ['#0c1232', '#26356e', '#5570b8', '#b4d4f6', '#ffffff'],
    'glass': ['#0c2c40', '#1f6a8a', '#5cc4cc', '#c8fff0', '#ffffff'], 'frost': ['#10183a', '#3a5a9c', '#8ab4e8', '#e0f0ff', '#ffffff'],
    'meadow': ['#3a2214', '#6a4426', '#9a7038', '#7cc84a', '#f0ffb0'], 'copper': ['#1a0f12', '#4a2a22', '#8a5535', '#c98f52', '#f6d79a'],
    'wood': ['#1c100c', '#4a2c1c', '#7a4c2c', '#b07a44', '#e8c088'],
}


def tiles():
    sheet = Image.new('RGBA', (72 * len(THEMES), 78))
    for i, cols in enumerate(THEMES.values()):
        sheet.alpha_composite((ramp(ROCK, cols) if cols else ROCK).crop((204, 106, 276, 184)), (i * 72, 0))
    save(sheet, 'tiles')
    meta['themes'] = list(THEMES)


# ---- materials
def shades(c):
    h, l, s = colorsys.rgb_to_hls(*[v / 255 for v in rgb(c)])
    f = lambda L: '#%02x%02x%02x' % tuple(int(255 * max(0, min(1, v))) for v in colorsys.hls_to_rgb(h, L, s))
    return ['#0d0a14', f(max(.1, l * .38)), f(l * .72), f(min(.9, l * 1.05)), f(min(.95, l + (1 - l) * .55)), '#ffffff']


ITEMS = [  # name, icon, colour (None keeps the icon as drawn)
    ('Scrap alloy', 'E_Metal05', '#8f9aa6'), ('Water ice', 'I_Crystal01', '#9fe6ff'), ('Nickel', 'I_Rock05', '#cfc7a8'),
    ('Airstone', 'I_Opal', '#bfeaff'), ('Rubber sap', 'I_Water', None), ('Lithium', 'ORE', '#ff9fb4'),
    ('Methane ice', 'I_Bottle03', '#9fe8d0'), ('Titanium', 'I_Rock05', '#dfe6ee'), ('Frozen bug', 'I_ScorpionClaw', '#7be0a0'),
    ('Spring steel', 'ORE', '#c4ced8'), ('Cork stone', 'I_Rock05', '#c89a62'), ('Halite', 'I_Crystal03', '#ff9a8a'),
    ('Cobalt', 'I_Rock05', '#3f63ff'), ('Lumen gland', 'I_Antidote', None), ('Manganese', 'I_Agate', '#8b7f94'),
    ('Breathless pearl', 'I_Jade', '#c9c4e6'), ('Lead', 'I_Rock05', '#98a2b8'), ('Cargo pod', 'I_Chest01', None),
    # the Bloom. New items go at the end, because saved games remember items by their place in this list
    ('Biogel', 'I_Bottle03', '#d66cff'), ('Neural coral', 'ORE', '#ff7fb0'), ('Seed core', 'I_Jade', '#b8ff6a'), ('Osmium', 'I_Rock05', '#6fa0e6'),
    ('Pressed gem', 'I_Diamond', '#7fe0ff'), ('Gill plank', 'E_Wood04', None), ('Bouncecap', 'I_C_Mushroom', '#ff5a4f'), ('Shrinkcap', 'I_C_Mushroom', '#5fb4ff'),
    ('Upcap', 'I_C_Mushroom', '#ffd23f'), ('Blackcap', 'I_C_Mushroom', '#4a4660'), ('Moonmilk', 'I_Bottle03', '#f4f1ff'), ('Truffle heart', 'I_C_Nut', None),
    # Hull Nine
    ('Circuit slab', 'E_Metal06', None), ('Access key', 'I_Key05', None), ('Superconductor', 'ORE', '#7de3ff'), ('Crew log', 'I_Book', None),
    ('Boron crystal', 'I_Crystal03', '#c8b4ff'), ('Radium salt', 'I_Crystal03', '#7dffb0'), ('Pitchblende', 'I_Rock05', '#a3d83a'),
    ('Royal jelly', 'I_Bottle03', '#ffe27a'), ('Amber wax', 'I_GoldBar', None), ('Singing comb', 'E_Gold01', None),
    # the Red Decks
    ('Uranium', 'I_Rock05', '#a6ff3f'), ('Plasma glass', 'I_Diamond', '#ff6a3a'), ('Fused gold', 'ORE', '#ffc83f'), ('Control rod', 'I_Telescope', None),
    ('Tungsten', 'ORE', '#a9c0cc'), ('Uranium glass', 'I_Jade', '#b6ff3c'), ('Cobalt-60', 'I_Opal', '#5fc8ff'), ('Firesalt', 'I_Crystal03', '#ff7a3f'), ('Felt moss', 'I_Clover', None),
    ('Badge', 'Ac_Medal01', None), ('Solid lightning', 'I_Crystal03', '#ffe45a'), ('Hanging rain', 'I_Crystal01', '#8fc4ee'), ('Thunder in a jar', 'I_Bottle03', '#c9b8ff'),
    # the Memory Stacks
    ('Memory shard', 'I_Diamond', '#9ffcff'), ('Quantum salt', 'I_Crystal03', '#e8f0ff'), ('Name plate', 'E_Metal07', '#d8b36a'), ('Iridium', 'I_Rock05', '#d0a8ff'),
    ('Thorium', 'ORE', '#ffdf6e'), ('Corium', 'I_SolidShell', None), ('Overdue book', 'W_Book06', None),
    # the Cold Core
    ('Dark ice', 'I_Diamond', '#5a6cff'), ('Star seed', 'I_Opal', '#fff2b0'), ('Null metal', 'ORE', '#6a7090'), ('Your first helmet', 'HELMET', None), ('Frozen flame', 'I_Torch02', None),
]


def icon(name, col):
    if name == 'ORE':
        return ramp(load('mineral-icons/ore_grayscale.png'), shades(col)[1:], .75)
    if name == 'HELMET':
        return load('minery-icons/Mineria.png').crop((0, 0, 32, 32))
    a = load('rpg-icons/' + name + '.png').crop((1, 1, 33, 33))
    if not col:
        return a
    if name == 'I_Rock05':
        vivid = lambda r, g, b: max(r, g, b) - min(r, g, b) > 38
        h, l, s = colorsys.rgb_to_hls(*[v / 255 for v in rgb(col)])
        c = '#%02x%02x%02x' % tuple(int(255 * v) for v in colorsys.hls_to_rgb(h, min(.72, max(.5, l)), min(1, s * 1.5 + .12)))
        k = shades(c)
        stone = ramp(a, ['#0d0a14', '#2a2733', '#4d4858', '#7a7484'], 1, lambda *p: not vivid(*p))
        return ramp(stone, [k[2], k[3], k[3], k[4]], .9, vivid)
    return ramp(a, shades(col), .8)


def pit(it, rim='#6d86a8', base='#0a101c'):
    """The dark hollow around an ore, so it reads as stuck inside the rock."""
    big = Image.new('L', (40, 40))
    big.paste(it.getchannel('A'), (4, 4))
    o = Image.new('RGBA', (40, 40))
    for r in (3, 2):
        g = Image.new('L', (40, 40))
        for dx in range(-r, r + 1):
            for dy in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r + 1:
                    g = ImageChops.lighter(g, ImageChops.offset(big, dx, dy))
        lay = Image.new('RGBA', (40, 40), rgba(rim if r == 3 else base))
        lay.putalpha(g.point(lambda v: v * (110 if r == 3 else 255) // 255))
        o.alpha_composite(lay)
    o.alpha_composite(it, (4, 4))
    return o


def items():
    sheet = Image.new('RGBA', (40 * len(ITEMS), 72))
    for i, (_, name, col) in enumerate(ITEMS):
        a = icon(name, col)
        sheet.alpha_composite(pit(a), (i * 40, 0))
        sheet.alpha_composite(a, (i * 40 + 4, 40))
    save(sheet, 'items')
    meta['items'] = [n for n, _, _ in ITEMS]


def gear():
    """Weapons, machine parts and tools, 32x32 each. Names match WEAPONS and Part in src/data.ts."""
    rpg = lambda n: load('rpg-icons/' + n + '.png').crop((1, 1, 33, 33))
    mine = lambda x, y: load('minery-icons/Mineria.png').crop((x * 32, y * 32, x * 32 + 32, y * 32 + 32))
    G = {
        'flare': ramp(rpg('W_Gun001'), ['#1a0a0c', '#7a2418', '#d8562e', '#ffa04a', '#fff0b8']),
        'rivet': rpg('I_Cannon01'),
        'arc': ramp(rpg('I_Cannon03'), ['#0a1430', '#2a4a9c', '#5aa8f0', '#b8f0ff', '#ffffff']),
        'frost': ramp(rpg('W_Gun003'), ['#0a2030', '#1f6a8c', '#4fc4e8', '#c0f4ff', '#ffffff']),
        'magnet': rpg('I_Cannon04'),
        'plasma': rpg('W_Staff06'),
        'echo': rpg('S_Wind03'),
        'drill': mine(1, 1), 'hull': rpg('E_Metal04'), 'oxygen': rpg('P_Blue06'), 'battery': rpg('S_Thunder01'), 'cargo': mine(1, 4),
        'lamp': mine(0, 0), 'jets': rpg('S_Fire03'), 'scanner': rpg('I_Telescope'),
        'ribs': rpg('E_Metal03'), 'heated': ramp(rpg('S_Fire03'), ['#3a0c06', '#b83a14', '#ff9a2a', '#ffe08a', '#ffffff']), 'nulled': rpg('I_Feather02'), 'coin': ramp(rpg('I_BronzeCoin'), ['#3a1c10', '#8a4a22', '#d08a48', '#ffd9a0']), 'tungsten': ramp(rpg('E_Metal01'), ['#10181c', '#3a5058', '#7a98a4', '#c4dce4', '#ffffff']), 'boron': ramp(rpg('E_Metal09'), ['#1a1030', '#4a2f86', '#8a6ad8', '#c8b4ff', '#ffffff']), 'lining': ramp(rpg('I_SilverBar'), ['#10131c', '#3a4256', '#6d7a94', '#a8b4c8', '#e4eaf4']),
        'rebreather': ramp(rpg('C_Elm04'), ['#1c0f08', '#6b3a14', '#c8862e', '#ffd27a', '#fff6d8']),
    }
    sheet = Image.new('RGBA', (32 * len(G), 32))
    for i, a in enumerate(G.values()):
        sheet.alpha_composite(a, (i * 32, 0))
    save(sheet, 'gear')
    meta['gear'] = list(G)


# ---- the machine, drawn without its drill so the drill can point any way
CW, CH = 100, 92
WX, WY, WW, WH = 57, CH - 50, 19, 16
TANK = frames(load('sideview-sci-fi/tank-unit.png'), 128)
PAINT = {
    'digger': [['#2a1608', '#8a5a10', '#e0a41a', '#ffd84a', '#fff3a8'], ['#2a0a0c', '#86201c', '#d8432e', '#ff8a5a', '#ffe0c0'],
               ['#0a1630', '#1c4a8c', '#3a8ad8', '#86c8ff', '#e6f6ff']],
    'spider': [['#1a1024', '#4a2f6e', '#8a5cc4', '#c8a0f4', '#f4e6ff'], ['#0a201c', '#1f5a4a', '#3fa07c', '#9ae0b8', '#e8fff0'],
               ['#240e14', '#6a2434', '#c04a5c', '#f49aa0', '#ffe8e4']],
    'bee': [['#2a1608', '#8a5a10', '#e0a41a', '#ffd84a', '#fff3a8'], ['#1a0f24', '#5a3a7a', '#a878d0', '#dcb8f4', '#f8f0ff'], ['#0a2018', '#2a6a50', '#58b088', '#b0ecc8', '#f0fff6']],
    'island': [['#16301a', '#3f7a34', '#8cc04a', '#d8ee7a', '#fbffd8'], ['#3a1c10', '#8a4a22', '#e0903a', '#ffd27a', '#fff6d8'], ['#1a1c3a', '#4a4f8a', '#8a9ad8', '#ccd8ff', '#ffffff']],
    'star': [['#070a24', '#141c52', '#26338a', '#4a5cc8', '#b8c4ff'], ['#1c0824', '#4a1c5a', '#7a3a98', '#b87ad8', '#f0ccff'], ['#04201c', '#0f4a44', '#1f7a70', '#5cc4b0', '#ccfff0']],
    'crystal': [['#0c2a4a', '#2a7ab8', '#6cc8f0', '#c0f0ff', '#ffffff'], ['#2a1040', '#7a3a98', '#c07ad8', '#f0c0ff', '#ffffff'], ['#0c3028', '#2a8a6a', '#6cd8b0', '#c8ffe8', '#ffffff']],
    'hat': [['#140c30', '#3a2a86', '#6a55d8', '#a99cff', '#f0ecff'], ['#2a0c14', '#7a1f3a', '#c8486a', '#ff9ab0', '#ffe8ee'], ['#0a2018', '#1f6a50', '#48b088', '#a8f0cc', '#f0fff6']],
    'cap': [['#2a0f14', '#8a2f34', '#d85a50', '#ffa890', '#ffeadd'], ['#0c1c2a', '#2a5a7a', '#4a9ac8', '#a0d8f0', '#f0fbff'],
            ['#1c1430', '#4a3a78', '#8a6ac8', '#ccb0f4', '#f8f0ff']],
}


def body(i, pal, tracks=True):
    t = ramp(TANK[i % 4], pal, 1, lambda r, g, b: r > b + 20)
    o = Image.new('RGBA', (CW, CH))
    d = ImageDraw.Draw(o)
    c = [rgba(x) for x in pal]
    back = t.crop((10, 6, 56, 64)) if tracks else t.crop((10, 6, 56, 50))
    o.alpha_composite(back, (8, CH - 58))
    if tracks:
        o.alpha_composite(t.crop((86, 42, 119, 64)), (58, CH - 22))
    B = CH - 20
    d.rectangle((46, B - 14, 86, B + (4 if tracks else 2)), fill=c[1])
    d.rectangle((46, B - 14, 86, B - 12), fill=c[3])
    d.rectangle((46, B - 11, 86, B - 4), fill=c[2])
    for k in range(6):
        d.polygon([(48 + k * 7, B - 1), (51 + k * 7, B - 1), (48 + k * 7, B + 3), (45 + k * 7, B + 3)], fill=rgba('#1d1a22'))
    d.rectangle((52, CH - 57, 81, B - 13), fill=c[1])
    d.rectangle((53, CH - 56, 80, B - 14), fill=c[2])
    d.rectangle((53, CH - 56, 80, CH - 54), fill=c[4])
    d.rectangle((53, CH - 53, 54, B - 15), fill=c[3])
    d.rectangle((50, CH - 59, 83, CH - 57), fill=c[1])
    d.rectangle((50, CH - 60, 83, CH - 59), fill=c[3])
    d.rectangle((WX - 1, WY - 1, WX + WW, WY + WH), fill=rgba('#1d1a22'))
    d.rectangle((WX, WY, WX + WW - 1, WY + WH - 1), fill=(0, 0, 0, 0))
    d.rectangle((82, CH - 54, 85, CH - 50), fill=rgba('#fff6c0'))
    d.rectangle((82, CH - 55, 84, CH - 55), fill=rgba('#8a90a0'))
    d.rectangle((30, CH - 63, 33, CH - 54), fill=rgba('#4a4e5c'))
    d.line((30, CH - 63, 30, CH - 54), fill=rgba('#9aa2b4'))
    d.rectangle((29, CH - 64, 34, CH - 62), fill=rgba('#6d7486'))
    d.rectangle((84, B - 16, 90, B + 1), fill=rgba('#3b4256'))
    d.rectangle((84, B - 16, 90, B - 14), fill=rgba('#aebccb'))
    return o


def spider_body(i, pal):
    g, o = body(i, pal, False), Image.new('RGBA', (CW, CH))
    leg = {0: (pal[0], pal[1]), 1: (pal[1], pal[2])}
    for front in (0, 1):
        if front:
            o.alpha_composite(g, (0, 0))
        d = ImageDraw.Draw(o)
        for k in range(4):
            s = math.sin(i * 1.57 + k * 2.1 + front * 1.6) * 3
            bx = 30 + k * 13
            kx, ky = bx + (-22, -12, 12, 22)[k] + s, CH - 46 + abs(s)
            fx = bx + (-26, -14, 15, 26)[k] + s * 1.6
            for w, cc in ((5, '#140c1e'), (3, leg[front][0]), (1, leg[front][1])):
                d.line((bx, CH - 32, kx, ky), fill=rgba(cc), width=w)
                d.line((kx, ky, fx, CH - 1), fill=rgba(cc), width=w)
    return o


def cap_body(i, pal):
    g = body(i, pal)
    c, r = {'#2a0f14': (0, 0), '#0c1c2a': (0, 1), '#1c1430': (0, 2)}[pal[0]]
    top = shroom(c, r, 97, 98, 64, 95).crop((0, 0, 64, 15))
    g.alpha_composite(top, (66 - top.width // 2, CH - 69))
    return g


def island_body(i, pal):
    """A small island that agreed to be a machine."""
    o, b = Image.new('RGBA', (CW, CH)), (0, 1, 2, 1)[i % 4]
    cliffs = load('magic-cliffs/tileset.png')
    isle = tight(cliffs.crop((40, 22, 142, 100)))
    isle = isle.crop((0, 0, min(isle.width, 100), min(74, isle.height))).resize((92, 40), Image.LANCZOS)
    isle.putalpha(isle.getchannel('A').point(lambda v: 255 if v > 120 else 0))
    tree = tight(cliffs.crop((194, 44, 318, 162)))
    tree = tree.resize((38, 36), Image.LANCZOS)
    tree.putalpha(tree.getchannel('A').point(lambda v: 255 if v > 120 else 0))
    cab = body(i, pal, False).crop((0, 0, CW, CH - 20))
    o.alpha_composite(tree, (4, CH - 70 - b))
    o.alpha_composite(cab, (0, 0))
    o.alpha_composite(isle, (4, CH - 40))
    o.alpha_composite(cab.crop((48, CH - 60, CW, CH - 30)), (48, CH - 60))
    return o


def star_body(i, pal):
    """The Night Sky: somebody parked a piece of it."""
    g, o, r, b = body(i, pal, False), Image.new('RGBA', (CW, CH)), random.Random(3), (0, 1, 2, 1)[i % 4]
    q = g.load()
    for n in range(150):
        x, y = r.randrange(8, 86), r.randrange(CH - 60, CH - 16)
        if q[x, y][3] and q[x, y][2] > 60:
            q[x, y] = rgba(['#ffffff', '#ffe27a', '#9fd4ff'][(n + i) % 3])
    d = ImageDraw.Draw(o)
    d.arc((-6, CH - 44, 100, CH - 20), 180, 360, fill=rgba('#c8a0ff'), width=2)
    o.alpha_composite(g, (0, 0))
    d = ImageDraw.Draw(o)
    d.arc((-6, CH - 44, 100, CH - 20), 0, 180, fill=rgba('#ffd86a'), width=3)
    a = i * math.pi / 2
    x, y = 46 + math.cos(a) * 46, CH - 32 + math.sin(a) * 12
    d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=rgba('#fff0b8'))
    return o


def geode_body(i, pal):
    """The Geode: glass panels, and crystals where the engine was."""
    g, o = body(i, pal), Image.new('RGBA', (CW, CH))
    d = ImageDraw.Draw(o)
    for x, h, w, c in ((16, 30, 7, '#e07ad8'), (26, 40, 8, '#7fd8ff'), (38, 34, 7, '#b48cff'), (46, 24, 5, '#8ff0d0')):
        y, light = CH - 46, tuple(int(v + (255 - v) * .5) for v in rgb(c)) + (255,)
        d.polygon([(x - w // 2, y), (x - w // 2 - 2, y - h + 9), (x, y - h), (x + w // 2 + 2, y - h + 9), (x + w // 2, y)], fill=rgba(c))
        d.polygon([(x - w // 2, y), (x - w // 2 - 2, y - h + 9), (x, y - h), (x - 1, y)], fill=light)
    o.alpha_composite(g)
    return o


def cart_body(i, pal):
    """The Wizard's Cart: no tracks, a hat, and sparks where the wheels should be."""
    g, o, b, r = body(i, pal, False), Image.new('RGBA', (CW, CH)), (0, 1, 2, 1)[i % 4], random.Random(i)
    o.alpha_composite(g, (0, -8 - b + 4))
    d, cx, by = ImageDraw.Draw(o), 67, CH - 63 - b
    d.ellipse((cx - 24, by - 3, cx + 24, by + 4), fill=rgba(pal[0]))
    d.ellipse((cx - 22, by - 3, cx + 22, by + 2), fill=rgba(pal[2]))
    for k in range(20):
        w, xx = int(13 * (1 - k / 20)) + 1, cx + (-(k - 12) if k > 12 else 0)
        d.line((xx - w, by - k, xx + w, by - k), fill=rgba(pal[1]))
        d.line((xx - w, by - k, xx - w // 3, by - k), fill=rgba(pal[3]))
    d.rectangle((cx - 13, by - 3, cx + 13, by - 1), fill=rgba('#ffd257'))
    d.rectangle((cx - 3, by - 10, cx - 1, by - 8), fill=rgba('#ffe9a0'))
    for _ in range(26):
        x, y = r.randrange(18, 90), r.randrange(CH - 18, CH)
        d.point((x, y), fill=rgba(r.choice(['#ffe27a', '#b8a8ff', '#ffffff'])))
        d.point((x + 1, y), fill=rgba('#8a78ff'))
    return o


def bee_body(i, pal):
    g, o = body(i, pal), Image.new('RGBA', (CW, CH))
    q = g.load()
    for x in range(8, 54):
        for y in range(CH - 58, CH - 22):
            if q[x, y][3] and (x // 7) % 2 and max(q[x, y][:3]) > min(q[x, y][:3]) + 20:
                v = max(q[x, y][:3])
                q[x, y] = (v // 5, v // 6, v // 5, 255)
    d, w = ImageDraw.Draw(o), (0, 8)[i % 2]
    for dx in (0, 14):
        d.ellipse((14 + dx, 2 + w, 34 + dx, 38 + w // 2), fill=(214, 240, 255, 210), outline=rgba('#6a94b8'))
        d.line((24 + dx, 8 + w, 26 + dx, 34), fill=rgba('#9cc4e0'))
    o.alpha_composite(g)
    return o


def drill(k, cols=('#f3f8fc', '#b9c5d2', '#74829a', '#3b4256')):
    o = Image.new('RGBA', (34, 30))
    d = ImageDraw.Draw(o)
    d.rectangle((0, 7, 3, 22), fill=rgba('#2b1a22'))
    d.rectangle((1, 8, 2, 21), fill=rgba('#b98a4a'))
    for i in range(30):
        hh = int(13.5 * (1 - i / 30) + .6)
        for j in range(-hh, hh + 1):
            s = 1 if j < -hh * .3 else 2 if j < hh * .45 else 3
            if (i + j // 2 + k * 2) % 5 == 0:
                s = min(3, s + 1)
            if j == -hh and i % 5:
                s = 0
            o.putpixel((4 + i, 15 + j), rgba(cols[s]))
    return o


def machines():
    kinds = {'digger': body, 'spider': spider_body, 'cap': cap_body, 'bee': bee_body, 'hat': cart_body, 'crystal': geode_body, 'island': island_body, 'star': star_body}
    sheet = Image.new('RGBA', (CW * 4, CH * 3 * len(kinds)))
    for j, (k, fn) in enumerate(kinds.items()):
        for v in range(3):
            for i in range(4):
                sheet.alpha_composite(fn(i, PAINT[k][v]), (i * CW, (j * 3 + v) * CH))
    save(sheet, 'machines')
    dr = Image.new('RGBA', (34 * 4, 30))
    for i in range(4):
        dr.alpha_composite(drill(i), (i * 34, 0))
    save(dr, 'drill')
    meta['machine'] = {'w': CW, 'h': CH, 'window': [WX, WY, WW, WH], 'order': list(kinds)}


# ---- drivers and people
def helmet(fs):
    h = tight(load('minery-icons/Mineria.png').crop((0, 0, 32, 32)))
    h = h.resize((int(h.width * .62), int(h.height * .62)), Image.LANCZOS)
    h.putalpha(h.getchannel('A').point(lambda v: 255 if v > 120 else 0))
    r = []
    for f in fs:
        g = ramp(f, ['#0f1c34', '#2a4a80', '#5a8ac8', '#b8d8f8'], 1, lambda r, g, b: abs(r - b) < 70 and b > 40 and r < 215)
        b = g.getchannel('A').getbbox()
        top = [x for x in range(g.width) if any(g.getpixel((x, y))[3] for y in range(b[1], b[1] + 5))]
        cx = (min(top) + max(top)) // 2
        o = Image.new('RGBA', (g.width + 12, g.height + 8))
        o.alpha_composite(g, (6, 8))
        o.alpha_composite(h, (6 + cx - h.width // 2 + 1, 8 + b[1] - 6))
        r.append(o)
    return r


def diver():
    r = []
    for f in frames(load('sideview-sci-fi/space-marine-idle.png'), 48):
        q, b = f.load(), f.getchannel('A').getbbox()
        for y in range(48):
            for x in range(48):
                if q[x, y][3]:
                    R, G, B = q[x, y][:3]
                    if (abs(R - G) < 34 and B < R - 18 and y > b[1] + 13) or (x > b[0] + 27 and b[1] + 14 < y < b[1] + 26):
                        q[x, y] = (0, 0, 0, 0)
        r.append(f.crop(b))
    return r


def ambrose():
    r = []
    for f in frames(load('gothicvania-town/oldman-idle.png'), 34):
        g = ramp(f, ['#12240f', '#2f6a2a', '#6aa83a', '#c0dc6a'], 1, lambda r, g, b: r > g * 2.2 and b > 40)
        o = Image.new('RGBA', (46, 60))
        o.alpha_composite(g, (6, 18))
        q = g.load()
        hat = [(x, y) for y in range(22) for x in range(34) if q[x, y][3] and q[x, y][1] > q[x, y][0] and q[x, y][1] > 90]
        y0 = min(p[1] for p in hat)
        tip = [p[0] for p in hat if p[1] <= y0 + 3]
        r.append((o, (6 + sum(tip) // len(tip), 18 + y0 - 2)))
    return r


def stardust():
    r = []
    for i, f in enumerate(frames(load('sideview-sci-fi/detective-walk.png'), 32)):
        g, rnd = ramp(f, ['#0a0e30', '#1c2670', '#3f50b8', '#8fa0f0']), random.Random(5)
        q = g.load()
        for n in range(60):
            x, y = rnd.randrange(g.width), rnd.randrange(g.height)
            if q[x, y][3]:
                q[x, y] = rgba(['#ffffff', '#ffe27a', '#bfe4ff'][(n + i) % 3])
        r.append(g)
    return r


def blanks():
    """The Blanks: teal overalls, and a smooth copper coin for a head."""
    coin = load('rpg-icons/I_BronzeCoin.png').crop((1, 1, 33, 33)).resize((20, 20), Image.LANCZOS)
    coin.putalpha(coin.getchannel('A').point(lambda v: 255 if v > 120 else 0))
    coin, r = ramp(coin, ['#3a1c10', '#8a4a22', '#d08a48', '#ffd9a0']), []
    for f in frames(load('gothicvania-town/bearded-idle.png'), 40)[:4]:
        f = ramp(f, ['#0a1e24', '#12454c', '#2f8088', '#7cc4c0'])
        q = f.load()
        for y in range(18):
            for x in range(40):
                q[x, y] = (0, 0, 0, 0)
        top = [x for x in range(40) if q[x, 19][3]]
        cx = (min(top) + max(top)) // 2 if top else 20
        o = Image.new('RGBA', (44, 54))
        o.alpha_composite(f, (2, 7))
        o.alpha_composite(coin, (cx - 8, 6))
        r.append(o)
    return r


def gif(path):
    im, r = Image.open(PACKS + path), []
    for i in range(im.n_frames):
        im.seek(i)
        r.append(im.convert('RGBA'))
    return r


def witch(name='mio_run'):
    im, r = Image.open(PACKS + f'witch/{name}.gif'), []
    for i in range(im.n_frames):
        im.seek(i)
        f = im.convert('RGBA')
        f = f.resize((int(f.width * .62), int(f.height * .62)), Image.LANCZOS)
        f.putalpha(f.getchannel('A').point(lambda v: 255 if v > 120 else 0))
        r.append(f)
    return r


def tansy():
    """The same witch in blue."""
    return [ramp(f, ['#0c1430', '#23407a', '#4f7ac8', '#a8ccff'], 1, lambda r, g, b: r > g + 12 and b > g + 12) for f in witch('mio_magic')]


def conductor():
    return [ramp(f, ['#0c1024', '#1f2a5c', '#3f56a8', '#8ca8e8'], 1, lambda r, g, b: r > g + 12 and r < 175) for f in frames(load('gothicvania-town/hat-man-idle.png'), 39)]


def people():
    town = 'gothicvania-town/'
    drivers = {
        'miner': helmet(frames(load(town + 'bearded-idle.png'), 40)),
        'explorer': frames(load(town + 'hat-man-idle.png'), 39),
        'weaver': [hue(f, -70, .85, 1.05) for f in frames(load(town + 'woman-idle.png'), 37)],
        'diver': diver(),
        'witch': witch(),
        'mage': [load('mages-rework/mage-light.png').crop((x * 24, 32, x * 24 + 24, 64)) for x in (0, 1, 2, 1)],
        'golem': [load('golems/golem_7.png')] * 2,
        'stardust': stardust(),
    }
    sheet, info = Image.new('RGBA', (64 * 4, 56 * len(drivers))), {}
    for j, (k, fr) in enumerate(drivers.items()):
        fr = same_box(fr)[:4]
        b = fr[0].crop((0, 0, fr[0].width, 12)).getchannel('A').getbbox()
        info[k] = [len(fr), fr[0].width, fr[0].height, (b[0] + b[2]) // 2]
        for i, f in enumerate(fr):
            sheet.alpha_composite(f, (i * 64, j * 56 + 56 - f.height))
    save(sheet, 'drivers')
    meta['drivers'] = info


# ---- creatures and characters
def books():
    """Four colours, open and half closed, so they can flap."""
    b, r = load('rpg-icons/I_Book.png').crop((1, 1, 33, 33)), []
    for pal in (None, ['#2a0c14', '#8a2438', '#e08a98', '#fff0e8'], ['#0c2a1c', '#2a7a4c', '#8ad8a0', '#f0fff0'], ['#241040', '#6a3ab0', '#c0a0f0', '#fff8ff']):
        o = ramp(b, pal) if pal else b
        half = Image.new('RGBA', (32, 32))
        half.alpha_composite(o.resize((32, 20), 0), (0, 4))
        r += [o, half]
    return r


def slimes(k):
    s = load('animated-slime/slime-Sheet.png')
    fr = [double(s.crop((x * 32, 0, x * 32 + 32, 25))) for x in range(4)]
    if k != 1:
        fr = [f.resize((32, 25), 0) for f in fr]
    return [ramp(f, ['#4a0f10', '#b8321a', '#ff8a2a', '#fff0a0']) for f in fr]


def sprites():
    spider = [load(f'gothicvania-swamp/spider{i}.png') for i in (1, 2, 3, 4)]
    fish = frames(load('underwater-diving/fish-big.png'), 54)
    crab = [ramp(f, ['#0b1530', '#2a5c9c', '#79c3ea', '#e6fbff']) for f in frames(load('warped-caves/crab-walk.png'), 48)]
    gn = load('gnomes/gnome-red_hat.png')
    amb = ambrose()
    mage = load('mages-rework/mage-light.png')
    S = {
        'crab': same_box(crab), 'spider': same_box(spider), 'fish': same_box(fish),
        'bertha': [f.resize((f.width * 3, f.height * 3), 0) for f in same_box([hue(f, -60, 1.1, 1.1) for f in spider])],
        'ambrose': [a for a, _ in amb],
        'oldfish': [double(f) for f in same_box(fish)],
        'mage': same_box([mage.crop((x * 24, 32, x * 24 + 24, 64)) for x in (0, 1, 2, 1)]),
        'truffle': [shroom(0, 0, 162, 98, 96, 95)],
        'murmur': [shroom(2, 0, 97, 98, 64, 95)],
        'capling': [double(shroom(c, r, 48, 110, 16, 18)) for c, r in ((0, 0), (0, 1), (0, 2))],
        'sorcerer': same_box([flip(hue(f, 0, 1, 1.25)) for f in frames(load('gothicvania-church/wizard.png'), 81)[4:13]]),
        'bee': same_box(gif('wasp/waspy_boi_2.gif')[:2]),
        'tansy': same_box(tansy()),
        'kest': same_box([hue(f, 90, .8, 1) for f in diver()]),
        'conductor': same_box(conductor()),
        'fire': frames(load('gothicvania-church/fireball.png'), 26),
        'golem': same_box([flip(f) for f in frames(load('walking-ice-golem/walking-ice-golem-48px.png'), 48)]),
        'librarian': [double(f) for f in same_box([flip(f) for f in frames(load('walking-ice-golem/walking-ice-golem-48px.png'), 48)])],
        'blank': same_box(blanks()), 'cook': same_box([ramp(f, ['#1c100c', '#6a3a1c', '#d8a45a', '#fff0d0'], 1, lambda r, g, b: abs(r - b) < 70 and b > 40 and r < 215) for f in helmet(frames(load('gothicvania-town/bearded-idle.png'), 40))]),
        'book': books(), 'slime': same_box(slimes(1)), 'slimelet': same_box(slimes(.6)),
        'arch': [double(f) for f in same_box([flip(hue(f, -50, 1.1, 1.45)) for f in frames(load('gothicvania-church/wizard.png'), 81)[4:13]])],
        'copy': same_box([hue(f, 0, .25, .8) for f in helmet(frames(load('gothicvania-town/bearded-idle.png'), 40))]),
        'aster': same_box(diver()),
        'gnome': same_box([gn.crop((c * 48, 64, c * 48 + 48, 128)) for c in range(3)]),
    }
    y, info = 0, {}
    for k, v in S.items():
        if k == 'capling':
            v[:] = [pad(f, 32, 32) for f in v]
        info[k] = [y, v[0].width, v[0].height, len(v)]
        y += v[0].height + 1
    at = Image.new('RGBA', (max(v[0].width * len(v) for v in S.values()), y))
    for k, v in S.items():
        for i, f in enumerate(v):
            at.alpha_composite(f, (i * f.width, info[k][0]))
    save(at, 'sprites')
    meta['sprites'], meta['hat'] = info, [h for _, h in amb]


def pad(f, w, h):
    o = Image.new('RGBA', (w, h))
    f = f.crop((0, 0, min(w, f.width), min(h, f.height)))
    o.alpha_composite(f, ((w - f.width) // 2, h - f.height))
    return o


def iris():
    o = Image.new('RGBA', (96, 96), rgba('#0b1420'))
    b = load('sideview-sci-fi/big-computer.png').crop((26, 50, 82, 106)).resize((112, 112), 0)
    o.alpha_composite(b.crop((8, 8, 104, 104)))
    d = ImageDraw.Draw(o)
    d.rectangle((16, 18, 79, 63), fill=rgba('#0a2a36'), outline=rgba('#5fe3ff'))
    d.rectangle((18, 20, 77, 61), outline=rgba('#17607a'))
    for x in (32, 56):
        d.rectangle((x, 32, x + 7, 41), fill=rgba('#8ff4ff'))
    d.rectangle((38, 50, 57, 52), fill=rgba('#8ff4ff'))
    return o


def portraits():
    def pic(f, bg, k, top):
        o, f = Image.new('RGBA', (96, 96), rgba(bg)), tight(f)
        f = f.resize((int(f.width * k), int(f.height * k)), 0)
        x = (96 - f.width) // 2
        o.alpha_composite(f.crop((max(0, -x), 0, max(0, -x) + min(96, f.width), min(f.height, 96 - top))), (max(0, x), top))
        return o
    face = load('cyberpunk-portraits/Cyber_Faces_001.png').crop((0, 96, 96, 192))
    spider = hue(load('gothicvania-swamp/spider1.png'), -60, 1.1, 1.1)
    fish = frames(load('underwater-diving/fish-big.png'), 54)[0]
    P = {'iris': iris(), 'okonjo': face, 'ambrose': pic(ambrose()[6][0], '#2f5a4a', 3, 14), 'bertha': pic(spider, '#123a75', 3, 20), 'fish': pic(fish, '#0f3238', 1.7, 18),
         'murmur': pic(shroom(2, 0, 97, 98, 64, 95), '#4a1c66', 1.4, 14), 'truffle': pic(shroom(0, 0, 162, 98, 96, 95), '#3a1430', 1, 16),
         'kest': load('cyberpunk-portraits/Cyber_Faces_002.png').crop((96, 96, 192, 192)), 'tansy': pic(tansy()[0], '#2c3f78', 2, 6),
         'arch': pic(flip(hue(frames(load('gothicvania-church/wizard.png'), 81)[6], -50, 1.1, 1.45)), '#5a1a14', 1.7, 6), 'copy': pic(hue(helmet(frames(load('gothicvania-town/bearded-idle.png'), 40))[0], 0, .25, .8), '#4a2018', 2.6, 8),
         'aster': pic(diver()[0], '#1c2a5c', 2.6, 12), 'blank': pic(blanks()[0], '#123a44', 2.4, 8), 'librarian': pic(flip(frames(load('walking-ice-golem/walking-ice-golem-48px.png'), 48)[0]), '#1c4a68', 1.8, 8), 'first': pic(hue(helmet(frames(load('gothicvania-town/bearded-idle.png'), 40))[0], 0, .05, 1.35), '#2a5a78', 2.6, 8),
         'slime': pic(slimes(1)[0], '#4a1810', 1.4, 40),
         'conductor': pic(conductor()[0], '#4a3a2a', 2.6, 12), 'bee': pic(gif('wasp/waspy_boi_2.gif')[0], '#8a4a10', 2, 26)}
    sheet = Image.new('RGBA', (96 * len(P), 96), rgba('#142131'))
    for i, p in enumerate(P.values()):
        sheet.alpha_composite(p.convert('RGBA'), (i * 96, 0))
    save(sheet, 'portraits')
    meta['portraits'] = list(P)


# ---- scenery
def keyed(im):
    """Platshrooms uses a flat colour as its background."""
    k, q = im.getpixel((0, im.height - 1)), im.load()
    for y in range(im.height):
        for x in range(im.width):
            if k[3] and q[x, y] == k:
                q[x, y] = (0, 0, 0, 0)
    return tight(im)


def shroom(c, r, x, y, w, h):
    return keyed(load('platshrooms/platshrooms.png').crop((x + 256 * c, y + 192 * r, x + w + 256 * c, y + h + 192 * r)))


def flower_heads():
    """Seven flowers for the hat, 13x13 each."""
    o = Image.new('RGBA', (13 * 7, 13))
    d = ImageDraw.Draw(o)
    for i, (a, b) in enumerate((('#ff8ab8', '#ffb0d0'), ('#6ab8ff', '#a8dcff'), ('#ffd23f', '#ffe98a'), ('#ffffff', '#d8ecff'), ('#ff8a4a', '#ffb884'), ('#c890ff', '#e4c4ff'), ('#8ae07a', '#c4f4b4'))):
        for dx, dy in ((-3, 0), (3, 0), (0, -3), (0, 3), (-2, -2), (2, -2), (-2, 2), (2, 2)):
            x, y = i * 13 + 6 + dx, 6 + dy
            d.rectangle((x - 1, y - 1, x + 1, y + 1), fill=rgba(a if (dx + dy) % 2 else b))
        d.rectangle((i * 13 + 5, 5, i * 13 + 7, 7), fill=rgba('#ffe27a' if i != 2 else '#c87a1a'))
    return o


def web(r):
    o = Image.new('RGBA', (r, r))
    d = ImageDraw.Draw(o)
    A = [math.pi / 2 * k / 5 for k in range(6)]
    for a in A:
        d.line((0, 0, math.cos(a) * r, math.sin(a) * r), fill=(226, 240, 255, 190))
    for q in range(1, 6):
        p = [(math.cos(a) * r * q / 5.5, math.sin(a) * r * q / 5.5) for a in A]
        for u, v in zip(p, p[1:]):
            m = ((u[0] + v[0]) / 2 * .94, (u[1] + v[1]) / 2 * .94)
            d.line((u, m, v), fill=(214, 232, 250, 150))
    return o


def garden_back():
    W, H = 384, 160
    b = Image.new('RGBA', (W, H))
    back, mid = load('warped-caves/background.png'), load('warped-caves/middleground.png')
    for im in (back, mid):
        for x in range(0, W, im.width):
            b.alpha_composite(im.crop((0, 8, min(im.width, W - x), 8 + H)), (x, 0))
    return ramp(b, ['#1c3a44', '#3a7a78', '#8cc49a', '#f0ecb0'], .9)


def scenery():
    ml = 'mountain-at-dusk/parallax-mountain-'
    save(ramp(load(ml + 'bg.png'), ['#070c1c', '#13284a', '#2f5a86']).resize((544, 320), 0), 'sky')
    save(ramp(load(ml + 'montain-far.png'), ['#122544', '#234468', '#4a7a9c']), 'far')
    save(ramp(load(ml + 'mountains.png'), ['#0f1f38', '#20405f', '#3f7090', '#a8d4e8']), 'near')
    save(dim(load('cave-tileset/cave_assets_1.png').crop((576, 240, 864, 448)), 1.7), 'back0')
    sea = load('underwater-diving/background.png')
    save(sea, 'back1')
    save(dim(ramp(sea, ['#0a2430', '#124a55', '#2f8a86']), .75), 'back2')
    save(garden_back(), 'garden')
    glow, wood = load('warped-caves/background.png').resize((272, 176), 0), load('warped-caves/middleground.png')
    glow.alpha_composite(wood)
    bloom = Image.new('RGBA', (272, 352))
    bloom.alpha_composite(glow, (0, 0))
    bloom.alpha_composite(glow.transpose(Image.FLIP_TOP_BOTTOM), (0, 176))
    save(dim(bloom, .62), 'back3')
    # castle windows and torches on the walls of the ark
    wall = load('gothicvania-church/backgrounds.png')
    arch = Image.new('RGBA', (224, 192), wall.getpixel((4, 4)))
    arch.alpha_composite(wall.crop((0, 0, 160, 192)), (0, 0))
    arch.alpha_composite(wall.crop((560, 0, 624, 192)), (160, 0))
    save(ramp(arch, ['#141c3c', '#2c3f78', '#5a78b8', '#f0c878', '#fff4c8']), 'back4')
    save(ramp(arch, ['#2a0c10', '#6e2016', '#c8501c', '#ffb03a', '#fff0a0']), 'back5')
    # endless bookshelves for the Memory Stacks
    shelf, rnd = Image.new('RGBA', (288, 192), rgba('#0b2a3a')), random.Random(8)
    d = ImageDraw.Draw(shelf)
    for row in range(4):
        y = row * 48
        x = 6
        while x < 282:
            if rnd.random() < .12:
                x += rnd.randrange(6, 16)
                continue
            w, h, c = rnd.randrange(4, 9), rnd.randrange(22, 36), rnd.choice(['#164a5c', '#1c5a68', '#2a4a70', '#3a3a6a', '#1f6a6a', '#4a3a58', '#255a80'])
            d.rectangle((x, y + 40 - h, x + w - 1, y + 39), fill=rgba(c))
            d.line((x, y + 40 - h, x, y + 39), fill=tuple(min(255, v + 26) for v in rgb(c)) + (255,))
            if rnd.random() < .4:
                d.rectangle((x + 1, y + 44 - h, x + w - 2, y + 45 - h), fill=rgba('#6aa0a0'))
            x += w + (1 if rnd.random() < .3 else 0)
        d.rectangle((0, y + 40, 287, y + 43), fill=rgba('#2f7a86'))
        d.rectangle((0, y + 44, 287, y + 46), fill=rgba('#061c28'))
    for x in (0, 144):
        d.rectangle((x, 0, x + 4, 191), fill=rgba('#23606e'))
        d.line((x, 0, x, 191), fill=rgba('#3f98a0'))
    save(dim(shelf, .8), 'back6')
    # the sky at the bottom of the world
    clouds = load('magic-cliffs/clouds.png')
    tones = {(237, 246, 215): '#ffffff', (200, 231, 200): '#dceeff', (167, 228, 197): '#b0d6fa', (157, 229, 189): '#98c8f4'}
    bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
    q = clouds.load()
    for y in range(clouds.height):  # white tops, and undersides that thin out into the blue
        for x in range(clouds.width):
            p = q[x, y]
            q[x, y] = rgba(tones[p[:3]]) if p[3] and p[:3] in tones and (y - 84) / 110 < (bayer[y % 4 * 4 + x % 4] + .5) / 16 else (0, 0, 0, 0)
    blue = Image.new('RGBA', (544, 640), rgba('#5fa6ea'))
    blue.alpha_composite(clouds, (0, 50))
    blue.alpha_composite(ImageChops.offset(flip(clouds), 210, 0), (0, 370))
    save(blue, 'back7')
    train = load('pixel-train/z_0.png').crop((131, 0, 580, 97))
    q = train.load()
    for y in range(train.height):
        for x in range(train.width):
            r, g, b, a = q[x, y]
            if b > 180 and r < 120:
                q[x, y] = (255, 214, 120, 255)
            elif y > 84 or (r > 200 and g > 90 and b < 60 and x < 4):
                q[x, y] = (r, g, b, a) if y < 95 else (0, 0, 0, 0)
    save(train, 'train')
    comb = Image.new('RGBA', (108, 90))
    d, rnd = ImageDraw.Draw(comb), random.Random(4)
    shade = [('#3a1a06', '#5a2a0a', '#260f03'), ('#5a2e08', '#7a420c', '#3a1a04'), ('#7a460c', '#9a5e14', '#4a2606')]
    for j in range(7):
        for i in range(-1, 7):
            c = shade[[0, 0, 1, 1, 2][int(random.Random((i % 6) * 7 + (j % 6) * 31).random() * 5)]]
            x, y = i * 18 + (9 if j % 2 else 0), j * 15
            for k in range(16):
                w = 8 if 4 <= k <= 11 else 8 - 2 * (4 - k if k < 4 else k - 11)
                d.line((x + 8 - w, y + k, x + 7 + w, y + k), fill=rgba(c[1] if k < 5 else c[0] if k < 12 else c[2]))
    save(comb, 'hive')
    cliffs = load('magic-cliffs/tileset.png')
    town = 'gothicvania-town/'
    ship = double(tight(load('sideview-sci-fi/spaceship-unit.png').crop((0, 0, 106, 77))))
    ship = ramp(ship, ['#1a2230', '#4a5c70', '#94a8bc', '#e4eef6'], 1, lambda r, g, b: r > g and r > b).rotate(-5, resample=0, expand=True)
    plate = load('sideview-sci-fi/another-world-tileset.png')
    panel = Image.new('RGBA', (32, 32))
    panel.alpha_composite(plate.crop((112, 32, 144, 64)))
    pan = panel.copy()
    pan.alpha_composite(plate.crop((384, 32, 400, 37)), (0, 0))
    pan.alpha_composite(plate.crop((384, 32, 400, 37)), (16, 0))
    steel = ['#141830', '#333f74', '#6474b0', '#a8b8e8', '#f4ecc8']
    ic = lambda box, th: ramp(tight(ROCK.crop(box)), THEMES[th])
    P = {
        'ship': tight(ship), 'crates': load(town + 'crate-stack.png'), 'lamp': load(town + 'street-lamp.png'), 'barrel': load(town + 'barrel.png'), 'house': load(town + 'house-a.png'), 'well': load(town + 'well.png'),
        'tree': tight(cliffs.crop((194, 44, 318, 162))), 'shroom': shroom(0, 2, 37, 146, 30, 47), 'shroom2': shroom(2, 0, 37, 146, 30, 47),
        'plate': ramp(panel, steel), 'platetop': ramp(pan, steel), 'icicle': ic((160, 48, 176, 72), 'ice'),
        'web': web(64), 'flowers': flower_heads(), 'water': ramp(ROCK.crop((352, 48, 368, 80)), ['#0d3a44', '#1a6a70', '#4fb0a8', '#c8fff0']),
    }
    cells = Image.new('RGBA', (96, 64))
    for sx, sy, dx, dy in ((320, 32, 0, 0), (416, 32, 48, 0), (320, 80, 0, 32), (416, 80, 48, 32)):
        cells.alpha_composite(plate.crop((sx, sy, sx + 48, sy + 32)), (dx, dy))
    P['panel'] = ramp(cells, steel)
    P['redpanel'] = cells
    P['redplate'] = panel
    P['pod'] = load('sideview-sci-fi/cryo-pod.png')
    P['server'] = load('sideview-sci-fi/server-gabinetes.png')
    P['elevator'] = load('sideview-sci-fi/elevator.png')
    P['rail'] = tight(load('gothicvania-church/tileset.png').crop((190, 90, 274, 146)))
    for i, (c, r) in enumerate(((0, 1), (0, 2), (1, 0), (1, 1))):
        P[f'big{i}'] = shroom(c, r, 162, 98, 96, 95)
        P[f'mid{i}'] = shroom(c, r, 97, 98, 64, 95)
    P['pad'] = shroom(0, 0, 37, 146, 30, 47)
    for th, i in (('snow', 0), ('ice', 1), ('salt', 2), ('bloom', 3)):
        for n, f in (('bush', 'plant-small'), ('plant', 'plant-big')):
            a = tight(load(f'warped-caves/{f}.png'))
            P[f'{n}{i}'] = ramp(a, THEMES[th][1:]) if THEMES[th] else a
    x, y, row, info, W = 0, 0, 0, {}, 512
    for k, v in sorted(P.items(), key=lambda t: -t[1].height):
        if x + v.width > W:
            x, y, row = 0, y + row + 1, 0
        info[k] = [x, y, v.width, v.height]
        x, row = x + v.width + 1, max(row, v.height)
    at = Image.new('RGBA', (W, y + row))
    for k, v in P.items():
        at.alpha_composite(v, tuple(info[k][:2]))
    save(at, 'props')
    meta['props'] = info


def app_icons():
    """The picture on a phone's home screen."""
    o = Image.new('RGBA', (128, 128), rgba('#13284a'))
    d = ImageDraw.Draw(o)
    d.rectangle((0, 92, 128, 128), fill=rgba('#141c2c'))
    d.ellipse((74, 14, 106, 46), fill=rgba('#2f5a86'))
    for x in range(0, 128, 16):
        o.alpha_composite(ramp(ROCK, THEMES['snow']).crop((224, 106, 240, 122)), (x, 86))
    m = Image.new('RGBA', (124, CH))
    m.alpha_composite(drill(1), (88, CH - 42))
    ImageDraw.Draw(m).rectangle((WX, WY, WX + WW - 1, WY + WH - 1), fill=rgba('#9fd8f0'))
    face = helmet(frames(load('gothicvania-town/bearded-idle.png'), 40))[0]
    face = tight(face)
    m.alpha_composite(face.crop((max(0, face.width // 2 - 9), 2, face.width // 2 + 10, 17)), (WX, WY + 1))
    m.alpha_composite(body(0, PAINT['digger'][0]), (0, 0))
    o.alpha_composite(m, (4, 1))
    os.makedirs(ROOT + '/public', exist_ok=True)
    for size in (180, 192, 512):
        o.convert('RGB').resize((size, size), 0 if size == 512 else Image.LANCZOS).save(ROOT + f'/public/icon-{size}.png', optimize=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    random.seed(1)
    for step in (tiles, items, gear, machines, people, sprites, portraits, scenery):
        step()
    app_icons()
    json.dump(meta, open(OUT + 'meta.json', 'w'), indent=1)
    print('built', len(os.listdir(OUT)), 'files,', sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) // 1024, 'KB')
