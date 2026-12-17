"""Select the public road and scenery survey around the Lianhua campus.

These bounds include both directions of Lianhua Road and its approaches via
Pingyang, Gumei and Hongmei. The regional OSM extract supplies the geometry.
"""
from shapely.geometry import box


def lianhua_approach():
    return box(-10150, 8550, -8040, 10190)
