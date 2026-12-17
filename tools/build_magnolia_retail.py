"""Derive the street-facing splines from the same envelopes as the GLB."""
from pathlib import Path
import json
from sinar_mas_plaza_model import smooth,tower_profiles

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'dist/assets/shanghai/hongkou/sinar-mas-plaza.json'
OUT = ROOT / 'tools/surveys/magnolia-fronts.json'


def run():
    buildings = json.loads(SITE.read_bytes())['buildings']
    def part(i,start,end):
        ring = buildings[i]['ring']
        pts=smooth([ring[j % len(ring)] for j in range(start-1,end+2)], 2.25, 2)
        return [[round(x,4),round(z,4)] for x,z in pts[3:-3]]
    profile,_=tower_profiles(buildings[0])
    office=profile(.16)[0]
    rows = {
        'office': [[round(x,4),round(z,4)] for x,z in office+[office[0]]],
        'west': part(3,1,19),
        'waterfront': part(3,18,26),
        'hotel': part(3,25,31),
        'hotelCourt': part(3,29,52),
        'annex': [[round(x,4),round(z,4)] for x,z in smooth(buildings[5]['ring'],2.25,2)],
        'hotelBase': [[round(x,4),round(z,4)] for x,z in smooth(buildings[1]['ring'],3,1)],
        'east': part(2,0,20),
        'playground': [[round(x,4),round(z,4)] for x,z in smooth(buildings[8]['ring'],2.25,2)],
        'deck': part(7,2,13),
    }
    OUT.write_text(json.dumps(rows,separators=(',',':'))+'\n')


if __name__ == '__main__':
    run()
