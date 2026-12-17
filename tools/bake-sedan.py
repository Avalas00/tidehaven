"""Bake the actual legacy sedan mesh to Canvas fallback angles."""
import bpy, sys, json, math
from pathlib import Path
from mathutils import Vector
src=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/tidehaven-sedan.json'
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
for item in json.loads(Path(src).read_text()):
    m=bpy.data.materials.new('Paint');m.use_nodes=True
    p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*item['rgb'],1)
    p.inputs['Roughness'].default_value=item['rough'];p.inputs['Metallic'].default_value=item['metal']
    geo=bpy.data.meshes.new('Body');geo.from_pydata(item['points'],[],item['faces']);geo.update()
    for pp in geo.polygons:pp.use_smooth=True
    o=bpy.data.objects.new('Sedan',geo);s.collection.objects.link(o);o.data.materials.append(m)
s.world=bpy.data.worlds.new('Soft sky')
s.world.use_nodes=True
w=s.world.node_tree.nodes['Background'];w.inputs[0].default_value=(.71,.78,.87,1);w.inputs[1].default_value=.65
s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.use_denoising=False;s.cycles.max_bounces=3
s.render.film_transparent=True;s.render.resolution_x=648;s.render.resolution_y=279;s.render.resolution_percentage=100
s.render.image_settings.file_format='WEBP';s.render.image_settings.color_mode='RGBA';s.render.image_settings.quality=90
bpy.ops.object.light_add(type='SUN')
sun=bpy.context.object;sun.data.energy=2.63;sun.data.angle=.22
sun.rotation_euler=Vector((.34,.24,-.89)).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=5.13;s.camera=cam
a=Vector((0,0,.76))
for i in range(8):
    t=math.tau*i/8
    cam.location=a+Vector((math.sin(t),-math.cos(t),.091))*8
    cam.rotation_euler=(a-cam.location).to_track_quat('-Z','Y').to_euler()
    s.render.filepath=str(Path('dist/street-kit',f'sedan{i}.webp').resolve())
    bpy.ops.render.render(write_still=True)
