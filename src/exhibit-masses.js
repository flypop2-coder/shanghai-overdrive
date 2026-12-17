// Mass on the garage deck, in kg, without people. Use the represented model
// year and trim. DIN masses include operational fluids and 90% fuel.
const massesKg = {
  // Auto Motor und Sport, SF90 XX Stradale instrumented test, "Leergewicht Testwagen".
  // https://www.auto-motor-und-sport.de/test/ferrari-sf90-xx-stradale-v1/technische-daten/
  sf90: 1755,
  // Koenigsegg's Attack curb figure. The same sheet gives 1320 kg dry.
  // https://www.koenigsegg.com/technical-specifications-jesko-attack
  jesko: 1420,
  // Ferrari 812 Superfast and 488 GTB launch specifications, kerb mass.
  // https://www.altayermotors.com/ferrari/news-events/ferrari-812-superfast-in-the-uae/
  // https://nmpro.net/uploadImages/GalleryDocs/Doc5936.pdf#page=13
  '812': 1630,
  f488: 1475,
  // Instrumented tests with fuel. Revuelto 4290 lb; LaFerrari 3495 lb.
  // https://www.caranddriver.com/reviews/a63738645/2024-lamborghini-revuelto-test/
  // https://www.motortrend.com/reviews/ferrari-laferrari-first-test
  revuelto: 1946,
  laferrari: 1585,
  // The modeled Italian G5 is the single-battery base variant (running order).
  // https://www.yadea.it/g5/
  yadea: 75,
  // Segway C80 user manual, vehicle net weight. ZXMOTO standard 820RR curb mass.
  // https://store.segway.com/media/wysiwyg/warranty/C80-user-manual-final-version.pdf#page=12
  // https://global.zxmoto.com/index.php?c=show&id=65
  ninebot: 55,
  zx820rr: 193,
  // C-NCAP, tested 2024 SU7 Max, 整备质量.
  // https://www.c-ncap.org.cn/evaluation/dd1ed8cc231d34f7265e089fd4d5aceb
  su7: 2205,
  // Design assumption for the full-size electric concept. Xiaomi does not
  // publish a curb mass for the exhibition model in the VGT specification.
  // https://www.xiaomiauto.com/global/xiaomivgt
  visiongt: 1950,
  // McLaren Senna and P1 technical specifications, DIN kerb mass.
  // https://asset.moto.it/pricelist/auto/0b9a80156b709210e015540cd351bf71/scheda-tecnica-2019.pdf
  // https://cars.mclaren.com/us_en/legacy/mclaren-p1
  senna: 1309,
  p1: 1490,
  // Porsche 918 brochure (standard wheels) and 992 GT3 RS technical data, DIN.
  // https://autocatalogarchive.com/wp-content/uploads/2019/10/Porsche-918-Spyder-2013-INT.pdf#page=42
  // https://newsroom.porsche.com/dam/jcr%3A1d390f77-93c3-49c0-89c7-634f5f02b26a/S22_3515_en.pdf
  p918: 1675,
  gt3: 1450,
  // Bugatti technical specifications, Vitesse curb and Chiron DIN.
  // https://www.zercustoms.com/pdf/Bugatti-Veyron-Vitesse-Specifications.pdf
  // https://bugatti-newsroom.imgix.net/66703700d9bf8f4b7ce9211c/211122_BU_Chiron%20ENG.pdf
  veyron: 1990,
  chiron: 1995,
  // Pagani lists 1070 kg dry in the technical data and calls this same
  // figure curb mass in its 2025 Monterey release. Use the published figure.
  // https://www.pagani.com/it/zonda-revolucion/
  // https://www.pagani.com/press/monterey-car-week-2025/
  zonda: 1070,
  // Empty aircraft in the 5.172 m / 840 kg MTOW configuration modeled here.
  // https://epaper.tianjinwe.com/tjrb/resfile/2024-06-21/03/03.pdf
  'xpeng-x2': 680,
  // Game estimate for the occupied suit on the turntable.
  'iron-man': 190,
};

export function exhibitMassKg(id) {
  return Object.hasOwn(massesKg, id) ? massesKg[id] : 1500;
}
