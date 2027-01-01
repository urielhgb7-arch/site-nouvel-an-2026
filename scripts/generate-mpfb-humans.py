"""@brief Genere 3 silhouettes humaines realistes (2 adultes + 1 enfant) via MPFB (Blender 5.3) et exporte public/assets/winter-humans.glb."""
import os
import bpy

def main():
    """@brief Point d'entree Blender/MPFB generant et exportant les 3 silhouettes humaines."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    from bl_ext.blender_org.mpfb.services.humanservice import HumanService
    from bl_ext.blender_org.mpfb.services.targetservice import TargetService

    out_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "public", "assets", "winter-humans.glb"))

    specs = [
        ("Human_Adult_A", 0.100, (0.28, 0.14, 0.15, 1.0), {"gender": 1.0, "age": 0.55, "height": 0.62, "weight": 0.54}),
        ("Human_Adult_B", 0.096, (0.14, 0.21, 0.29, 1.0), {"gender": 0.0, "age": 0.50, "height": 0.52, "weight": 0.46}),
        ("Human_Child",   0.068, (0.44, 0.28, 0.18, 1.0), {"gender": 0.5, "age": 0.10, "height": 0.42, "weight": 0.48}),
    ]

    exported = []
    for name, sc, col, overrides in specs:
        macro = TargetService.get_default_macro_info_dict()
        macro.update(overrides)
        obj = HumanService.create_human(
            mask_helpers=True,
            detailed_helpers=False,
            extra_vertex_groups=False,
            feet_on_ground=True,
            scale=sc,
            macro_detail_dict=macro,
        )
        obj.name = name
        # Bake les shape keys (morphs age/genre/taille) puis applique les modifiers et decime pour WebGL
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        if obj.data.shape_keys:
            bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
        for mod in list(obj.modifiers):
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception:
                pass
        dec = obj.modifiers.new("Decimate_Web", 'DECIMATE')
        dec.ratio = 0.24
        bpy.ops.object.modifier_apply(modifier=dec.name)
        # Ancre les pieds strictement a Z = 0
        min_z = min((obj.matrix_world @ v.co).z for v in obj.data.vertices)
        obj.location.z -= min_z
        bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
        bpy.ops.object.shade_smooth()

        mat = bpy.data.materials.new(name + "_Mat")
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = col
            bsdf.inputs["Roughness"].default_value = 0.86
        obj.data.materials.clear()
        obj.data.materials.append(mat)
        exported.append(obj)

    bpy.ops.object.select_all(action='DESELECT')
    for o in exported:
        o.select_set(True)
    bpy.context.view_layer.objects.active = exported[0]
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        use_selection=True,
        export_format='GLB',
        export_yup=True,
    )
    print(f"EXPORTED {out_path} ({os.path.getsize(out_path)} bytes)")

if __name__ == "__main__":
    main()
