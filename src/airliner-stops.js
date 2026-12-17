// The route planner needs a road for the parked car. The passenger uses the
// selected stand's actual door in the streamed airport layout.
export const apronStops=[
  {id:'pvg-apron-803',name:'浦东机场 · 803 机位（步行出发）',district:'浦东新区 · 客机驾驶',
    airport:'PVG',ref:'803',center:[29210.51,7118.58],arrival:{way:68775196,point:[29108.7,7101.4]}},
  {id:'sha-apron-314',name:'虹桥机场 · 314 机位（步行出发）',district:'上海 · 客机驾驶',
    airport:'SHA',ref:'314',center:[-14785,2462.08],arrival:{way:10689587,point:[-14563.69,3422.69]}},
];
export const apronStop=id=>apronStops.find(s=>s.id===id);
