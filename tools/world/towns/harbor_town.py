"""Harbor Town. Coordinates are (east, south, height) as in build.py."""

M.update({
    "canvas": lambda: mat("canvas", "#fff4d8"),
    "sea_ink": lambda: mat("sea_ink", "#265e79"),
    "persimmon": lambda: mat("persimmon", "#e56b3e"),
})


def line3(a, b, key="timber", radius=0.025):
    dx, dz, dy = (v-u for u, v in zip(a, b))
    rod("cord", key, radius, math.hypot(dx, dz, dy), a, math.atan2(dz, dx),
        math.atan2(dy, math.hypot(dx, dz)), segs=5)


def cargo(x, z, y, key="sea_ink"):
    for i, (a, b, c) in enumerate([(0, 0, 0), (0.74, 0, 0), (0.22, 0, 0.53)]):
        p = (x+a, z+b, y+c+0.26)
        box("parcel", "wood", (0.72, 0.64, 0.52), p, bevel=0.04)
        box("tie", key if i != 1 else "persimmon", (0.075, 0.65, 0.535), p)
        box("band", "straw", (0.73, 0.08, 0.54), p)


def junk(x, z):
    # A coastal trading vessel with a high stern and a billowing panelled sail.
    for i in range(13):
        u = (i-6)/6
        w = 2.8 - 1.85 * abs(u)**3
        h = 0.34 + 0.5 * abs(u)**3
        box("hull", "wood_dark", (0.63, w, h+0.46), (x+u*3.6, z, h/2-0.23), bevel=0.06)
        box("deck", "wood", (0.61, w, 0.07), (x+u*3.6, z, h))
        for side in (-1, 1):
            box("rim", "persimmon", (0.62, 0.09, 0.13), (x+u*3.6, z+side*w*0.48, h+0.09))
    cylinder("mast", "timber", 0.095, 7.8, (x, z, 0.32))
    for side in (-1, 1):
        line3((x, z, 7.2), (x+side*3.6, z, 0.84))
    for h in (2.3, 7.2):
        box("yard", "timber", (4.45, 0.09, 0.09), (x, z, h))
    for i in range(8):
        for j in range(6):
            a = math.pi*j/6
            b = math.pi*(j+1)/6
            dz = 0.62*(math.sin(b)-math.sin(a))
            box("sail", "canvas" if j != 1 else "sea_ink", (0.48, 0.04, math.hypot(0.8, dz)),
                (x+(i-3.5)*0.49, z+0.13+0.31*(math.sin(a)+math.sin(b)), 2.75+j*0.8),
                tilt=math.atan2(dz, 0.8))
    box("flag", "persimmon", (1.36, 0.05, 0.43), (x+0.69, z, 7.83))
    cargo(x-2.35, z, 0.51)


def warehouse(x, z):
    kura(x, z, 0, 5.6, 3.8, 3.1)
    y = height(x, z)
    # White diagonal joints of a namako wall.
    for side in (-1, 1):
        for i in range(5):
            a = x + side*(0.65+i*0.41)
            for h in (0.28, 0.68):
                line3((a, z+1.93, y+h), (a+side*0.41, z+1.93, y+0.96-h), "plaster", 0.035)
        cargo(x+side*1.75-0.37, z+2.35, y)
    OCC.append((x, z, 3.8))


def dress_harbor_town():
    for p in PIERS:
        jetty(p["line"], p["w"], p["y"])
    for x, z in [(-44, -16), (21, -21), (46, -17), (-7, -26)]:
        junk(x, z)
    for x, z, th in [(-30, -25, 1.1), (-19, -15, 0.4), (4, -18, 2), (36, -33, 1.4), (13, -30, 1)]:
        sailboat(x, z, th)
    for x in (-38, 21, 40):
        for side, z in [(-1, -8), (1, -11)]:
            pos = (x + side*1.18, z, 0.43)
            box("freight", "wood", (0.62, 1.1, 0.54), pos, bevel=0.035)
            box("knot", "sea_ink", (0.64, 0.09, 0.56), pos)
            box("wrap", "straw", (0.075, 1.12, 0.56), pos)
    for x in (-42, -34, -18, 18, 24, 37, 43):
        joyato(x, -5, 0, 0.83)
    for x, z in [(-46, -1), (-31, -3), (-24, -3), (30, -4), (48, -1)]:
        warehouse(x, z)
    clock_post(31, -1.45, 0)
    machiya(-19, 1, 0, 4.5, 2.8)
    for i, key in enumerate(["canvas", "sea_ink", "persimmon", "canvas"]):
        box("bolt", key, (0.83, 0.07, 1.22), (-20.4+i*0.92, 2.85, 1.42), tilt=0.17)
    for x, z in [(-15, 8), (-7, 8), (26, 2), (-35, 5)]:
        cart(x, z, 0.18)
        cargo(x+1.6, z-0.86, height(x+1.6, z-0.86))
        OCC.append((x+0.8, z, 2.2))
    fish_shed(-3, 3, 0)
    for x in (-6, -2, 3):
        for side in (-1, 1):
            cylinder("rack", "timber", 0.06, 2.3, (x+side*1.5, -3, 0))
        for i in range(11):
            for side in (-1, 1):
                u = x-1.5+i*0.3
                line3((u, -3, 2.2), (x+0.74*(u-x)+side*0.39, -3, 0.9), "sea_ink", 0.018)
            blob("float", "persimmon", 0.08, (u, -3, 2.2), sub=1)
    ticket_booth(10, -3, 0)
    boatmen_hut(14, -4, 0)
    for x, z in [(-19, 1), (10, -3), (14, -4), (-3, 3), (0, -3)]:
        OCC.append((x, z, 4))
    for x in (-48, -32, -26, -21, -9, 7, 12, 27, 34, 45):
        nobori(x, -2, 0, "sea_ink" if x % 2 else "persimmon")
    for x in range(-49, 51, 6):
        for z in (8, 17, 24):
            if free(x, z, 2.7):
                th = random.uniform(-0.25, 0.25)
                random.choice([minka, machiya, kura])(x, z, th)
                OCC.append((x, z, 3))
    # Gulls over the bay, each with swept white wings and ink tips.
    for x, z, h in [(-34,-16,4), (-32,-18,5), (-30,-17,4), (16,-12,5), (15,-14,6), (35,-15,4)]:
        blob("gull", "canvas", 0.14, (x, z, h), sub=2, scale=(0.8, 1.8, 0.8))
        for d in (-1, 1):
            p = (x+d*0.42, z, h+0.22)
            line3((x,z,h), p, "canvas", 0.105)
            line3(p, (x+d*0.73,z+0.1,h+0.1), "sea_ink", 0.07)
    # The cart road passes a drying yard and a low plum-coloured hydrangea verge.
    for x in [-15, -11, -7]:
        cylinder("drying_post", "timber", 0.067, 2.55, (x, 5.35, 0))
    line3((-15, 5.35, 2.36), (-7, 5.35, 2.36), "bamboo", 0.046)
    for i in range(8):
        x = -14.5 + i
        key = ["canvas", "canvas", "sea_ink", "canvas"][i % 4]
        box("cloth", key, (0.92, 0.035, 1.64), (x, 5.35, 1.55), tilt=0.055*math.sin(i*2))
        box("cloth_edge", "persimmon" if i % 4 == 2 else "sea_ink", (0.92, 0.048, 0.095),
            (x, 5.35-0.035*math.sin(i*2), 0.91))
        OCC.append((x, 5.35, 1.2))
    for x in (-17, -8, 8, 32):
        fence((x, 14.8), (x+5, 14.8), key="timber")
    for x, z in [(-26, 0), (-4, -5), (7, -1), (35, -3)]:
        notice_board(x, z, 0, w=1.7)
        OCC.append((x, z, 1.3))
    ajisai_lane([p for p in road if -35 < p[0] < 36], 2.5, 2.6, sides=(1,))
    rim_woods([cedar, pine], step=3.4, back=(1.3, 2.2))
    for key in ("wharf", "delivery", "quay"):
        scatter(key, [pine, willow, bush, rock], 34)
    for x in range(-46, 47, 4):
        for z in (30, 35):
            pine(x, z, random.uniform(1.15, 2))

    # A loading finger beside the passenger pier keeps the walking lane open.
    jetty([(-36.4, -15.5), (-32.35, -15.5)], 2.35, 0.12)
    cargo(-35.76, -16.03, 0.16)
    cargo(-34.25, -15.13, 0.16, "persimmon")
    cargo(-39.14, -17.57, 0.16)

    # Parcel stacks at the cart stop, clear of the wheels and the footpath.
    cargo(-10.8, 7.78, height(-10.8, 7.78))
    cargo(-10.18, 8.57, height(-10.18, 8.57), "persimmon")
