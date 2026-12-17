import {sizes as west,designs as W} from './west.js';
import {sizes as french,designs as F} from './french.js';
import {sizes as north,designs as N} from './north.js';
import {sizes as lanes,designs as L} from './lilong.js';
import {pose,project} from './network.js';
import {bundSizes,bundEntries,bundIds} from './bund-addresses.js';
import {quayDesigns} from './bund-buildings.js';

export const envelope={...west,...french,...north,...lanes,...bundSizes},designs={...W,...F,...N,...L,...quayDesigns};
// Street address controls the side and orientation. Measured site outlines
// aren't available for most of the properties. Never extend into a junction.
export const addresses=[
 ...bundEntries,
 ['guotai','霞飞路',-3737,690,0,1,'国泰大戏院','迈尔西爱路口的红砖影院，竖排霓虹和层叠的挑檐朝向街角。'],
 ['paramount','愚园路',-5390,47,0,1,'百乐门','愚园路与极司非而路相交处，转角的玻璃灯塔标出舞厅入口。'],
 ['postal','北苏州路',-1499,-2250,0,1,'上海邮政总局','从苏州河北岸仰望四川路桥旁的钟楼，沿街是一排贯通楼层的石柱。'],
 ['greatworld','爱多亚路',-2056,-516,0,-1,'大世界游乐场','敏体尼荫路口的游乐场，街角层层收分的高塔是认路的标记。'],
 ['lyceum','蒲石路',-3839,358,0,1,'兰心大戏院','循蒲石路走到迈尔西爱路，可见砖墙、石拱和剧院门廊。'],
 ['municipal','汉口路',-1383,-1350,0,-1,'公共租界工部局','汉口路、江西路、福州路与河南路之间。按三十年代中期的楼层和转角山花复原。'],
 ['verdun','霞飞路',-2849,276,0,-1,'培文公寓','霞飞路南侧，连续雨篷下开设商店，公寓从街角向上退台。'],
 ['bourgogne','亚尔培路',-3707,1838,-1,0,'步高里','三开间的牌楼标有中法文弄名。下车穿过中间的拱券，可以走进四排石库门之间的总弄。'],
 ['jianye','福履理路',-4651,2313,0,1,'建业里','祁齐路西侧的石库门里弄，当时还在分期营建。可下车步入总弄。'],
 ['waterworks','杨树浦路',2472,-3210,0,-1,'杨树浦水厂','沿江的水厂，大门后方是成排的滤池。步行到江边的引擎间可以看大飞轮。'],
 ['northhall','北四川路',-1587,-3313,-1,0,'上海大戏院','北四川路的虹口影院，沿街门厅设有海报橱窗和售票口。'],
 ['aurore','吕班路',-2714,1256,-1,0,'震旦博物院','吕班路震旦大学校园的博物院，院墙之后是砖石相间的陈列楼。'],
 ['health','静安寺路',-2681,-1094,0,1,'华安大楼','跑马厅北侧的华安保险大楼，入口上方可见钟面和金色穹顶。'],
 ['abattoir','沙泾路',-865,-3404,-1,0,'工部局宰牲场','虹口的钢筋混凝土厂房。留意西立面的几何花窗和中央圆形建筑。'],
 ['dahua','静安寺路',-4169,-484,0,1,'大华公寓','戈登路口附近的现代式公寓，横向浅色窗裙与两端深色砖墙相映。'],
 ['moliere','莫利爱路',-3179,874,0,-1,'孙宋寓所','莫利爱路二十九号，北面临街，南侧庭园朝阳。此时宋庆龄仍住在这里。'],
 ['turbine','杨树浦路',5208,-5168,-1,-1,'杨树浦发电厂','洞庭路以西的江边电站。由杨树浦路厂门向南走，经过值班室、锅炉房，到达运煤码头。']
];
export function frontage(net,q){
 const corner=({guotai:-1,lyceum:-1,paramount:1,postal:1,greatworld:1,verdun:-1})[q.id]||0;
 const a=corner?corner*(q.w/2-4.8):q.id==='turbine'?-16:0;
 const point=k=>({x:q.x+q.a*k-q.b*q.d/2,z:q.z+q.b*k+q.a*q.d/2});
 const offsetX=q.id==='consulate'?-76:q.alley?0:q.id==='guotai'?-47:a+(corner||1)*(corner?19:q.id==='moliere'?4:9);
 const facade=point(a),approach=point(offsetX);
 let {e,d,x,z}=net.nearest(approach.x,approach.z,q.road);
 // Park across from the facade so that the upper storeys stay in frame.
 const sign=Math.sign((x-facade.x)*e.v-(z-facade.z)*e.u)||1;
 const offset=Math.max(1.2,e.w/2-2.1);
 // Stay out of cross traffic when looking towards a corner building.
 for(const delta of [0,3,-3,6,-6,9,-9,13,-13,18,-18,23,-23]){
  const sample=point(offsetX+delta);
  const hit=net.nearest(sample.x,sample.z,q.road);
  const o=pose(hit.e,hit.d,sign,offset);
  const safe=net.streets.at(o.x,o.z).every(other=>other.name===q.road||project(other,o.x,o.z).dist>other.w/2+2.6);
  if(safe){e=hit.e;d=hit.d;break;}
 }
 const entry=bundIds.get(q.id);
 return {label:q.name,desc:q.desc,e,sign,d,facade,name:q.road,site:q,...pose(e,d,sign,offset),
  ...(entry?{number:entry[0],alias:entry[5]}:{})};
}
