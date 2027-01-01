"""Island Village, from the morning crossing to the evening quay."""

M.update(
    {
        "citrus": lambda: mat("citrus", "#f0973a"),
        "pith": lambda: mat("pith", "#fff6d7"),
        "sea_blue": lambda: mat("sea_blue", "#339cc4"),
        "leaf_sun": lambda: mat("leaf_sun", "#6cae46"),
        "leaf_shade": lambda: mat("leaf_shade", "#43834f"),
    }
)
island_ground = ground_colour


def ground_colour(x, z, h):
    c = island_ground(x, z, h)
    if h < WATER_LEVEL:
        return c.lerp(Vector(hexcol("#33b5df")[:3]), 0.91)
    if abs(x + 2) < 0.86 and -4 < z < 9:
        return c.lerp(Vector(hexcol("#dbad76")[:3]), 0.87)
    return c


@kit("mandarin", 3)
def mandarin(x, z, s=1):
    cylinder("trunk", "timber", 0.117, 0.94, (x, z, 0), segs=7)
    blob("leaves", "leaf_shade", 0.85, (x, z, 1.34), scale=(1, 0.98, 0.86))
    for j in range(5):
        a = j * math.pi * 0.4
        blob(
            "leaves",
            "leaf_sun" if j % 2 else "leaf_shade",
            0.53,
            (
                x + 0.49 * math.cos(a),
                z + 0.49 * math.sin(a),
                1.41 + 0.18 * math.sin(2 * a),
            ),
            scale=(1, 1, 1.04),
        )
    for j in range(15):
        a = j * math.pi * 2 / 15
        r = 0.94 if j % 2 else 0.59
        blob(
            "fruit",
            "citrus",
            0.155,
            (
                x + r * math.cos(a),
                z + r * math.sin(a),
                1.4 + 0.49 * (j % 2) + random.uniform(-0.1, 0.1),
            ),
            sub=2,
            scale=(1, 1, 0.89),
        )


def basket(x, z):
    y = height(x, z)
    cylinder("basket", "straw", 0.36, 0.46, (x, z, y), segs=10, r2=0.46)
    for j in range(6):
        a = j * math.pi / 3
        blob(
            "fruit",
            "citrus",
            0.145,
            (x + 0.284 * math.cos(a), z + 0.284 * math.sin(a), y + 0.48),
        )
    blob("fruit", "citrus", 0.165, (x, z, y + 0.61))


def quay(x, z):
    jetty([(x, z), (x, z - 5.4)], 1.64, 0.09)
    ferry_boat(x + 2.13, z - 4.14, 1.48)
    for s in [-1, 1]:
        box("bollard", "timber", (0.26, 0.26, 0.67), (x + s * 0.99, z, 0.28))
        cylinder("cap", "pith", 0.2, 0.1, (x + s * 0.99, z, 0.64))
    basket(x - 1.81, z + 0.22)


def school(x, z):
    y = height(x, z)
    box("school", "pith", (7.6, 3.02, 2.67), (x, z, y + 1.33))
    box("plinth", "stone", (7.75, 3.12, 0.4), (x, z, y + 0.12))
    hip_roof("roof", "sea_blue", 7.64, 3.19, 1.25, (x, z, y + 2.67), 0)
    for s in [-1, 1]:
        for j in range(3):
            u = x + s * (1.41 + j * 0.94)
            box("window", "indigo", (0.85, 0.086, 1.17), (u, z + 1.53, y + 1.48))
            box("mullion", "shoji", (0.05, 0.12, 1.19), (u, z + 1.55, y + 1.48))
            box("sill", "shoji", (0.86, 0.12, 0.058), (u, z + 1.55, y + 1.62))
    box("door", "timber", (1.7, 0.31, 2.4), (x, z + 1.54, y + 1.19))
    box("step", "stone", (2.15, 0.63, 0.24), (x, z + 2.01, y + 0.08))
    box("tower", "plaster", (1.71, 1.43, 1.93), (x, z + 1.08, y + 3.24))
    hip_roof("bell", "sea_blue", 1.85, 1.54, 0.77, (x, z + 1.08, y + 4.19), 0)
    for key, r, v in [("timber", 0.62, 1.81), ("pith", 0.52, 1.86)]:
        blob("clock", key, r, (x, z + v, y + 3.43), scale=(1, 0.09, 1))
    box("hour", "black", (0.075, 0.065, 0.37), (x, z + 1.94, y + 3.61))
    box("minute", "black", (0.39, 0.065, 0.067), (x + 0.16, z + 1.94, y + 3.43))
    OCC.append((x, z, 4.3))


# Keep the walking spline at the old level while recessing the stair bed.
terrain_height = height


def height(x, z):
    y = terrain_height(x, z)
    if FLAT or not (-29 < x < -17 and -3 < z < 7):
        return y
    cut = (
        smoothstep(-29, -28, x)
        * smoothstep(-17, -18, x)
        * smoothstep(1.8, 1.05, dist_to(road, x, z))
    )
    return y - 0.32 * cut


def walk_height(x, z):
    return max(terrain_height(x, z), WATER_LEVEL)


def hillside_fence(x, z):
    for k in range(9):
        u = x - 3 + 0.75 * k
        y = height(u, z)
        cylinder("post", "timber", 0.043, 0.83, (u, z, y - 0.06), segs=6)
        if k:
            rise = y - prev
            for h in (0.34, 0.65):
                rod(
                    "rail",
                    "timber",
                    0.038,
                    math.hypot(0.75, rise),
                    (u - 0.75, z, prev + h),
                    0,
                    math.atan2(rise, 0.75),
                    segs=6,
                )
        prev = y


def dress_island_town():
    quay(-45, -6.3)
    quay(41, -6.45)
    jetty([(-33, -5.1), (-33, -10.3)], 1.92, 0.13)
    boatmen_hut(-36.7, -6.12, 0.12)
    for x, z in [
        (-50, -12),
        (-35, -10),
        (-30, -10),
        (-3, -12),
        (14, -10),
        (36, -14),
        (47, -10),
    ]:
        boat(x, z, 0.6)
    for x, z in [(-21, -17), (8, -16), (31, -12)]:
        sailboat(x, z, 0.72)
    for i, (x, z) in enumerate(road):
        if -28.45 < x < -17.55 and i % 2 == 0:
            box(
                "step",
                "step_stone" if i % 4 else "slab",
                (0.51, 2.32, 0.59),
                (x, z, terrain_height(x, z) - 0.28),
                -heading(road, i),
                bevel=0.016,
            )
    for j in range(3):
        z = 1.1 - 3.21 * j
        y = 2.6 + 0.88 * j
        for k in range(14):
            x = -20.4 + 1.1 * k
            box("terrace", "dike", (1.13, 3.26, y + 1), (x, z - 1.59, (y - 1) / 2))
            for tier in range(3):
                box(
                    "masonry",
                    "stone" if (tier + k) % 3 else "stone_dark",
                    (1.076, 0.36, 0.41),
                    (x, z, y - 0.21 - 0.43 * tier),
                    bevel=0.035,
                )
            if k % 2 == 0:
                mandarin(x + 0.38, z - 1.47, 0.87, y=y)
    for x, z in [
        (-27, -3.3),
        (-24, -2),
        (-5, -2.7),
        (3, -2.68),
        (14, -2),
        (22, -4.9),
        (34, 1.7),
        (-32, 3),
        (7, 9),
        (42, 2.2),
    ]:
        mandarin(x, z, 0.98)
        basket(x + 0.92, z + 0.35)
    signpost(-3.1, -1.4, 0)
    school(9, -0.69)
    for x, z in [(17, -4.14), (20.47, -4.67)]:
        machiya(x, z, 0, w=3.16)
        stall(x, z + 1.76, 0, "citrus", ("citrus", "fruit_orange"))
        basket(x + 1.34, z + 1.63)
    for x, z in [
        (-40, 0.84),
        (-30, 4.5),
        (-22, 7.2),
        (-13, 7.2),
        (-6.4, 6.55),
        (12, 7.4),
        (20, 4),
        (29, -4.9),
        (39, 0.1),
        (48, 2.5),
    ]:
        hillside_fence(x, z)
        for j in [-2, -1, 0, 1, 2]:
            bush(x + j, z + 0.53, 0.88)
    for x in [27.61, 30.2]:
        z = -4.21
        y = height(x, z)
        box("seat", "wood", (2.14, 0.56, 0.12), (x, z, y + 0.49))
        for s in [-1, 1]:
            box("foot", "wood_dark", (0.12, 0.44, 0.56), (x + 0.8 * s, z, y + 0.19))
    for x in range(-49, 52, 7):
        for z in (12, 21, 30):
            if free(x, z, 3.3):
                minka(x, z, random.uniform(-0.34, 0.34))
                OCC.append((x, z, 3.2))
    rim_woods([pine, cedar], step=4)
    for i in range(370):
        x, z = random.uniform(-52, 52), random.uniform(6, 34)
        if free(x, z, 1.3, 3):
            random.choice([mandarin, cedar, pine, rock] if z > 12 else [rock, bush])(
                x, z, random.uniform(0.81, 1.34)
            )
            OCC.append((x, z, 1.3))

    # Small orchard clusters away from the sight line to the player.
    for x, z in [
        (-50, 1),
        (-47, 2),
        (-38, 4),
        (-18, 9),
        (-9, 10),
        (1, 6),
        (5, 8),
        (16, 8),
        (25, 5),
        (27, 5),
        (35, 4),
        (45, 3),
        (49, 5),
    ]:
        mandarin(x, z, 0.78)
        bush(x - 0.96, z, 0.9)

    # Keep the foreground conifers below the camera ray at both ports.
    for i, (kind, variant, x, y, z, angle, scale) in enumerate(PLACED):
        if kind in ("pine", "cedar") and abs(x) > 44 and 0 < z < 13:
            PLACED[i] = (kind, variant, x, y, z, angle, min(scale, 0.42))

    # Keep distant foliage and kit variants unchanged.
    state = random.getstate()
    # Crates of fruit await the ferry beside the low orchard wall.
    for x, z, scale in [(-47.7, -0.85, 1.17), (-41.12, 0.95, 1.26), (-42.74, 1.66, 0.94)]:
        mandarin(x, z, scale)
    for x, z in [(-41.47, -5.93), (-40.56, -6.11), (-40.85, -5.25)]:
        basket(x, z)
    random.setstate(state)

    # Fruit for the school and a low orchard edge below the lookout.
    state = random.getstate()
    basket(6.69, 1.69)
    basket(7.56, 1.52)
    mandarin(31.78, 0.63, 0.93)
    basket(30.83, 0.93)
    random.setstate(state)
