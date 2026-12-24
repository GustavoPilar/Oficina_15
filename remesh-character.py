"""Blender helper: fuse enclosed garment and skin shells, then simplify."""
import bpy,json,sys
from pathlib import Path
p=Path(sys.argv[sys.argv.index('--')+1]);src=json.loads(p.read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
result={}
for name,g in src.items():
    me=bpy.data.meshes.new(name);me.from_pydata(g['p'],[],g['f']);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);bpy.context.view_layer.objects.active=ob;ob.select_set(True)
    mod=ob.modifiers.new('Fusion anatomica','REMESH');mod.mode='VOXEL';mod.voxel_size=g['voxel'];mod.use_smooth_shade=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=ob.modifiers.new('Relaxamento de superficie','SMOOTH');mod.factor=.55;mod.iterations=3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    me=ob.data
    if len(me.vertices)>g['budget']:
        mod=ob.modifiers.new('Otimização móvel','DECIMATE');mod.ratio=g['budget']/len(me.vertices);bpy.ops.object.modifier_apply(modifier=mod.name)
    me=ob.data;me.calc_loop_triangles()
    result[name]={'p':[list(v.co) for v in me.vertices],'f':[list(t.vertices) for t in me.loop_triangles]}
    bpy.data.objects.remove(ob,do_unlink=True)
p.with_suffix('.out.json').write_text(json.dumps(result,separators=(',',':')))
