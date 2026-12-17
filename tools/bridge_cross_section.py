"""Project curved bridge carriageways onto the transverse planes used by the GLB."""
from bisect import bisect_right
from math import hypot


def normal_fraction(stations, offsets, s):
    # Average the tangent over a short wheelbase-scale interval at survey bends.
    def offset_at(v):
        i = max(0, min(len(stations) - 2, bisect_right(stations, v) - 1))
        return offsets[i] + (offsets[i + 1] - offsets[i]) * (v - stations[i]) / (stations[i + 1] - stations[i])

    a, b = s - 1, s + 1
    return (b - a) / hypot(b - a, offset_at(b) - offset_at(a))


def approach_edges(inner, outer, middle, side, lanes, cosine, blend):
    # The cut along the main bridge's transverse axis can lie almost parallel
    # to a curved approach. Project a metre measured across the traffic lane
    # into that cut. Keep the divider clear if the two approaches converge.
    center = (inner + outer) / 2
    measured_width = lanes * 3.6 + .75
    width = abs(outer - inner) * blend + measured_width / cosine * (1 - blend)
    inside = max(side * middle, side * center - width / 2)
    return side * inside, side * (inside + width)


def paired_median(other_axis, station, offset, center, side, cosine):
    # Project to the neighbouring road in the horizontal plane. The point at
    # the same main-span station can be tens of metres further along a bend.
    distance = float("inf")
    for (a, b), (c, d) in zip(other_axis, other_axis[1:]):
        ds, dt = c - a, d - b
        along = max(0, min(1, ((station - a) * ds + (offset - b) * dt) / (ds * ds + dt * dt)))
        distance = min(distance, hypot(a + along * ds - station, b + along * dt - offset))
    return (offset - center) * side * cosine - distance / 2
