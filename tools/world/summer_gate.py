"""Portrait for the Summer Gate conversation, using Dream Pass geometry."""

import math
import random
import sys
from pathlib import Path
import bpy
from mathutils import Vector


def render(world, out_dir):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    if "--optix" in sys.argv:
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for device in prefs.devices:
            device.use = device.type == "OPTIX"
        scene.cycles.device = "GPU"
    scene.cycles.samples = 8 if "--proof" in sys.argv else 36
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1920
    scene.render.resolution_percentage = 40 if "--proof" in sys.argv else 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 92
    scene.render.filepath = str(Path(out_dir).resolve() / "summer-gate.jpg")
    bpy.ops.object.camera_add(location=(0, -10, 1.72))
    cam = scene.camera = bpy.context.object
    cam.rotation_euler = (
        (Vector((0, 0, 2.16)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    )
    cam.data.lens = 35
    cam.data.shift_y = -0.243
    color = world["hexcol"]
    sky = scene.world = bpy.data.worlds.new("Late summer")
    sky.use_nodes = True
    nodes = sky.node_tree.nodes
    link = sky.node_tree.links.new
    tex = nodes.new("ShaderNodeTexCoord")
    split = nodes.new("ShaderNodeSeparateXYZ")
    ramp = nodes.new("ShaderNodeValToRGB")
    stops = ramp.color_ramp.elements
    stops[0].color = color("#ffce91")
    stops[1].position = 0.321
    stops[1].color = color("#55598f")
    stops.new(0.125).color = color("#f49483")
    link(tex.outputs["Generated"], split.inputs[0])
    link(split.outputs["Z"], ramp.inputs[0])
    bg = nodes.get("Background")
    link(ramp.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 0.91
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sun.rotation_euler = Vector((0.54, 0.46, -0.68)).to_track_quat("-Z", "Y").to_euler()
    sun.data.energy = 2.4
    sun.data.angle = 0.22
    sun.data.color = (1, 0.76, 0.52)
    random.seed(84)
    world["BUILDING_KIT"] = world["FLAT"] = True
    box, blob = world["box"], world["blob"]
    for name, paint, glow in [
        ("haze", "#fbe5df", None),
        ("ridge", "#ae7b8c", None),
        ("far", "#d08d90", None),
        ("sunset", "#ffebac", "#ffed9a"),
        ("field", "#c69b57", None),
    ]:
        world["M"][name] = lambda k=name, p=paint, g=glow: world["mat"](k, p, emit=g)
    world["torii"](0, 0, 0, 1.68)
    box("ridge", "field", (12, 5, 0.68), (0, 0, -0.37), bevel=0.14)
    for j in range(7):
        box(
            "step",
            "step_stone",
            (1.82, 0.61, 0.17),
            (0, 1.9 - j * 0.63, -0.058),
            bevel=0.036,
        )
    for s in (-1, 1):
        x = 1.86 * s
        box("post", "stone", (0.42, 0.42, 0.94), (x, 0.67, 0.42))
        box("light", "amber", (0.4, 0.4, 0.51), (x, 0.67, 1.1))
        world["hip_roof"](
            "cap", "tile", 0.49, 0.49, 0.29, (x, 0.67, 1.37), 0, overhang=0.13
        )
        for i in range(7):
            world["susuki"](
                s * (2.52 + random.uniform(-0.12, 0.38)),
                1.52 - 0.52 * i,
                random.uniform(0.84, 1.18),
            )
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=64, ring_count=32, radius=1.18, location=(-2.5, 31, 5.29)
    )
    bpy.context.object.data.materials.append(world["material"]("sunset"))
    for i in range(9):
        blob(
            "peaks",
            "far",
            4.4,
            (i * 3.1 - 12, -24, random.uniform(-2, 0.1)),
            scale=(1.3, 0.52, 0.86),
            sub=2,
        )
        blob(
            "hills",
            "ridge",
            3,
            (i * 2.42 - 9, -16, random.uniform(-1.9, -0.35)),
            scale=(1.35, 0.55, 1),
            sub=2,
        )
    # Frame the capital under the crossbar, clear of the sun.
    prior = set(scene.objects)
    world["capital"](0, 0)
    for obj in set(scene.objects) - prior:
        obj.location = obj.location * 0.56 + Vector((1.29, 10, -0.49))
        obj.scale *= 0.56
    for depth, h, size in [
        (9, -0.83, 1.47),
        (5, -0.87, 1.14),
        (-3.8, -0.93, 1.09),
        (-6, -1.25, 1.27),
        (-8, -1.51, 1.44),
    ]:
        for i in range(-5, 6):
            r = size * random.uniform(1, 1.67)
            blob(
                "mist",
                "haze",
                r,
                (
                    i * size,
                    -depth + random.uniform(-0.41, 0.41),
                    h + random.uniform(-0.23, 0.19),
                ),
                scale=(1.28, 1, 0.56),
                sub=3,
            )
    for s in (-1, 1):
        blob("mist", "haze", 1.21, (s * 2.04, 3.62, -0.57), scale=(1.34, 1, 0.6), sub=3)
        for i in range(3):
            world["susuki"](s * (1.57 + 0.24 * i), 1.7 + 0.21 * i, 0.41 + 0.085 * i)
    bpy.ops.render.render(write_still=True)
