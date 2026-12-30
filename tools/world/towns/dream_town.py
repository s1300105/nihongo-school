"""Dream Pass, looking down from the summer road toward the old capital."""

M.update(
    {
        "bronze": lambda: mat("bronze", "#426863"),
        "dusk": lambda: mat("dusk", "#3d4f86"),
        "page": lambda: mat("page", "#fff2ca"),
        "amber": lambda: mat("amber", "#ffcb73", 0.54, emit="#ffb653"),
    }
)
lowland = base_height


def base_height(x, z):
    # Two gentle climbs, with flat landings at the diary and bell.
    ridge = 1.95 * smoothstep(-31, -14, x) + 3.52 * smoothstep(12, 26, x)
    return lowland(x, z) + ridge * (
        0.52 * smoothstep(-20, -16, z) + 0.48 * smoothstep(-8, -4, z)
    )


def milestone(x, z, s=1):
    y = height(x, z)
    box(
        "base",
        "stone_dark",
        (1.22 * s, 0.93 * s, 0.38 * s),
        (x, z, y + 0.125 * s),
        bevel=0.07,
    )
    box(
        "stone",
        "step_stone",
        (0.78 * s, 0.64 * s, 1.86 * s),
        (x, z, y + 1.16 * s),
        bevel=0.092,
    )
    for i in (-1, 1):
        box(
            "arrow",
            "dusk",
            (0.31 * s, 0.045 * s, 0.086 * s),
            (x + 0.07 * s, z + 0.324 * s, y + (1.53 + 0.084 * i) * s),
            tilt=0,
        )
        for j in range(3):
            box(
                "point",
                "dusk",
                (0.086 * s, 0.04 * s, 0.09 * s),
                (
                    x + (0.19 - 0.083 * j) * s,
                    z + 0.33 * s,
                    y + (1.53 + 0.087 * j * i) * s,
                ),
            )
    for i in range(3):
        blob(
            "mark",
            "dusk",
            0.069 * s,
            (x, z + 0.326 * s, y + (0.67 + 0.21 * i) * s),
            scale=(1, 0.29, 1),
        )


def belfry(x, z):
    y = height(x, z)
    box("foundation", "stone", (4.93, 3.56, 0.39), (x, z, y + 0.12))
    for s in (-1, 1):
        for t in (-1, 1):
            cylinder(
                "post",
                "torii",
                0.18,
                3.32,
                (x + s * 1.84, z + t * 1.22, y + 0.28),
                segs=8,
            )
        box("beam", "timber", (4.62, 0.29, 0.34), (x, z + s * 1.22, y + 3.24))
        box("side", "timber", (0.29, 3.24, 0.34), (x + s * 1.84, z, y + 3.24))
        cylinder(
            "rope", "straw", 0.035, 1.84, (x + 0.97 * s, z + 1.07, y + 1.51), segs=6
        )
    hip_roof("roof", "tile", 4.51, 3.2, 1.51, (x, z, y + 3.47), 0, overhang=0.67)
    cylinder("hook", "bronze", 0.13, 0.75, (x, z, y + 2.78))
    cylinder("bell", "bronze", 0.86, 1.51, (x, z, y + 1.27), r2=0.69, segs=20)
    blob("crown", "bronze", 0.69, (x, z, y + 2.78), scale=(1, 1, 0.58), sub=2)
    for h, r in [(1.23, 0.95), (1.56, 0.87), (2.41, 0.76)]:
        cylinder("band", "timber", r, 0.081, (x, z, y + h), segs=20)
    box("striker", "wood", (2.82, 0.25, 0.24), (x, z + 1.07, y + 1.54), bevel=0.08)


def diary(x, z):
    y = height(x, z)
    for side in [-1, 1]:
        box("leg", "timber", (0.21, 0.94, 1.06), (x + side * 1.23, z, y + 0.47))
    box("desk", "wood", (3.53, 1.83, 0.17), (x, z, y + 1.02))
    for side in [-1, 1]:
        box("cover", "dusk", (1.33, 1.58, 0.12), (x + 0.639 * side, z, y + 1.17))
        box("leaf", "page", (1.22, 1.46, 0.13), (x + 0.632 * side, z, y + 1.29))
        for j in range(4):
            box(
                "ink",
                "dusk",
                (0.055, 0.84 - 0.098 * (j % 2), 0.023),
                (x + side * (0.28 + j * 0.219), z, y + 1.37),
            )
    cylinder("inkpot", "black", 0.14, 0.29, (x + 1.53, z - 0.41, y + 1.09))


def capital(x, z):
    y = height(x, z)
    for j in range(4):
        w = 3.13 - 0.42 * j
        box("tower", "torii", (w, w, 1.22), (x, z, y + 0.57 + 1.17 * j))
        box(
            "window", "amber", (w * 0.8, 0.06, 0.39), (x, z + w / 2, y + 0.5 + 1.17 * j)
        )
        hip_roof(
            "roof", "tile", w, w, 0.96, (x, z, y + 0.84 + 1.17 * j), 0, overhang=0.65
        )
    cylinder("spire", "timber", 0.08, 1.21, (x, z, y + 5.2))
    for j in range(5):
        cylinder("ring", "straw", 0.28 - 0.035 * j, 0.095, (x, z, y + 5.49 + 0.177 * j))


def dress_dream_town():
    chaya(-44, -5.85, 0)
    milestone(-33, -2.16, 1.31)
    for x in (-35, -31):
        mossy_rock(x, -2.93, 1.26)
    # A covered rest area with parcels and a cart recalls the port.
    house(-13, -2.52, 0, w=4.35, d=2.85, thatched=True)
    cart(-11.4, 0.04, 0.19)
    for j in range(3):
        box(
            "parcel",
            "wood",
            (0.73, 0.76, 0.63),
            (-15 + j * 0.81, 0.12, height(-15 + j * 0.81, 0.12) + 0.29),
        )
    diary(-3, 1.38)
    nodate(0.31, 0.91, 0)
    belfry(8.52, -3.06)
    milestone(15, -3, 0.88)
    # Staggered rows on the lower terrace keep both roof lines visible.
    for ix in range(5):
        for iz in range(2):
            x = 22.6 + 4.52 * ix + iz * 1.76
            if not iz and ix == 2:
                continue
            z = -9.7 - 4.55 * iz
            house(
                x,
                z,
                0,
                w=3.46,
                d=2.56,
                h=1.62 + iz * 0.81 + 0.26 * (ix % 2),
                roof="tile" if (ix + iz) % 2 else "roof_slate",
            )
            for u in [-1, 1]:
                box(
                    "glow",
                    "amber",
                    (0.6, 0.05, 0.53),
                    (x + u, z + 1.29, height(x, z) + 0.88),
                )
    capital(31.4, -9.52)
    capital(46.4, -12.52)
    # The arch is beyond the final camera target. Slabs lead through it.
    torii(57.1, 0.8, 1.02, 1.68)
    for i in range(7):
        px = 54.4 + i * 0.63
        box(
            "step",
            "step_stone",
            (0.59, 1.78, 0.085),
            (px, 0.84, height(px, 0.84) + 0.012),
        )
    for side in (-1, 1):
        for px in (55.32, 58.86):
            pz = 0.84 + side * 1.83
            y = height(px, pz)
            box("post", "stone", (0.42, 0.42, 0.94), (px, pz, y + 0.42))
            box("light", "amber", (0.4, 0.4, 0.51), (px, pz, y + 1.1))
            hip_roof(
                "cap", "tile", 0.49, 0.49, 0.29, (px, pz, y + 1.37), 0, overhang=0.13
            )
    for px in range(52, 70, 3):
        pine(px, -10.3, 1.53)
        pine(px, 8.16, 1.12)
    for x in (-55, -49, -39, -36, -17, -8, 3, 12, 19, 23, 45, 50, 59):
        pine(x, -6.37 if x not in (3, 12) else -7.46, 1.31)
        bush(x + 1, -5.63, 1.4)
    rng = random.Random(81)
    for x in range(-63, 65, 3):
        pine(x, -25, 1.3)
        pine(x, 13 + rng.uniform(-1, 2), 1.36)
    for px in range(-59, 52, 4):
        pz = 8.87 + math.sin(px * 0.2)
        pine(px, pz, 1.04)
        bush(px + 0.91, pz - 0.64, 1.48)
        if px % 3 == 0:
            mossy_rock(px - 1.25, pz - 1.17, 1.11)
    for i in range(3, len(road) - 4, 6):
        x, z = road[i]
        for s in [-1, 1]:
            if s < 0 and any(
                abs(x - k) < r
                for k, r in [
                    (-44, 3.1),
                    (-33, 1.6),
                    (-12, 3.73),
                    (-2, 4.25),
                    (8.52, 3.41),
                    (15, 1.4),
                ]
            ):
                continue
            if abs(x - 53) < 2:
                continue
            for j in range(4 if -30 < x < -17 or 35 < x < 49 else 1):
                px = x + rng.uniform(-0.59, 0.59)
                pz = z + s * (2.42 + j * 0.91 + rng.uniform(-0.26, 0.26))
                susuki(
                    px,
                    pz,
                    rng.uniform(0.64, 1.22) if s < 0 else rng.uniform(0.53, 0.84),
                )
            if i % 18 == 3:
                rock(x + 0.65, z + 3.52 * s, 1.24)
                bush(x - 0.52, z + 3.47 * s, 1.12)
    for i in range(0, len(road) - 1, 3):
        x, z = road[i]
        if not 13 < x < 25:
            continue
        for s in (-1, 1):
            px, pz = x, z + s * 1.46
            box(
                "edge",
                "stone",
                (0.71, 0.33, 0.18),
                (px, pz, height(px, pz) + 0.045),
                -heading(road, i),
            )

    # Keep distant foliage and kit variants unchanged.
    state = random.getstate()
    # The low saddle opens onto the road. Leave the centre clear for the walker.
    milestone(-47.31, -1.97, 1.14)
    for side in (-1, 1):
        for row, count in enumerate((3, 5, 6)):
            for j in range(count):
                x = -44 + side * (2.08 + j * 0.71 - row * 0.65)
                z = 3.36 + row * 0.89 + 0.24 * math.cos(j + side)
                susuki(x, z, 1.04 + 0.27 * math.sin(j * 2 + row + side))
    for j in range(6):
        susuki(-41.48 + j * 0.43, -2.56 - j * 0.29, 1.07 + 0.19 * math.cos(j))
    random.setstate(state)

    # Repeat the stone arrow and pale plumes between the rest stops.
    state = random.getstate()
    milestone(-9.64, 0.1, 0.93)
    for x, z in [(-5.28, 1.9), (-4.8, 2.28), (5.91, -0.45), (6.52, -0.27), (6.1, 0.36)]:
        susuki(x, z, 1.12)
    random.setstate(state)
