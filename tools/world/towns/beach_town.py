"""N4's second stop, a summer strand between the harbor and Old Mansion Lane."""
for key, color in {"hibiscus": "#e0525a", "rice": "#fff5de", "lagoon": "#3099a8",
                   "ramune": "#366a98", "mango": "#f8bb47", "peach": "#efac8c"}.items():
    M[key] = lambda k=key, c=color: mat(k, c)

inland = ground_colour


def ground_colour(x, z, h):
    c = inland(x, z, h)
    if h < WATER_LEVEL:
        return c.lerp(Vector(hexcol("#56cbd1")[:3]), 0.85)
    # Continuous strand between zones, keeping the cart track legible.
    sand = smoothstep(6, -2, z) * smoothstep(1.1, 1.7, dist_to(road, x, z))
    return c.lerp(Vector(hexcol("#fff0ce")[:3]), 0.76*sand)


def canopy(x, z, r=1.48, h=2.25, offset=0, dz=0):
    # Keep the original beach plot reserved even when the shade moves aside.
    OCC.append((x, z, r))
    x += offset
    z += dz
    y = height(x, z)
    cylinder("bamboo", "timber", 0.055, h, (x, z, y), segs=8)
    for i in range(12):
        a, b = i*math.pi/6, (i+1)*math.pi/6
        bm = bmesh.new()
        tip = bm.verts.new((0, 0, h))
        rim = [bm.verts.new((r*math.cos(t), r*math.sin(t), h-r*0.42)) for t in (a, b)]
        bm.faces.new([tip, *rim])
        lower = [bm.verts.new((v.co.x, v.co.y, v.co.z-0.14)) for v in rim]
        bm.faces.new([rim[0], lower[0], lower[1], rim[1]])
        place(to_obj(bm, "parasol", "rice" if i % 2 else "hibiscus"), x, z, y)
    blob("finial", "mango", 0.11, (x, z, y+h), sub=1)


def float_ring(x, z, y, color, size=0.56):
    # Four white bands around a coloured swimming ring.
    for is_white in [False, True]:
        bm = bmesh.new()
        for k in range(32):
            if (k % 8 < 2) != is_white:
                continue
            loops = []
            for a in (k*math.pi/16, (k+1)*math.pi/16):
                vs = []
                for j in range(8):
                    b = j*math.pi/4
                    d = size*(1+0.31*math.cos(b))
                    vs.append(bm.verts.new((d*math.cos(a), d*math.sin(a), size*0.31*math.sin(b))))
                loops.append(vs)
            for j in range(8):
                bm.faces.new([loops[0][j-1], loops[1][j-1], loops[1][j], loops[0][j]])
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0001)
        place(to_obj(bm, "float", "rice" if is_white else color, True), x, z, y)


def ice_flag(x, z, reserve=True):
    y = height(x, z)
    cylinder("flagpole", "bamboo", 0.05, 3.6, (x, z, y))
    box("rail", "wood", (1.7, 0.07, 0.07), (x+0.67, z, y+3.5))
    box("flag", "rice", (1.34, 0.04, 1.55), (x+0.73, z, y+2.67))
    # A shaved-ice pictogram over indigo waves, with no writing on the sign.
    for i in range(7):
        blob("wave", "ramune", 0.11, (x+0.16+0.19*i, z+0.025, y+2), sub=1, scale=(1, 0.32, 1.12))
    for i in range(3):
        box("bowl", "lagoon", (0.36+i*0.19, 0.035, 0.105), (x+0.73, z+0.04, y+2.31+i*0.1))
    for i in range(3):
        blob("syrup", "hibiscus", 0.21, (x+0.51+0.22*i, z+0.05, y+2.75+0.16*(i==1)),
             sub=2, scale=(1, 0.16, 1.14))
    if reserve:
        OCC.append((x+0.7, z, 1.1))


def bench(x, z, dz=0):
    OCC.append((x, z, 1.45))
    z += dz
    y = height(x, z)
    for d in (-1, 1):
        box("leg", "wood_dark", (0.16, 0.63, 0.46), (x+d*1.1, z, y+0.2))
    box("engawa", "wood", (2.75, 0.84, 0.15), (x, z, y+0.48), bevel=0.04)
    box("felt", "hibiscus", (2.2, 0.85, 0.06), (x, z, y+0.58), bevel=0.05)
    cylinder("cup", "rice", 0.1, 0.18, (x+0.72, z, y+0.61))


def teahouse(x, z):
    y = height(x, z)
    box("deck", "wood", (6.4, 3.95, 0.35), (x, z, y+0.11))
    box("back", "timber", (6.2, 0.14, 2.6), (x, z-1.71, y+1.52))
    for side in (-1, 1):
        for i in range(20):
            cylinder("reed", "straw" if i%3 else "bamboo", 0.08, 2.41,
                     (x+side*3, z-1.58+i*0.166, y+0.26), segs=5)
        for h in (0.55, 1.43, 2.4):
            box("binding", "wood_dark", (0.21, 3.6, 0.06), (x+side*3, z, y+h))
    hip_roof("reeds", "thatch", 6.6, 4.1, 1.46, (x, z, y+2.86), 0, overhang=0.47)
    box("ridge", "wood_dark", (2.75, 0.24, 0.19), (x, z, y+4.3))
    box("counter", "wood", (5.6, 0.75, 0.92), (x, z+1.38, y+0.71))
    for i in range(7):
        px = x+(i-3)*0.84
        box("noren", "lagoon" if i != 3 else "rice", (0.81, 0.055, 0.68), (px, z+2.24, y+2.42))
        for j in range(2):
            cylinder("bowl", "rice", 0.095, 0.16, (px+j*0.33-0.15, z+1.58, y+1.17), r2=0.17)
            blob("ice", ["hibiscus","mango","lagoon"][(i+j)%3], 0.16, (px+j*0.33-0.15, z+1.58, y+1.34))
    for i in range(33):
        box("screen", "straw", (0.156, 0.08, 0.46), (x+(i-16)*0.19, z+2.32, y+2.88))
    OCC.append((x, z, 4))


def shell(x, z, s):
    y = height(x, z)+0.04
    a = random.uniform(-1, 1)
    for j in range(-3, 4):
        b = a+j*0.29
        ob = blob("shell", "peach" if j%2 else "rice", s, (x+s*math.sin(b), z+s*math.cos(b), y),
                  sub=1, scale=(0.48, 1.14, 0.47))
        ob.rotation_euler.z=b


def dress_beach_town():
    for x,z in [(-32,-4), (29,-3)]:
        teahouse(x,z)
        # Keep the first bend clear at eye level.
        dz = 2.7 if x < 0 else 0
        canopy(x-5,z+1, r=1.15, h=1.85, dz=dz)
        bench(x-5,z+2, dz=dz)
        ice_flag(x+3.55,z+2)
    for x,z in [(-47,-7),(-41,-8),(-26,0),(-2,-7),(12,-8),(35,-6),(45,-8),(48,2)]:
        offset = {-47: -1, -41: 1.06}.get(x, 0)
        canopy(x, z, offset=offset)
        x += offset
        box("mat", "lagoon", (1.18,1.85,0.055), (x+0.92,z+0.2,height(x+0.92,z)+0.04),0.24)
    for x,z in [(-45,-1),(-39,-6),(4,-8),(10,-1),(38,-1)]:
        float_ring(x,z,height(x,z)+0.17,"hibiscus")
    for i in range(12):
        x = 1+i*1.34
        z = -14.6+0.7*math.sin(i*0.5)
        blob("buoy","rice" if i%2 else "hibiscus",0.2,(x,z,-0.21))
        if i in (2,6,10):
            float_ring(x,z+1.66,-0.23,["mango","lagoon","hibiscus"][i//4])
    for i in range(53):
        x,z=random.uniform(-11,0),random.uniform(-8,1)
        if free(x,z,0.27,1.3):
            shell(x,z,random.uniform(0.11,0.25))
            OCC.append((x,z,0.41))
    # A raised lookout with a sloping ladder and a life ring.
    x,z=18,-5.4
    for a in (-1,1):
        for b in (-1,1):
            cylinder("post","timber",0.106,4.3,(x+a*1.32,z+b*1.02,-0.19))
    box("platform","wood",(3.2,2.5,0.18),(x,z,2.44))
    hip_roof("sunshade","hibiscus",3.2,2.6,1,(x,z,4.08),0)
    for i in range(7):
        box("rung","bamboo",(0.85,0.13,0.09),(x,z+1.94-i*0.12,0.3+i*0.33))
    for a in (-1,1):
        box("ladder","timber",(0.09,0.09,2.65),(x+a*0.42,z+1.55,1.24),tilt=-0.34)
    float_ring(x+2,z,0.17,"mango")
    OCC.append((x,z,3))
    bench(27,0.15)
    for x,z in [(-49,-22),(-19,-24),(15,-30),(41,-18)]:
        sailboat(x,z,1.15)
    for x,z in [(-16,-10),(25,-11),(-50,-12),(52,-12)]:
        for i in range(7):
            rock(x+random.uniform(-2,2),z+random.uniform(-1,1),random.uniform(0.7,2.4))
    for x in range(-48,50,6):
        for z in (8,16,24):
            if free(x,z,2.9) and random.random()<0.51:
                minka(x,z,random.uniform(-0.3,0.3))
                OCC.append((x,z,3))
    for x in range(-23,-8,3):
        for z in range(0,17,3):
            if free(x,z,0.86,1.65):
                pine(x,z,random.uniform(1.15,1.95) * (0.58 if z >= 12 else 1))
                OCC.append((x,z,1.35))
    rim_woods([pine,cedar],step=3.85)
    for i in range(330):
        x,z=random.uniform(-53,53),random.uniform(4,32)
        if free(x,z,0.95):
            random.choice([pine,pine,bush,rock])(x,z,random.uniform(0.82,1.49))
            OCC.append((x,z,1.25))

    # A seaside counter with a reed roof and a row of shaved ice cups.
    state = random.getstate()
    x, z = -44.55, -7.86
    y = height(x, z)
    for side in (-1, 1):
        for dz in (-0.66, 0.66):
            cylinder("post", "bamboo", 0.073, 2.88, (x+side*1.49, z+dz, y-0.38))
    hip_roof("shade", "thatch", 3.48, 1.87, 0.88, (x, z, y+2.43), 0, overhang=0.26)
    box("cap", "wood_dark", (2.1, 0.18, 0.14), (x, z, y+3.32))
    box("counter", "wood", (3.06, 0.67, 0.96), (x, z+0.64, y+0.39))
    box("top", "wood_dark", (3.37, 0.86, 0.11), (x, z+0.64, y+0.9))
    for i in range(7):
        box("cloth", "lagoon" if i%2 == 0 else "rice", (0.47, 0.055, 0.57),
            (x+(i-3)*0.49, z+1.15, y+2.16))
    for j, key in enumerate(("hibiscus", "mango", "lagoon", "hibiscus")):
        px = x + (j-1.5)*0.66
        cylinder("cup", "rice", 0.13, 0.21, (px, z+0.79, y+0.95), r2=0.23)
        blob("ice", key, 0.21, (px, z+0.79, y+1.18), sub=2)
    ice_flag(-42.53, -6.91, reserve=False)
    random.setstate(state)

    # A small fan of scallops on the shell beach, away from the path.
    state = random.getstate()
    for x, z, size in [(-3.65, 1.9, 0.39), (-2.35, 1.4, 0.32), (-2.8, 2.6, 0.25)]:
        shell(x, z, size)
    random.setstate(state)
