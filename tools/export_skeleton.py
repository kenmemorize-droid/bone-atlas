# tools/export_skeleton.py
# Extracts the 206 bones from the Z-Anatomy Blender file and writes one glTF node per bone part.
#
#   blender --background --python tools/export_skeleton.py -- Startup.blend tools/mesh-sources.json skeleton-raw.glb
#   (or, with the `bpy` module from PyPI:  python tools/export_skeleton.py Startup.blend ... )
#
# What it does, per object listed in mesh-sources.json:
#   - evaluates modifiers (subdivision, mirror, the ethmoid's boolean cuts)
#   - bakes the world transform into the vertices (left-side objects in Z-Anatomy are mirrored
#     instances of the right side; baking removes the negative scale)
#   - replaces the Z-Anatomy materials with a single bone material
#   - renames the object to its glTF node name
# Everything else (teeth, cartilages, sinus casts, sesamoids, labels, guide lines) is left out.
import json
import sys

import bpy

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
blend_path, sources_path, out_path = args[-3:]

bpy.ops.wm.open_mainfile(filepath=blend_path, load_ui=False)
sources = json.load(open(sources_path))

src_scene = bpy.context.scene
# Hidden objects are not evaluated, so make sure the bones and the ethmoid's boolean cutters are shown.
for o in bpy.data.collections['1: Skeletal system'].objects:
    o.hide_viewport = False
    o.hide_set(False)
depsgraph = bpy.context.evaluated_depsgraph_get()

bone_mat = bpy.data.materials.new('BoneSurface')
bone_mat.use_nodes = True
bsdf = bone_mat.node_tree.nodes.get('Principled BSDF')
bsdf.inputs['Base Color'].default_value = (0.89, 0.85, 0.76, 1.0)
bsdf.inputs['Roughness'].default_value = 0.6
bsdf.inputs['Metallic'].default_value = 0.0

out_scene = bpy.data.scenes.new('Export')
made = []
for entry in sources:
    src = bpy.data.objects.get(entry['source'])
    if src is None or src.type != 'MESH':
        raise SystemExit(f"Object not found in the Blender file: {entry['source']}")
    mesh = bpy.data.meshes.new_from_object(src.evaluated_get(depsgraph), depsgraph=depsgraph)
    world = src.matrix_world.copy()
    mesh.transform(world)
    if world.determinant() < 0:
        mesh.flip_normals()
    mesh.materials.clear()
    mesh.materials.append(bone_mat)
    for poly in mesh.polygons:
        poly.material_index = 0
    mesh.name = 'geo_' + entry['node']
    made.append((entry['node'], mesh))

# Free the names first: the originals may hold a name a node wants.
for o in list(bpy.data.objects):
    o.name = 'src__' + o.name
for node, mesh in made:
    obj = bpy.data.objects.new(node, mesh)
    assert obj.name == node, (obj.name, node)
    out_scene.collection.objects.link(obj)

bpy.context.window.scene = out_scene
for obj in out_scene.objects:
    obj.select_set(True)

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format='GLB',
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_texcoords=False,
    export_normals=True,
    export_materials='EXPORT',
    export_animations=False,
    export_skins=False,
    export_morph=False,
    export_cameras=False,
    export_lights=False,
    export_extras=False,
)
verts = sum(len(m.vertices) for _, m in made)
tris = sum(sum(len(p.vertices) - 2 for p in m.polygons) for _, m in made)
print(f'Exported {len(made)} objects, {verts} vertices, {tris} triangles -> {out_path}')
