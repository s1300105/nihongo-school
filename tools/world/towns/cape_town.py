"""Lighthouse Cape. A fishing village on the lee side of a rocky headland."""

M.update(
    {
        "chalk": lambda: mat("chalk", "#fff7de"),
        "sea_glass": lambda: mat("sea_glass", "#4fa58a"),
        "slate": lambda: mat("slate", "#25455b"),
        "beacon": lambda: mat("beacon", "#ffe29c", 0.32, emit="#ffba54"),
        "whitecap": lambda: mat("whitecap", "#e3faf4", 0.5),
        "swell": lambda: mat("swell", "#438e9b", 0.42),
    }
)
land_colour = ground_colour


def ground_colour(x, z, h):
    c = land_colour(x, z, h)
    if h < WATER_LEVEL:
        return c.lerp(Vector(hexcol("#388879")[:3]), 0.87)
    return c


def line3(a, b, key="timber", radius=0.025):
    dx, dz, dy = (v - u for u, v in zip(a, b))
    rod(
        "cord",
        key,
        radius,
        math.hypot(dx, dz, dy),
        a,
        math.atan2(dz, dx),
        math.atan2(dy, math.hypot(dx, dz)),
        segs=5,
    )


def lighthouse(x, z):
    y = height(x, z)

    def ring(name, k, r, b, h, top=None):
        cylinder(name, k, r, h, (x, z, y + b), segs=24, r2=top, smooth=False)

    ring("base", "stone_dark", 2, -0.26, 0.62, 1.88)
    ring("tower", "chalk", 1.51, 0.35, 3.21, 1.06)
    ring("belt", "torii", 1.28, 2.08, 0.4, 1.23)
    ring("balcony", "slate", 1.53, 3.52, 0.19)
    ring("drum", "chalk", 0.93, 3.71, 0.34)
    ring("lens", "beacon", 0.83, 4.05, 0.87)
    ring("roof", "slate", 1.13, 4.92, 0.53, 0.17)
    ring("mast", "copper", 0.065, 5.42, 0.46)
    blob("tip", "lantern", 0.12, (x, z, y + 5.9))
    for j in range(16):
        a = j * math.pi / 8

        def radial(b):
            return (x + 1.45 * math.cos(b), z + 1.45 * math.sin(b), y + 4.24)

        line3(radial(a), radial(a + math.pi / 8), "slate", 0.035)
        cylinder("rail", "slate", 0.032, 0.54, (*radial(a)[:2], y + 3.7), segs=6)
        if j % 2 == 0:
            cylinder(
                "mullion",
                "slate",
                0.052,
                0.89,
                (x + 0.84 * math.cos(a), z + 0.84 * math.sin(a), y + 4.04),
                segs=6,
            )
    box("door", "slate", (0.76, 0.23, 1.31), (x, z + 1.41, y + 1.01), bevel=0.07)
    for j in range(3):
        box(
            "step",
            "stone",
            (1.22, 0.35, 0.13 * (3 - j)),
            (x, z + 1.87 + j * 0.32, y + 0.06 * (3 - j)),
        )
    for s in (-1, 1):
        box(
            "port",
            "slate",
            (0.32, 0.25, 0.52),
            (x + s * 0.79, z + 0.78, y + 2.94),
            -s * 0.79,
        )
    OCC.append((x, z, 3))


def drying(x, z):
    y = height(x, z)
    for s in (-1, 1):
        cylinder("spar", "timber", 0.09, 2.54, (x + s * 2, z, y))
    for i in range(12):
        a = x - 2 + i / 3
        h = y + 2.33 - 0.34 * math.sin(i * math.pi / 12)
        b = y + 2.33 - 0.34 * math.sin((i + 1) * math.pi / 12)
        for j in range(7):
            line3((a, z, h - j * 0.245), (a + 1 / 3, z, b - j * 0.245), "slate", 0.017)
        line3((a, z, h), (a, z, h - 1.47), "slate", 0.018)
        blob("cork", "chalk" if i % 2 else "torii", 0.106, (a, z, h), sub=1)
    OCC.append((x, z, 2.1))


def breakers(x, z, s):
    # Slanted rolling crests, with a broken line of foam.
    for j in range(6):
        h = math.sin((j + 0.4) * math.pi / 6) * s
        u = x + j * 0.49
        v = z + 0.095 * j
        blob("swell", "swell", 0.46, (u, v, -0.39), scale=(1.12, 0.74, 1.62 * h))
        blob(
            "spray",
            "whitecap",
            0.19,
            (u, v + 0.08, -0.35 + 0.62 * h),
            scale=(1.78, 1.12, 0.78),
        )
        blob(
            "fleck",
            "whitecap",
            0.09,
            (u + 0.13, v + 0.6, -0.26),
            sub=1,
            scale=(1.62, 0.8, 0.55),
        )


def dress_cape_town():
    lighthouse(-33, -2.7)
    for x, z in [
        (-47, -6),
        (-41, -5.9),
        (-37, -4.5),
        (-28, -3),
        (4, -4),
        (13, -3),
        (36, -6),
        (46, -7),
    ]:
        for _ in range(6):
            rock(
                x + random.uniform(-1.6, 1.6),
                z + random.uniform(-0.8, 0.8),
                random.uniform(0.73, 1.83),
            )
    for x, z in [
        (-49, -10),
        (-42, -13),
        (-35, -9),
        (-27, -9),
        (-17, -12),
        (-8, -14),
        (1, -11),
        (6, -7),
        (12, -11),
        (21, -10),
        (29, -8),
    ]:
        breakers(x, z, random.uniform(0.72, 1.18))
    for x, z in [(-25, -1), (-21, -0.6), (-16, -2.4), (-28, -7), (31, -8)]:
        minka(x, z, random.uniform(-0.18, 0.18))
        OCC.append((x, z, 2.5))
    fish_shed(-20, -5, 0)
    drying(-11, -5.4)
    drying(-6.6, -6.5)
    boatmen_hut(-1, -6.5, 0)
    upturned_boat(2, -5.48, 0.27)
    upturned_boat(-3.8, -6.4, -0.34)
    for x, z in [(-22, -12), (-6, -11), (24, -12), (38, -13), (46, -15)]:
        boat(x, z, random.uniform(-0.4, 0.4))
    x, z = 9, -2
    y = height(x, z)
    for s in [-1, 1]:
        for t in [-1, 1]:
            cylinder("post", "timber", 0.103, 3.95, (x + 1.47 * s, z + t, y - 0.25))
        box(
            "ladder",
            "wood",
            (0.09, 0.08, 2.46),
            (x + s * 0.46, z + 1.48, y + 1.02),
            tilt=-0.3,
        )
    for j in range(6):
        box(
            "rung",
            "wood",
            (0.99, 0.11, 0.09),
            (x, z + 1.75 - 0.09 * j, y + 0.32 * j + 0.3),
        )
    box("deck", "wood", (3.42, 2.46, 0.22), (x, z, y + 1.97))
    hip_roof("watch", "sea_glass", 3.42, 2.46, 1.14, (x, z, y + 3.69), 0)
    shrine_hall(20, -2, 0, 2.8, 2.26)
    torii(20, 1, 0, 0.75)
    for s in [-1, 1]:
        toro(20 + s * 2.42, 0.24, 0.92)
    boatmen_hut(30, -4.2, 0)
    for x, z in [
        (-39, -4.5),
        (-30, -2),
        (-18, 0.04),
        (-14, -3.44),
        (-4, -5.31),
        (5, -2.4),
        (12, -0.81),
        (26, -2.52),
        (33, -4.3),
        (48, -6.4),
    ]:
        nobori(
            x, z, 0.2, random.choice(["nobori_indigo", "nobori_red", "nobori_white"])
        )
    for x, z in [
        (-44, 0.26),
        (-34, 5),
        (-22, 8),
        (-10, 3),
        (0, 3),
        (9, 7),
        (20, 9),
        (32, 4),
        (42, 0.4),
        (49, 2),
    ]:
        fence((x - 3, z), (x + 3, z), 0.69, "timber")
        for j in range(-3, 4):
            bush(x + j, z + 0.44, random.uniform(0.65, 1.11))
    for x in range(-48, 51, 7):
        for z in (12, 21, 30):
            if free(x, z, 3.1):
                minka(x, z, random.uniform(-0.46, 0.46))
                OCC.append((x, z, 3.1))
    rim_woods([pine, cedar], step=4.2)
    for _ in range(360):
        x, z = random.uniform(-53, 53), random.uniform(3, 34)
        if free(x, z, 1.25, 3):
            random.choice([cedar, pine, rock, bush] if z > 12 else [rock, bush])(
                x, z, random.uniform(0.83, 1.38)
            )
            OCC.append((x, z, 1.2))

    # A short harbour light marks the reef below the main lighthouse.
    x, z = -45.72, -7.36
    for key, radius, top, base, h in [
        ("stone_dark", 1.62, 1.25, -1.85, 2.05),
        ("stone", 1.34, 1.34, 0.20, 0.21),
        ("chalk", 0.87, 0.75, 0.41, 1.03),
        ("torii", 0.76, 0.69, 1.44, 0.62),
        ("chalk", 0.69, 0.62, 2.06, 0.63),
        ("slate", 0.91, 0.91, 2.69, 0.16),
        ("beacon", 0.52, 0.52, 2.85, 0.71),
        ("torii", 0.79, 0.14, 3.56, 0.44),
        ("slate", 0.06, 0.06, 4.00, 0.29),
    ]:
        cylinder("pier_light", key, radius, h, (x, z, base), segs=16, r2=top, smooth=False)
    for j in range(8):
        a = math.pi * j / 4
        cylinder("bar", "slate", 0.036, 0.73,
                 (x + 0.53 * math.cos(a), z + 0.53 * math.sin(a), 2.84), segs=6)
    box("hatch", "slate", (0.46, 0.21, 0.79), (x, z + 0.77, 0.81), bevel=0.065)
    for j in range(6):
        box("breakwater", "stone_dark", (0.81, 1.33, 1.84),
            (x - 1.44 - j * 0.78, z - j * 0.16, -0.83), -0.19, bevel=0.075)

    # Indigo and vermilion pennants frame the returning boats.
    nobori(39.15, -6.34, 0.21, "nobori_indigo")
    nobori(39.97, -6.52, 0.21, "nobori_red")
    nobori(6.43, 0.14, 0.16, "nobori_red")
