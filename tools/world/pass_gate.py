"""Portrait of the pass, using the map builders in build.py."""

import math
import random
import sys
from pathlib import Path
import bpy
from mathutils import Vector


def render(world, out_dir):
    town = world["L"]
    air = town["atmos"]
    color = world["hexcol"]
    road = world["road"]
    k = min(range(len(road)), key=lambda i: math.dist(road[i], (15.5, -50)))
    x, z = road[k]
    hd = world["heading"](road, k)
    h = world["height"](x, z)
    co, si = math.cos(hd), math.sin(hd)

    def at(right, depth):
        return x - si * right + co * depth, z + co * right + si * depth

    def point(right, depth, up):
        return world["B"](*at(right, depth), h + up)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 18
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1920
    scene.render.resolution_percentage = 40 if "--proof" in sys.argv else 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 91
    scene.render.filepath = str(Path(out_dir).resolve() / "pass-gate.jpg")
    bpy.ops.object.camera_add(location=point(0, -14, 2.2))
    camera = scene.camera = bpy.context.object
    camera.rotation_euler = (point(0, 0, 3.4) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = 34
    camera.data.shift_y = -0.263

    # Clear blue zenith, a pale horizon and soft cool fill on the cloud banks.
    sky = scene.world = bpy.data.worlds.new("Pass")
    sky.use_nodes = True
    nodes = sky.node_tree.nodes
    link = sky.node_tree.links.new
    tex = nodes.new("ShaderNodeTexCoord")
    split = nodes.new("ShaderNodeSeparateXYZ")
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = color(air["env"][1])
    ramp.color_ramp.elements[1].position = 0.345
    ramp.color_ramp.elements[1].color = color(air["skyTop"])
    link(tex.outputs["Generated"], split.inputs[0])
    link(split.outputs["Z"], ramp.inputs[0])
    bg = nodes.get("Background")
    link(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 0.85
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sx, sy, sz = air["sun"]
    sun.rotation_euler = Vector((-sx, sz, -sy)).to_track_quat("-Z", "Y").to_euler()
    sun.data.energy = 2.5
    sun.data.angle = math.radians(8)
    sun.data.color = (1, 0.93, 0.82)

    random.seed(8)
    world["great_torii"](x, z, hd, s=2.4)
    world["M"]["cedar"] = lambda: world["mat"]("pass_cedar", "#3f7a4d")
    world["M"]["turf"] = lambda: world["mat"]("turf", town["palette"]["grass"])
    world["BUILDING_KIT"] = True
    for side in (-1, 1):
        for j in range(3):
            u, v = at(side * (2.85 + 0.45 * j), -0.7 - 0.45 * j)
            previous = set(scene.objects)
            world["tsutsuji"](u, v, 0.86 + j * 0.22)
            for obj in set(scene.objects) - previous:
                obj.location.z += h - world["height"](u, v) - 0.13
    angle = -hd - math.pi / 2
    world["box"]("summit", "turf", (11, 5, 0.9), (*at(0, 0), h - 0.48), angle, bevel=0.16)
    for j in range(6):
        world["box"](
            "steps",
            "step_stone",
            (3.3, 0.76, 0.36),
            (*at(0, 1.6 - j * 0.76), h - 0.13 - 0.16 * max(0, j - 4)),
            angle,
            bevel=0.06,
        )
    for side in (-1, 1):
        world["cloud_bank"](*at(9 * side, 21), h + 7.3 + side, 0.7)
        world["cloud_bank"](*at(5 * side, -3), h - 1.3, 0.68)
    # Staggered rows hide the bottom of the ridge behind the dialogue area.
    for depth, level, size in [(28, -2, 2), (13, -1.5, 1.3), (6, -2, 1), (-4, -1.77, 1), (-8, -1.73, 0.85)]:
        for j in range(-2, 3):
            world["cloud_bank"](*at(j * size * 4, depth), h + level + random.uniform(-0.4, 0.4), size)
    for side in (-1, 1):
        world["cloud_bank"](*at(side * 2.55, -5.4), h - (0.3 if side < 0 else 0.88), 0.65)
    bpy.ops.render.render(write_still=True)
