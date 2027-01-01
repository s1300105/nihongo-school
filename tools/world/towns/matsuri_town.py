"""Summer Festival. Reuse N5's lantern, drum and stall builders."""

festival_lib = os.path.join(os.path.dirname(_TOWN_FILE), "festival_town.py")
with open(festival_lib, encoding="utf-8") as source:
    exec(compile(source.read(), festival_lib, "exec"), globals())


# Keep the fish visible below the bulbs, even at night.
M["chime"] = lambda: mat("chime", "#58acca", 0.34)
M["goldfish"] = lambda: mat("goldfish", "#ff532a", 0.4, emit="#b82b10")


def glow_at(x, z):
    # The parade follows the south bank. Keep light off the water.
    return 0.23 * smoothstep(6, 1, dist_to(road, x, z)) if z > -5 else 0


def keep(x, z):
    y = height(x, z)
    box("base", "stone", (7, 5, 1.05), (x, z, y + 0.425))
    for k in range(3):
        w, d = 5.8 - 1.35 * k, 4.3 - 0.91 * k
        h = y + 0.94 + k * 1.28
        box("keep", "nobori_white", (w, d, 1.25), (x, z, h + 0.625))
        for j in range(k - 3, 4 - k):
            box("slit", "timber", (0.34, 0.07, 0.61), (x + 0.7 * j, z + d / 2, h + 0.6))
            box(
                "light",
                "window_lit",
                (0.21, 0.09, 0.49),
                (x + 0.7 * j, z + d / 2, h + 0.6),
            )
        hip_roof("eaves", "tile", w, d, 1.02, (x, z, h + 1.07), 0, overhang=0.61)
    for s in [-1, 1]:
        blob("finial", "gold", 0.21, (x + s * 0.66, z, y + 5.59), scale=(1, 1, 1.8))


def castle_gate(x, z):
    y = height(x, z)
    for s in [-1, 1]:
        box("gatepost", "timber", (0.57, 1.3, 2.9), (x + s * 1.68, z, y + 1.42))
        box("wall", "nobori_white", (3, 0.55, 1.86), (x + s * 3.47, z, y + 0.92))
        box("coping", "tile", (3.06, 0.76, 0.21), (x + s * 3.47, z, y + 1.93))
        hang(x + s * 1.68, z + 0.88, y + 2, "chochin", 1.7)
    box("lintel", "timber", (5, 1.6, 0.45), (x, z, y + 2.72))
    hip_roof("gate", "tile", 5, 1.7, 1.2, (x, z, y + 2.93), 0)


def float_cart(x, z, key):
    y = height(x, z)
    for s in (-1, 1):
        for t in (-1, 1):
            drum_at(
                x + s * 1.17,
                z + t * 0.98,
                y + 0.49,
                0.49,
                0.28,
                0,
                "timber",
                band=False,
            )
            drum_at(
                x + s * 1.17, z + t * 0.98, y + 0.49, 0.2, 0.31, 0, "gold", band=False
            )
            cylinder("pillar", "torii", 0.099, 2.6, (x + 1.44 * s, z + 0.81 * t, y + 1))
    box("cart", "timber", (3.55, 2.15, 0.32), (x, z, y + 0.91))
    box("silk", key, (3.29, 1.81, 0.9), (x, z, y + 1.52))
    for h in [1.08, 1.97, 3.52]:
        box("band", "gold", (3.5, 2, 0.09), (x, z, y + h))
    drum_at(x, z, y + 2.58, 0.54, 0.81, 0, "kohaku_red")
    hip_roof("canopy", "tile", 3.48, 2.12, 1.0, (x, z, y + 3.6), 0)
    for i in [-3, -2, 2, 3]:
        hang(x + i * 0.48, z + 1.1, y + 2.94, "lamp_yellow", 1.32)
    for i in (-1, 0, 1):
        blob(
            "crest",
            "gold",
            0.16,
            (x + i * 0.85, z + 0.94, y + 1.53),
            scale=(1, 0.32, 1.45),
        )


def fan_display(x, z):
    y = height(x, z)
    for i in range(5):
        px = x + (i - 2) * 0.36
        cylinder("handle", "wood", 0.026, 0.44, (px, z + 0.56, y + 0.86))
        blob(
            "fan",
            ("mask_red", "lamp_blue", "lamp_white")[i % 3],
            0.18,
            (px, z + 0.56, y + 1.34),
            scale=(1, 0.17, 1.18),
            sub=2,
        )


def dress_matsuri_town():
    keep(-48, -6.65)
    castle_gate(-44, -3.1)
    big_yagura(-33, -3.4)
    for x in [-39, -27]:
        a = (x, -2)
        lamp_string(a, (-33, -3.4), pole(*a), height(-33, -3.4) + 6.1)
    float_cart(-23, -1.73, "kohaku_red")
    float_cart(-18, -1.14, "mask_blue")
    fest_stall(-14.22, -0.2, 0, "goldfish")
    fest_stall(-9.35, 0.29, 0, "yoyo")
    big_yagura(-2, -2)
    for i in range(12):
        a = math.pi * i / 6
        x, z = -2 + 5 * math.cos(a), -2 + 5 * math.sin(a)
        lamp_string((x, z), (-2, -2), pole(x, z, 2.85), height(-2, -2) + 6.1, 1.15)
    for i in range(40):
        a = math.pi * i / 20
        x, z = -2 + 4 * math.cos(a), -2 + 4 * math.sin(a)
        box(
            "dance",
            "kohaku_red" if i % 2 else "nobori_white",
            (0.61, 0.35, 0.05),
            (x, z, height(x, z) + 0.016),
            -a + math.pi / 2,
        )
    for x in (7.65, 10.35):
        fest_stall(x, -1.46, 0, "none", ("mask_blue", "nobori_white"))
        fan_display(x, -1.46)
    for x in range(14, 27, 2):
        andon_lamp(x, -4, 0.94)
    for x in (15, 20, 25):
        willow(x, -11.8, 0.93)
        toro_float(x, -8, 0.9, y=WATER_LEVEL + 0.04)
    for i, kind in enumerate(["apple", "takoyaki", "kakigori", "yakisoba"]):
        fest_stall(27.7 + i * 2.79, -3.62 + i * 0.56, 0, kind)
    float_cart(42, -1.27, "mask_red")
    float_cart(47, -1.92, "mask_blue")
    keep(44, -6.4)
    for x in (-52, -39, -30, -26, -19, -12, -6, 0, 6, 11, 29, 34, 39, 51):
        if x not in (-39, -30):
            lit_machiya(x, -8.65 if x < 9 else -7.6, 0, w=3.2)
    for x in range(-51, 54, 4):
        z = 10.9 + 1.4 * math.cos(x * 0.15)
        if x % 3:
            lit_machiya(x, z, math.pi, w=3.42)
        else:
            pine(x, z, 0.91)
    for a, b in [
        ((26.1, -3.1), (32, -1.33)),
        ((33, -1.05), (39, 0.39)),
        ((39.5, 0.39), (45, 0.39)),
        ((45.5, 0.39), (51, -1.05)),
    ]:
        lamp_string(a, b, pole(*a, 3.1), pole(*b, 3.1), 0.91)
    # Pocket gardens on the near side leave the middle of the path clear.
    for i in range(9, len(road) - 5, 17):
        x, z = road[i]
        z += 3.2
        bush(x - 0.78, z, 1.24)
        bush(x - 1.4, z + 0.32, 0.86)
        if i % 2:
            bench_(x + 0.86, z, 0)
        else:
            andon_lamp(x + 0.55, z, 0.8)
            bush(x + 1.49, z + 0.13, 0.96)
        if i % 3 == 0:
            nobori(x - 1.86, z + 0.48, 0)
    for i in range(1, len(road) - 2, 4):
        x, z = road[i]
        hd = heading(road, i)
        for side in (-1, 1):
            px, pz = x - side * 1.23 * math.sin(hd), z + side * 1.23 * math.cos(hd)
            box(
                "edging",
                "slab",
                (0.88, 0.24, 0.086),
                (px, pz, height(px, pz) + 0.012),
                -hd,
            )
    for x in range(-64, 67, 4):
        pine(x, -21, 1.22)
    for x in (-63, -58, 59, 64):
        pine(x, -5, 1.37)
        pine(x + 1, 6, 1.35)
        bush(x, 3, 1.5)
        bush(x + 0.8, -3, 1.3)

    # Frame the gate with a pair of festive lantern garlands.
    state = random.getstate()
    for side in (-1, 1):
        a = (-44 + side * 2.36, -2.36)
        b = (-44 + side * 5.87, -1.72)
        lamp_string(a, b, pole(*a, h=3.24), pole(*b, h=3.74), gap=0.67)
    random.setstate(state)

    # Two staggered pairs leave the middle of the canal open.
    state = random.getstate()
    for x, z in [(17.2, -7.43), (18.35, -8.74), (21.67, -7.49), (22.72, -8.54)]:
        toro_float(x, z, 1.24, y=WATER_LEVEL + 0.04)
    random.setstate(state)
