"""Old Mansion Lane, from wet granite at dusk to a lit garden wing."""

M.update(
    {
        "granite": lambda: mat("granite", "#858697", 0.29),
        "gneiss": lambda: mat("gneiss", "#9794a0", 0.35),
        "sumi": lambda: mat("sumi", "#39353f"),
        "kimono": lambda: mat("kimono", "#c8423e"),
        "net": lambda: mat("net", "#7bc7b5"),
        "paper": lambda: mat("paper", "#ffe6ae", 0.6, emit="#ffbb68"),
    }
)


def wall_run(x, z, w):
    y = height(x, z)
    box("footing", "stone_dark", (w, 0.36, 0.47), (x, z, y + 0.14))
    box("wall", "plaster", (w, 0.24, 1.33), (x, z, y + 1))
    for i in range(round(w * 4)):
        box(
            "board",
            "sumi",
            (0.23, 0.32, 0.92),
            (x - w / 2 + 0.125 + i * 0.25, z, y + 0.76),
        )
    gable_roof("cap", "tile", w, 0.4, 0.18, (x, z, y + 1.65), overhang=0.12)
    for i in range(0, int(w) + 1, 2):
        OCC.append((x - w / 2 + i, z, 1))


def red_light(x, z, y):
    blob("lamp", "chochin", 0.27, (x, z, y), scale=(1, 1, 1.38))
    for h in [-0.35, 0.35]:
        cylinder("rim", "sumi", 0.145, 0.06, (x, z, y + h))


def courtyard_gate(x, z):
    y = height(x, z)
    for s in (-1, 1):
        box("post", "timber", (0.42, 0.5, 3.22), (x + s * 1.88, z, y + 1.5))
        box("door", "wood_dark", (1.07, 0.16, 2.56), (x + s * 1.18, z, y + 1.3))
        for h in (0.35, 1.92):
            box("hinge", "sumi", (0.86, 0.22, 0.12), (x + s * 1.25, z, y + h))
        red_light(x + s * 1.85, z + 0.49, y + 2.1)
        wall_run(x + s * 6, z, 8)
    box("beam", "wood_dark", (5.4, 1.5, 0.36), (x, z, y + 3))
    hip_roof("gate", "tile", 5.6, 2.1, 1.04, (x, z, y + 3.16), 0)
    box("ridge", "tile_ridge", (3.6, 0.25, 0.21), (x, z, y + 4.2))
    OCC.append((x, z, 3))


def wing(x, z, scene):
    # Open front, with the roof set back to show the room from above.
    y = height(x, z)
    box("base", "stone_dark", (7, 4, 0.64), (x, z, y + 0.18))
    box("back", "plaster", (7, 0.18, 2.62), (x, z - 1.92, y + 1.8))
    for j in range(6):
        for s in [-1, 1]:
            box(
                "tatami",
                "straw",
                (1.06, 1.41, 0.09),
                (x + (j - 2.5) * 1.11, z - 0.45 + 0.73 * s, y + 0.56),
            )
        box("deck", "wood", (6.96, 0.22, 0.13), (x, z + 1.14 + j * 0.23, y + 0.55))
    for i in [-3.4, -1.72, 1.72, 3.4]:
        box("post", "timber", (0.15, 0.15, 2.64), (x + i, z + 1.05, y + 1.86))
    for s in [-1, 1]:
        box("side", "plaster", (0.12, 3, 2.5), (x + s * 3.4, z - 0.45, y + 1.85))
        box("screen", "paper", (1.58, 0.08, 2.34), (x + s * 2.56, z + 1, y + 1.81))
        for k in range(1, 6):
            box(
                "rail",
                "lattice",
                (1.6, 0.12, 0.04),
                (x + s * 2.56, z + 1, y + 0.58 + k * 0.4),
            )
        for k in range(-1, 2):
            box(
                "bar",
                "lattice",
                (0.04, 0.12, 2.36),
                (x + s * 2.56 + k * 0.4, z + 1, y + 1.81),
            )
    box("lintel", "timber", (7.3, 0.32, 0.29), (x, z + 1, y + 3))
    hip_roof("roof", "tile", 7.35, 3.5, 1.25, (x, z - 0.59, y + 3.13), 0)
    box("ridge", "tile_ridge", (3.97, 0.23, 0.21), (x, z - 0.59, y + 4.4))
    box("step", "stone", (2, 0.57, 0.32), (x, z + 2.73, y + 0.13), bevel=0.04)
    if scene == "net":
        # The front hem hangs beyond the eaves so the net reads from above.
        box("canopy", "net", (2.86, 2.64, 0.09), (x, z + 0.87, y + 2.42))
        box("hem", "net", (2.86, 0.055, 0.19), (x, z + 2.16, y + 2.31))
        for s in [-1, 1]:
            box("net", "net", (0.09, 2.64, 1.83), (x + s * 1.39, z + 0.87, y + 1.53))
            for k in range(5):
                box(
                    "mesh",
                    "net",
                    (0.025, 0.04, 1.78),
                    (x + s * (0.95 + k * 0.11), z + 2.16, y + 1.52),
                )
        box("bed", "cloth", (1.53, 2.05, 0.2), (x, z + 0.48, y + 0.74), bevel=0.07)
    else:
        cylinder("table", "wood_dark", 0.74, 0.3, (x, z + 0.87, y + 0.62))
        for s in [-1, 1]:
            box(
                "cushion",
                "kimono",
                (0.72, 0.69, 0.15),
                (x + s * 1.12, z + 1.12, y + 0.7),
                bevel=0.06,
            )
        if scene == "family":
            box("frame", "wood", (0.98, 0.12, 0.76), (x, z + 1, y + 1.31))
            box("picture", "cloth", (0.84, 0.03, 0.62), (x, z + 1.075, y + 1.31))
            for j in [-1, 0, 1]:
                blob(
                    "portrait",
                    "sumi",
                    0.105,
                    (x + j * 0.248, z + 1.1, y + 1.38 - 0.12 * (j == 0)),
                    sub=1,
                )
        else:
            for s in [-1, 1]:
                cylinder("cup", "shoji", 0.12, 0.18, (x + s * 0.32, z + 1.2, y + 0.93))
    if scene == "night":
        for i in [-3, -1.65, 1.65, 3]:
            red_light(x + i, z + 1.48, y + 2.36)
    else:
        cylinder("string", "rope", 0.016, 0.44, (x + 1.63, z + 1.55, y + 2.49))
        blob("bell", "net", 0.18, (x + 1.63, z + 1.55, y + 2.44))
        box(
            "paper",
            "kimono",
            (0.14, 0.035, 0.49),
            (x + 1.63, z + 1.55, y + 2.03),
            0.25,
            tilt=0.23,
        )
    if scene == "veranda":
        # Hang glass bells off a bamboo rail at the outer edge of the deck.
        state = random.getstate()
        for side in (-1, 1):
            px = x + side * 3.19
            cylinder("pole", "bamboo", 0.06, 2.42, (px, z + 2.17, y + 0.61))
        box("rail", "bamboo", (6.61, 0.1, 0.11), (x, z + 2.17, y + 3.02))
        for j, key in enumerate(("kimono", "net", "kimono", "net")):
            px = x + (-2.78, -2.02, 2.02, 2.78)[j]
            h = y + 2.52 - 0.24 * (j % 2)
            cylinder("thread", "rope", 0.019, y + 3.02 - h, (px, z + 2.17, h))
            blob("bell", "net", 0.24, (px, z + 2.17, h))
            box("strip", key, (0.19, 0.04, 0.67), (px, z + 2.21, h - 0.55), tilt=0.17)
        random.setstate(state)
    OCC.append((x, z, 4))


def dress_mansion_town():
    for i in range(1, len(road) - 1, 3):
        x, z = road[i]
        a = heading(road, i)
        for j in range(-2, 3):
            u, v = x - j * 0.6 * math.sin(a), z + j * 0.6 * math.cos(a)
            box(
                "sett",
                random.choice(["granite", "gneiss", "granite"]),
                (0.725, 0.575, 0.059),
                (u, v, height(u, v) + 0.015),
                -a,
            )
    courtyard_gate(-33, -3.4)
    courtyard_gate(50, -4)
    for x, z in [(-45, -7), (-23, -7), (-19, -7), (36, -7)]:
        kura(x, z, 0, 3.9, 3.1, 3.55)
        OCC.append((x, z, 3))
    for x, z, n in [
        (-12, -8.4, "room"),
        (-2, -5, "veranda"),
        (19, -7.6, "family"),
        (29, -8.1, "net"),
        (41, -3, "night"),
    ]:
        wing(x, z, n)
    for x, z in [(-47, 4), (-28, 8), (-13, 3), (2, 8), (15, 6), (25, 2.7), (40, 8)]:
        wall_run(x, z, 8)
    for x, z in [
        (-43, -2.3),
        (-36, 0.1),
        (-26, -1.4),
        (-16, -6),
        (-6, -5),
        (3, -2),
        (14, -3),
        (24, -6),
        (34, -4),
        (45, -1.9),
    ]:
        toro(x, z, 1.1)
        hydrangea(x + 0.96, z, 1.05)
        hydrangea(x - 0.98, z, 0.88)
    for x, z in [(5, -5), (12, -6), (-50, -7), (33, -10)]:
        willow(x, z, 1.18)
    for i in range(14):
        a = i * math.pi / 7
        rock(
            8.5 + 3.3 * math.cos(a),
            -3.3 + 1.7 * math.sin(a),
            random.uniform(0.45, 0.85),
        )
    blob("basin", "stone", 0.8, (9, -0.25, 0.32), scale=(1, 1, 0.65))
    cylinder("water", "net", 0.53, 0.046, (9, -0.25, 0.76))
    cylinder("pail", "wood", 0.31, 0.55, (10.3, 0.22, 0))
    for x in range(-48, 52, 8):
        for z in [-28, -12, 13, 23]:
            if free(x, z, 3.5):
                minka(x, z, random.uniform(-0.22, 0.22))
                OCC.append((x, z, 3))
    rim_woods([pine, cedar], step=4)
    for i in range(470):
        x, z = random.uniform(-54, 54), random.uniform(-33, 33)
        if free(x, z, 1.23, 3.2):
            random.choice(
                [pine, cedar, bush, rock, bamboo] if z < -4 or z > 12 else [rock, bush]
            )(x, z, random.uniform(0.85, 1.63))
            OCC.append((x, z, 1.21))
    # Layer the garden side of the walls with hydrangeas and clipped shrubs.
    for cx, z in [(-47, 4), (-28, 8), (-13, 3), (2, 8), (15, 6), (25, 2.7), (40, 8)]:
        for j in range(-3, 4):
            x = cx + j * 1.05
            if dist_to(road, x, z - 0.92) > 2.45:
                if j % 3:
                    bush(x, z - 0.92, 0.84)
                else:
                    hydrangea(x, z - 0.92, 1.18)
        for j in (-3, 3):
            bamboo(cx + j, z + 1.36, 0.43)
    for x, z in [
        (-39, -1.6),
        (-30, -1.6),
        (-19, -4.9),
        (-7, -4.7),
        (4, -1.7),
        (12, -1.6),
        (23, -5.8),
        (34, -3),
        (47, -1.6),
    ]:
        for j in range(-1, 2):
            bush(x + j * 0.8, z, 0.92)
    for x, z in [(6, -3.4), (10, -4), (8, -2.8), (7, -4), (11, -3)]:
        bush(x, z, 1.23)

    # Keep distant foliage and kit variants unchanged.
    state = random.getstate()
    # A tiled side entrance and rain-soaked flowers beside the storehouse.
    x, z = -45.34, -3.23
    y = height(x, z)
    for s in (-1, 1):
        box("post", "timber", (0.23, 0.29, 2.16), (x+s*1.08, z, y+1.04))
        red_light(x+s*1.08, z+0.34, y+1.59)
        hydrangea(x+s*1.81, z+0.47, 1.25)
    box("lintel", "wood_dark", (2.96, 0.72, 0.21), (x, z, y+2.1))
    gable_roof("cap", "tile", 2.94, 1, 0.46, (x, z, y+2.17), overhang=0.17)
    random.setstate(state)
