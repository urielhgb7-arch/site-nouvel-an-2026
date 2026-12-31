"""@file build_infinity_stones_glb.py
@brief Sculpte sous Blender 5.3 les 6 Pierres d'Infini facettees taille emeraude/diamant
       (d'apres le concept art Nano Banana) et exporte public/assets/infinity-stones.glb.
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
PUBLIC_ASSETS = os.path.join(ROOT_DIR, "public", "assets")

STONE_SPECS = [
    ("Stone_Space", (-1.55, 0.0, 0.18), (0.16, 0.60, 1.00, 1.0)),
    ("Stone_Power", (-0.95, 0.0, -0.34), (0.66, 0.27, 1.00, 1.0)),
    ("Stone_Reality", (-0.34, 0.0, 0.34), (1.00, 0.18, 0.30, 1.0)),
    ("Stone_Time", (0.34, 0.0, -0.34), (0.11, 0.94, 0.42, 1.0)),
    ("Stone_Mind", (0.95, 0.0, 0.34), (1.00, 0.82, 0.18, 1.0)),
    ("Stone_Soul", (1.55, 0.0, -0.18), (1.00, 0.48, 0.11, 1.0)),
]


def create_emerald_crystal_mesh(name, height=0.42, width=0.26, depth=0.18):
    """@brief Cree un cristal taille emeraude multi-facettes nettes via bmesh."""
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm = bmesh.new()

    rings = [
        (-height * 0.50, 0.18, 0.18),
        (-height * 0.32, 0.82, 0.78),
        (0.0, 1.00, 1.00),
        (height * 0.32, 0.82, 0.78),
        (height * 0.50, 0.18, 0.18),
    ]
    sides = 8
    ring_verts = []
    for z, sw, sd in rings:
        verts = []
        for s in range(sides):
            ang = (s / sides) * math.pi * 2.0 + math.pi / sides
            x = math.cos(ang) * (width * 0.5) * sw
            y = math.sin(ang) * (depth * 0.5) * sd
            verts.append(bm.verts.new((x, y, z)))
        ring_verts.append(verts)

    for r in range(len(ring_verts) - 1):
        a = ring_verts[r]
        b = ring_verts[r + 1]
        for s in range(sides):
            sn = (s + 1) % sides
            bm.faces.new((a[s], a[sn], b[sn], b[s]))

    bm.faces.new(list(reversed(ring_verts[0])))
    bm.faces.new(ring_verts[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = False
    return mesh


def build_all():
    """@brief Construit et exporte les 6 Pierres d'Infini facettees au format GLB."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(PUBLIC_ASSETS, exist_ok=True)
    col = bpy.data.collections.new("Infinity_Stones")
    bpy.context.scene.collection.children.link(col)

    for name, loc, rgba in STONE_SPECS:
        mesh = create_emerald_crystal_mesh(name)
        obj = bpy.data.objects.new(name, mesh)
        obj.location = Vector(loc)
        mat = bpy.data.materials.new(name + "_Mat")
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = 0.08
        bsdf.inputs["Metallic"].default_value = 0.15
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = rgba
            bsdf.inputs["Emission Strength"].default_value = 2.4
        obj.data.materials.append(mat)
        col.objects.link(obj)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in col.objects:
        obj.select_set(True)

    out_path = os.path.join(PUBLIC_ASSETS, "infinity-stones.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED_STONES={out_path} SIZE={os.path.getsize(out_path)}")


if __name__ == "__main__":
    build_all()
