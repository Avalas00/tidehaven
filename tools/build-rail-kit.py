"""Blender 4.x: original reusable details for the Enoden-inspired carriage."""
import bpy
from math import pi
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
def mat(name,c,r,m=0):
    a=bpy.data.materials.new(name);a.diffuse_color=(*c,1);a.use_nodes=True
    p=a.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=m
    return a
vinyl=mat('Oxide red upholstery',(.26,.075,.056),.9)
piping=mat('Burgundy piping',(.13,.032,.025),.82)
rubber=mat('Aged rubber',(.036,.029,.026),.83)
metal=mat('Brushed nickel',(.58,.55,.47),.30,.76)
wheel=mat('Blackened cast steel',(.085,.081,.071),.6,.52)
spring=mat('Graphite spring',(.05,.056,.054),.51,.51)
def box(name,xyz,size,bevel,material):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz);o=bpy.context.object;o.name=name;o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('Rounded machined edges','BEVEL');b.width=bevel;b.segments=3
    n=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');n.keep_sharp=True
    o.data.materials.append(material);return o
# The runtime places this kit twice, with opposite X signs. Blender Z is up.
for s in (-1,1):
    for cz,l in ((-5.09,1.26),(0,4.25),(5.02,1.26)):
        z=-cz
        box('Rolled seat cushion',(s*.952,z,1.236),(.414,l,.126),.047,vinyl)
        box('Rounded back upholstery',(s*1.119,z,1.446),(.114,l,.346),.048,vinyl)
        box('Seat piping front',(s*.759,z,1.221),(.015,l-.06,.017),.007,piping)
        box('Seat piping back',(s*1.062,z,1.523),(.014,l-.07,.014),.006,piping)
        for end in (-1,1):
            box('Upholstery stitched end',(s*.953,z+end*(l/2-.026),1.297),(.314,.013,.008),.003,piping)
    for cz in (-4.09,-3.47,3.54,4.16):
        for loc,rad,depth,material in [(s*.82,.244,.161,wheel),(s*.916,.223,.038,metal),(s*.941,.117,.038,wheel),(s*.966,.050,.025,metal)]:
            bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=rad,depth=depth,rotation=(0,pi/2,0),location=(loc,-cz,.437))
            o=bpy.context.object;o.name='Wheel rim / flange';o.data.materials.append(material)
            for q in o.data.polygons:q.use_smooth=len(q.vertices)==4
    for cz in (-3.76,3.85):
        box('Bogie side frame',(s*.885,-cz,.52),(.145,1.12,.18),.025,wheel)
        for e in (-1,1):
            box('Suspension pack',(s*.902,-cz+e*.18,.64),(.135,.112,.165),.022,spring)
# The web build scales neither the kit nor camera; preserve physical origins.
bpy.ops.export_scene.gltf(filepath='dist/km-assets/rail-kit.glb',export_format='GLB',export_apply=True)
