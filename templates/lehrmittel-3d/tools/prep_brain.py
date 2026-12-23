"""Blender (bpy) workshop step: turns the anatomical GLB into a painted teaching model.
Groups the gyri by lobe, joins them, bakes ambient occlusion into vertex colours (dark glaze in the folds), exports a small GLB."""
import bpy, sys, time, numpy as np
from mathutils import Vector, Matrix
src, dst = sys.argv[-2:]
t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
SC = bpy.context.scene
def g(name):
    n = name.replace('Allen_', '')
    has = lambda *k: any(x in n for x in k)
    if has('white_matter_of_fore'): return 'white'
    if has('white_matter_of_hind'): return 'whiteH'
    if has('corpus_callosum', 'fornix', 'anterior_commissure'): return 'callosum'
    if has('thalam', 'nuclear', 'nucleus', 'nuclei', 'HTH', 'geniculate', 'habenul', 'pineal', 'reuniens', 'zona', 'pretectal', 'central_canal'): return 'deep'
    if has('cerebell') and not has('peduncle'): return 'cerebellum'
    if has('pons', 'pontine', 'medulla', 'midbrain', 'peduncle', 'collicul', 'olive', 'aqueduct', 'nigra'): return 'stem'
    if has('ventricle'): return None
    if has('optic', 'olfactory_bulb', 'olfactory_tract'): return 'nerve'
    if has('caudate', 'putamen', 'globus', 'claustrum', 'amygd', 'hippocamp', 'accumbens', 'stria', 'septal', 'basal') and not has('gyrus'): return 'deep'
    if has('precentral'): return 'motor'
    if has('postcentral'): return 'sensory'
    if has('occipital', 'cuneus', 'lingual') and not has('precuneus', 'occipitotemporal_fusiform_gyrus_temporal'): return 'occipital'
    if has('parietal', 'angular', 'supramarginal', 'precuneus', 'paracentral'): return 'parietal'
    if has('temporal', 'fusiform', 'planum', 'Heschl', 'parahippo', 'perirhinal', 'piriform', 'ambiens'): return 'temporal'
    if has('cingul', 'isthmus', 'subcallosal'): return 'limbic'
    if has('insula'): return 'insula'
    return 'frontal'
groups = {}
for o in list(bpy.data.objects):
    if o.type != 'MESH':
        continue
    base = o.name.split('.')[0]
    k = g(base)
    if not k: bpy.data.objects.remove(o); continue
    o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    side = 'R' if base.endswith('_R') else 'L'
    groups.setdefault((k, side), []).append(o)
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o)
C = Vector((0, .0012, .8296)); S = 10.0            # 1 unit = 10 cm, centred
out = []
for (k, side), obs in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = f'{k}_{side}'; o.data.name = o.name
    o.data.transform(Matrix.Scale(S, 4) @ Matrix.Translation(-C))
    for p in o.data.polygons: p.use_smooth = True
    if hasattr(o.data, 'materials'): o.data.materials.clear()
    out.append(o)
print('groups', [(o.name, len(o.data.polygons)) for o in out], round(time.time() - t0, 1))
# weld + light smoothing so that the scan steps vanish
for o in out:
    m = o.modifiers.new('w', 'WELD'); m.merge_threshold = .0008
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2
    if o.name.startswith('white'): m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .4
    bpy.context.view_layer.objects.active = o
    for q in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=q.name)
# bake AO per vertex with Cycles
SC.render.engine = 'CYCLES'; SC.cycles.device = 'CPU'; SC.cycles.samples = 48; SC.render.threads_mode = 'FIXED'; SC.render.threads = 2
w = bpy.data.worlds.new('w'); SC.world = w; w.light_settings.distance = 1.1
SC.render.bake.target = 'VERTEX_COLORS'
for o in out:
    a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a
    m = bpy.data.materials.new(o.name); m.use_nodes = True; o.data.materials.append(m)
    # inside faces of closed neighbours must not black out the seams: only the outer hull of the same half occludes
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for q in out: q.hide_render = not (q.name[-1] == o.name[-1])
    bpy.ops.object.bake(type='AO')
for q in out: q.hide_render = False
print('AO done', round(time.time() - t0, 1), [(o.name, round(float(np.mean([c.color[0] for c in list(o.data.color_attributes['Col'].data)[::50]])), 2)) for o in out])
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_yup=True, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_materials='EXPORT', export_normals=True, export_texcoords=False, export_apply=False)
bpy.ops.wm.save_as_mainfile(filepath=dst.replace('.glb', '.blend').replace('anim/assets', 'assets'))
print('exported', round(time.time() - t0, 1))
