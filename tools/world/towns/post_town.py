"""Post Town, a late summer evening on the highway."""

# The timber inns and their lit screens use the same joinery as Hot Spring Town.
inn_lib = os.path.join(os.path.dirname(_TOWN_FILE), "onsen_town.py")
with open(inn_lib, encoding="utf-8") as source:
    exec(compile(source.read(), inn_lib, "exec"), globals())

M.update(
    {
        "paper": lambda: mat("paper", "#ffdb88", 0.6, emit="#ffb142"),
        "plum": lambda: mat("plum", "#a13f56"),
        "starlight": lambda: mat("starlight", "#cee7ff", 0.45, emit="#a5cbff"),
    }
)


@kit("road_light", 1)
def road_light(x, z, s=1):
    y = height(x, z)
    box("foot", "stone_dark", (0.54, 0.54, 0.17), (x, z, y + 0.08))
    box("frame", "timber", (0.43, 0.43, 0.79), (x, z, y + 0.55))
    for a in (0, math.pi / 2):
        box("light", "paper", (0.35, 0.45, 0.55), (x, z, y + 0.57), a)
    hip_roof("cap", "tile", 0.46, 0.46, 0.21, (x, z, y + 0.93), 0, overhang=0.08)


def curtain(x, z, w=2.5, color="plum"):
    y = height(x, z)
    for s in (-1, 1):
        cylinder("post", "timber", 0.072, 2.04, (x + s * w * 0.54, z, y), segs=8)
    box("rod", "wood", (w + 0.53, 0.11, 0.11), (x, z, y + 1.99))
    for i in range(-2, 3):
        px = x + i * w / 5
        box("cloth", color, (w / 5 - 0.026, 0.04, 0.84), (px, z, y + 1.53))
        if i % 2 == 0:
            blob(
                "paw",
                "noren_white",
                0.1,
                (px, z + 0.034, y + 1.47),
                scale=(1, 0.19, 0.8),
                sub=2,
            )
            for j in (-1, 0, 1):
                blob(
                    "toe",
                    "noren_white",
                    0.038,
                    (px + j * 0.084, z + 0.034, y + 1.61 - 0.04 * abs(j)),
                    scale=(1, 0.25, 1),
                )


def waystation(x, z):
    kura(x - 2.6, z, 0)
    kura(x + 2.6, z, 0)
    hip_roof("shelter", "tile", 3, 1.7, 0.7, (x, z, 2.51 + height(x, z)), 0)
    for i in (-1, 1):
        cylinder("strut", "timber", 0.09, 2.57, (x + i * 1.26, z + 0.66, height(x, z)))
    for j in range(5):
        px = x + 0.79 * (j % 3) - 0.8
        box(
            "parcel",
            "wood",
            (0.72, 0.67, 0.59),
            (px, z, height(x, z) + 0.3 + 0.6 * (j // 3)),
        )
        box(
            "rope",
            "straw",
            (0.09, 0.7, 0.62),
            (px, z, height(x, z) + 0.3 + 0.6 * (j // 3)),
        )
    cart(x + 1.56, z + 2.42, 0.13)
    cart(x - 2.34, z + 2.49, -0.18)


def kitchen(x, z):
    y = height(x, z)
    for s in [-1, 1]:
        cylinder("post", "wood", 0.09, 2.22, (x + 2 * s, z, y))
        box("stove", "stone_dark", (1.47, 1.02, 0.76), (x + 1.02 * s, z, y + 0.38))
        box(
            "embers",
            "glass_red",
            (0.64, 0.05, 0.27),
            (x + 1.02 * s, z + 0.52, y + 0.33),
        )
        cylinder("pot", "black", 0.53, 0.44, (x + 1.02 * s, z, y + 0.76), r2=0.61)
        cylinder("lid", "wood", 0.65, 0.09, (x + 1.02 * s, z, y + 1.2))
        box("handle", "timber", (0.43, 0.09, 0.14), (x + 1.02 * s, z, y + 1.32))
    hip_roof("eaves", "tile", 4.15, 1.74, 0.75, (x, z, y + 2.18), 0)
    well(x + 3.48, z)


def stars():
    # Show the Milky Way in the river, visible from the overhead camera.
    rng = random.Random(707)
    for j in range(208):
        x = rng.uniform(37.4, 57.5)
        z = -5.53 + 1.55 * math.sin((x - 39) * 0.35) + rng.gauss(0, 0.53)
        if water_dist(x, z) > RIVER_W - 0.6:
            continue
        r = rng.uniform(0.022, 0.069)
        blob(
            "glint",
            "starlight" if j % 5 else "paper",
            r,
            (x, z, WATER_LEVEL + 0.063),
            scale=(1.32, 0.79, 0.48),
            sub=1,
        )
        if j % 13 == 0:
            for a in [0, math.pi / 2]:
                box(
                    "ray",
                    "starlight",
                    (0.34, 0.044, 0.027),
                    (x, z, WATER_LEVEL + 0.078),
                    a,
                )


def dress_post_town():
    for x in range(-63, -36, 3):
        pine(x, -3.17, 1.31)
        pine(x + 1.3, 5.84, 0.86)
        bush(x + 1, -3.1, 1.31)
    # Thin only the rear row without reshuffling the rest of the avenue.
    PLACED[:] = [prop for prop in PLACED if not (
        abs(prop[2] + 44) <= 4 and prop[4] in (-3.17, -3.1)
    )]
    state = random.getstate()
    # The highway inn faces the traveller through a break in the cedars.
    ryokan(-44, -4.62, 0, w=6.38, d=3.22, floors=2, noren="plum")
    curtain(-44, -2.18, 2.72)
    for side in (-1, 1):
        road_light(-44 + side * 2.36, -1.95, 1.51)
        road_light(-44 + side * 3.54, 2.15, 1.24)
    random.setstate(state)
    ryokan(-33, -4.3, 0, w=6, d=3.31, floors=3, noren="plum")
    curtain(-33, -1.74)
    ryokan(-26.6, -3.94, 0, w=4.76, d=3.1, floors=2, gable=True)
    ryokan(-21.26, -3.63, 0, w=4.48, d=3.1, floors=2)
    for x in (-35.26, -30.74, -24, -18.35):
        road_light(x, -1.33, 1.47)
    waystation(-12, -3)
    kitchen(-2.6, 0.75)
    ryokan(-2, -3.88, 0, w=6.47, d=3.44, floors=2, noren="plum")
    ryokan(8.22, -3.98, 0, w=6.36, d=3.2, floors=2)
    for j in range(6):
        road_light(4.65 + 1.29 * j, -1.16 - 0.19 * j, 1.31)
    ryokan(20, -8.04, 0, w=8.2, d=3.3, floors=3, noren="indigo")
    curtain(20, -5, 3.1, "indigo")
    for s in (-1, 1):
        road_light(20 + s * 2.36, -4.87, 1.52)
        pine(20 + s * 5.19, -6.93, 1.39)
    ryokan(30, -5.41, 0, w=5.4, d=3, floors=2, gable=True)
    for x in (26.76, 33.16, 35.1):
        bush(x, -3.43, 1.34)
        road_light(x, -2.22)
    stars()
    for x in (39, 46, 51, 56):
        road_light(x, 0.02, 1.12)
        bush(x + 0.92, 0.2, 1.42)
    for x in range(-35, 35, 5):
        if x % 3:
            machiya(x, 10 + 0.6 * math.sin(x), math.pi, w=3.58)
        else:
            pine(x, 10, 1.14)
    for x in range(-64, 67, 3):
        pine(x, -23, 1.44)
        if x > 36:
            pine(x, -13.76, 1.2)
            pine(x, 9, 0.99)
    for i in range(7, len(road) - 6, 15):
        x, z = road[i]
        bush(x, z + 2.96, 1.23)
        bush(x + 0.69, z + 3.16, 0.86)
        if i % 2:
            road_light(x - 0.91, z + 2.92, 0.92)
        else:
            rock(x - 1, z + 2.86, 1.1)
    for i in range(1, len(road) - 2, 4):
        x, z = road[i]
        hd = heading(road, i)
        for s in [-1, 1]:
            px, pz = x - s * 1.26 * math.sin(hd), z + s * 1.26 * math.cos(hd)
            box(
                "border",
                "paving",
                (0.94, 0.22, 0.085),
                (px, pz, height(px, pz) + 0.012),
                -hd,
            )

    # Different curtains identify the two neighbouring inns at night.
    state = random.getstate()
    curtain(-26.6, -2.03, 2.18, "indigo")
    curtain(-21.26, -1.71, 2.18, "plum")
    curtain(30, -3.39, 2.35, "indigo")
    random.setstate(state)
