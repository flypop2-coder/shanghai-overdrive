import {bankAxis as axis} from './fucheng-axis.js';

// Way chainages use the fitted lanes. The two directions diverge around
// the bus terminal and meet along a painted line east of Yincheng.
const west=axis(961322851),east=axis(961322853),north=axis(10639415),south=axis(164957801);
const out=axis(1255166880),back=axis(12655537),up=axis(47283775),down=axis(47283776);
export const northApron=s=>6.34-.022*s;
export const southApron=s=>7.88+.031*s+Math.max(0,s-48)*.27;
const a=west.at(22,northApron(22)),b=east.at(62,southApron(62));
export const ferryKerbs={a,b};
export const dongchangCrossing={
  way:961322852,station:4,
  boundary:[a,[388.6,-743.16],[389.7,-746.25],[389.21,-750.2],[387.41,-756.47],
    south.at(180,8.27),north.at(27,7.6),[415.82,-764.41],[418.13,-761.9],
    [422.83,-759.97],[429.67,-760.23],back.at(236,7.53),out.at(34,7.83),
    [446.26,-738.1],[443.82,-736.46],[441.83,-733.23],[440.72,-729.66],
    [440.95,-725.23],[442.58,-721.03],up.at(21,6.98),down.at(41,8.4),
    [421.23,-704.86],[417.08,-707.67],[412.05,-708.53],[405.15,-708.19],
    [400.31,-706.29],b],
  crossings:[
    [[390.38,-754.95],[416.3,-761.95],5.91],
    [[431.19,-759.26],[441.52,-735.62],5.35],
    [[421.46,-708.73],[442.85,-720.22],5.29],
    [[387.39,-742.33],[406.42,-710.08],5.33],
  ],
};
// At the eastern end Dongtai is a T. The surface lanes wrap the flower
// bed immediately above the west end of the Renmin tunnel ramps.
export const portalGarden=[[695.08,-817.71],[698.73,-818.62],[703.45,-801.95],
  [700.17,-800.28],[696.26,-800.45],[693.14,-801.66],[690.95,-804.81],
  [690.21,-809.73],[691.52,-814.12]];
export const dongtaiCrossing={
  way:1298040496,station:7,
  boundary:[back.at(48,7.32),[647.76,-806.15],[652.1,-809.83],[655.47,-814.39],
    [658.2,-820.82],[658.43,-826.02],[655.55,-838.05],[679.76,-844.36],
    [682.39,-835.42],[685.2,-832.9],[689.13,-831.31],[695.27,-831.65],
    [705.95,-835.92],[710.47,-820.52],portalGarden[1],portalGarden[0],
    ...portalGarden.slice(2).reverse(),[710.59,-800.09],[713.83,-790.68],[694.7,-784.95],
    [685.63,-783.16],[675.58,-781.26],[669.26,-783.12],out.at(223,7.52)],
  crossings:[
    [[651.76,-805.64],[659.89,-784.04],5.31],
    [[658.56,-826.70],[682.63,-834.28],4.85],
    [[691.84,-830.89],[695.29,-819.01],4.16],
    [[700.77,-798.39],[704.05,-787.89],4.22],
  ],
};
// One consistent swept surface on the two eastern approaches and the
// bus turning strip. The central paint ends at each pedestrian crossing.
export const dongchangLine=[[439.43,-747.14],[455,-750.33],[483.1,-756.53],
  [532.7,-767.81],[605,-783.46],[633.8,-791.76],[649.43,-795.81]];
export const eastPavement={
  way:1255166880,station:106,
  boundary:[...[243,235,219,200,149,137,112,87,57,40].map(s=>back.at(s,7.73)),
    ...[228,216,202,176,155,121,114,81,57,39,26].map(s=>out.at(s,7.42))],
  crossings:[],
};
export const pumingPavement={
  way:47283776,station:43,
  boundary:[down.at(35,8.52),down.at(41,8.4),down.at(48,6.1),
    [446.21,-685.33],axis(1126659001).at(5,7),axis(1126659001).at(5,-7),
    up.at(1.17,7.07),up.at(up.knots[1],7.07),up.at(up.knots[2],7.07),up.at(25,7.07)],
  crossings:[],
};
export const dockMasts={
  1126658976:7.77,1192341097:14.81,961322853:14.9,
  164957801:9.11,47283775:7.82,12655537:8.74,1255166880:8.5,
  961323188:6.3,1255166896:7.25,
};
