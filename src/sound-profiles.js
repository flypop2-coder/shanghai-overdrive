// Mixer settings are sound-design values. RPM limits live in the powertrain.
// The two cutoff frequencies describe a shut and an open throttle, in Hz.
// bodyHz sets the low exhaust emphasis. upperTrimDb tames unusually exposed
// upper partials in the high-RPM loop mix; other road cars use a 6 dB shelf.
// These are acoustic response envelopes, not boost-pressure telemetry. RPM
// marks for flow onset/full load, seconds of inertia and Hz of broadband
// duct resonance are mix settings. Chiron's second pair opens near 3800 rpm.
const induction = {
  sf90:   { flowRpm:[1200,3500], rise:.17, coast:.32, shiftHold:.89, flowHz:2050, flowGain:.17, reliefGain:.24, release:.105 },
  jesko:  { flowRpm:[1250,3650], rise:.13, coast:.45, shiftHold:.97, flowHz:1810, flowGain:.26, reliefGain:.35, release:.135 },
  f488:   { flowRpm:[1350,3350], rise:.205,coast:.31, shiftHold:.85, flowHz:1710, flowGain:.18, reliefGain:.23, release:.11 },
  senna:  { flowRpm:[1450,4100], rise:.19, coast:.36, shiftHold:.92, flowHz:2010, flowGain:.17, reliefGain:.31, release:.125 },
  p1:     { flowRpm:[1600,4400], rise:.34, coast:.53, shiftHold:.86, flowHz:1580, flowGain:.31, reliefGain:.39, reliefHz:1000, release:.18 },
  veyron: { flowRpm:[1150,3300], rise:.29, coast:.49, shiftHold:.86, flowHz:1310, flowGain:.38, reliefGain:.45, release:.205 },
  chiron: { flowRpm:[1050,2600], rise:.24, coast:.51, shiftHold:.93, flowHz:1630, flowGain:.34, reliefGain:.37, release:.165, secondPairRpm:3800 },
};

// Effective acoustic settings inferred from acceleration and lift recordings,
// not physical valve positions. The RPM window opens the loaded exhaust.
// Mode is a broad pipe resonance (Hz, dB), edge is the band of turbulent
// flow (Hz, RMS before the manifold). Chamber specifies the center and
// strength of the lower gas resonance. Decay is release time in seconds.
const pipes = {
  sf90:      { ramp:[3200,6500], mode:[1590,3.2], chamber:[155,.033], edge:[3300,.107], decay:.087 },
  jesko:     { ramp:[2650,5550], mode:[1020,3.7], chamber:[126,.030], edge:[2390,.054], decay:.076 },
  '812':     { ramp:[2850,6700], mode:[ 815,4.6], chamber:[135,.040], edge:[2900,.045], decay:.142 },
  revuelto:  { ramp:[3800,7950], mode:[1360,3.8], chamber:[117,.049], edge:[3890,.093], decay:.129, idleMix:{pulse:.13, trim:.44} },
  f488:      { ramp:[2400,5100], mode:[ 610,1.9], chamber:[157,.032], edge:[2560,.068], decay:.154 },
  laferrari: { ramp:[2950,6750], mode:[ 785,2.8], chamber:[173,.037], edge:[3320,.058], decay:.087, idleMix:{pulse:.115, trim:.31} },
  senna:     { ramp:[4950,6300], mode:[ 885,4.0], chamber:[168,.021], edge:[2430,.043], decay:.066 },
  p918:      { ramp:[3450,7600], mode:[1170,3.6], chamber:[128,.050], edge:[3180,.060], decay:.081 },
  p1:        { ramp:[3000,6250], mode:[ 285,2.2], chamber:[108,.031], edge:[1940,.057], decay:.178 },
  veyron:    { ramp:[1800,4250], mode:[ 138,2.1], chamber:[ 86,.049], edge:[1320,.035], decay:.210 },
  chiron:    { ramp:[3400,4350], mode:[ 210,5.7], chamber:[119,.034], edge:[2490,.060], decay:.151 },
  zonda:     { ramp:[3350,6350], mode:[2100,4.1], chamber:[169,.044], edge:[4110,.076], decay:.062 },
  gt3:       { ramp:[4400,7850], mode:[ 830,4.4], chamber:[112,.049], edge:[2920,.039], decay:.097 },
};

// Relative pressure in the two-bank exhaust at 1/2, 1, 3/2 and 2 times the
// firing frequency. Blend from lowPulse to pulse as the pipe opens.
// Leave space for the strong orders already present in each car's recordings.
export const exhaustProfiles = {
  sf90:      { pipe: pipes.sf90, lowPulse: [.51, .73, .36, .55], pulse: [.43, .72, .33, .37], bodyHz: 310, upperTrimDb: 4.5, trebleHz: 2020, cutoff: [1700, 7600], intakeHz: 1420, intakeGain: 0.48, cabinIntake: 2.15, cut: 0.82, induction: induction.sf90, report: 0.66, hotShift: true, axleMotor: true },
  jesko:     { pipe: pipes.jesko, lowPulse: [.68, .84, .54, .49], pulse: [.37, 1.14, .39, .72], bodyHz: 285, cutoff: [1860, 8100], intakeHz:  930, intakeGain: 0.38, cut: 0.53, induction: induction.jesko, report: 0.38 },
  '812':     { pipe: pipes['812'], lowPulse: [.86, .45, .64, .72], pulse: [.52, .96, .67, 1.00], bodyHz: 300, upperTrimDb: 4, cutoff: [2050, 9600], intakeOrder: 9, intakeGain: 0.20, coastGain: 0.73, cut: 0.77, report: 0.12 },
  revuelto:  { pipe: pipes.revuelto, lowPulse: [.66, .65, .75, .64], pulse: [.30, 1.03, .35, .22], bodyHz: 228, upperTrimDb: 2.6, trebleHz: 2020, trebleDb: -4.9, cutoff: [2240, 9800], intakeHz: 1380, intakeGain: 0.48, cut: 0.78, report: 0.46, axleMotor: true },
  f488:      { pipe: pipes.f488, lowPulse: [.70, 1.29, .42, .24], pulse: [.38, 1.12, .28, .72], bodyHz: 315, upperTrimDb: 3.4, cutoff: [1500, 6800], intakeHz: 1050, intakeGain: 0.31, cut: 0.76, induction: induction.f488, report: 0.29 },
  laferrari: { pipe: pipes.laferrari, lowPulse: [.51, 1.08, .62, .45], pulse: [.37, 1.25, .71, 1.03], bodyHz: 207, trebleHz: 2450, upperTrimDb: 5.5, cutoff: [2310, 9900], intakeOrder: 12, intakeGain: 0.57, cut: 0.81, report: 0.34 },
  senna:     { pipe: pipes.senna, lowPulse: [.52, 1.20, .24, .46], pulse: [.23, .71, .19, 1.18], bodyHz: 300, upperTrimDb: 8, trebleDb: -8, cutoff: [1280, 7800], intakeHz: 1390, intakeGain: 0.51, cabinIntake: 1.75, cut: 0.86, induction: induction.senna, report: 0.58 },
  p918:      { pipe: pipes.p918, lowPulse: [.55, .71, .56, .84], pulse: [.43, 1.04, .65, .56], bodyHz: 285, upperTrimDb: 3.5, cutoff: [2100, 10000], intakeHz: 1850, intakeGain: 0.37, cut: 0.74, report: 0.23, axleMotor: true },
  p1:        { pipe: pipes.p1, lowPulse: [.54, 1.40, .42, .21], pulse: [.39, 1.12, .25, .31], bodyHz: 285, upperTrimDb: 7, cutoff: [1300, 6600], intakeHz:  865, intakeGain: 0.54, cut: 0.72, induction: induction.p1, report: 0.43 },
  veyron:    { pipe: pipes.veyron, lowPulse: [.22, 1.18, .42, .32], pulse: [1.14, .80, .48, .26], bodyHz: 235, sourceGain: .90, trebleDb: -4.0, cutoff: [ 930, 5150], intakeHz:  670, intakeGain: 0.30, cut: 0.55, induction: induction.veyron, report: 0.12 },
  chiron:    { pipe: pipes.chiron, lowPulse: [.42, .83, .59, .45], pulse: [.54, 1.02, .24, .53], bodyHz: 250, upperTrimDb: 4.5, cutoff: [1080, 6250], intakeHz:  820, intakeGain: 0.34, cut: 0.68, induction: induction.chiron, report: 0.18 },
  zonda:     { pipe: pipes.zonda, lowPulse: [.65, .82, .64, .93], pulse: [.31, .66, .64, 1.14], bodyHz: 305, trebleHz: 2900, trebleDb: -7, upperTrimDb: 5, cutoff: [1600, 8550], intakeOrder: 9, intakeGain: 0.33, coastGain: 0.76, cut: 0.88, report: 0.31 },
  gt3:       { pipe: pipes.gt3, lowPulse: [.49, 1.26, .31, .49], pulse: [.27, .83, .23, .41], bodyHz: 305, upperTrimDb: 5.5, trebleHz: 2100, trebleDb: -8, cutoff: [1760, 8600], intakeHz: 1330, intakeGain: 0.59, intakeAttack: .65, cut: 0.86, report: 0.42 },
  zx820rr:   { sourceGain: .70, cutoff: [1350, 7100], valveRpm: [4400, 9500], intakeOrder: 7.5, intakeGain: .31, coastGain: .83, cut: .70, report: 0 },
};

// These effective acoustic orders describe the game mix, not motor pole counts.
// A hub motor is tied to wheel speed. A traction motor runs through reduction.
export const motorProfiles = {
  yadea:    { sourceGain: .060, order: 24, harmonics: [1, .15, .035], drive: .081, regen: .018, rolling: .042 },
  ninebot:  { sourceGain: .060, order: 23, harmonics: [1, .09, .045], drive: .066, regen: .030, rolling: .038 },
  su7:      { order: 1.65,  harmonics: [1, .09, .045, .02], mesh: 2.1, drive: .115, regen: .073, rolling: .068, front: 3.1 },
  visiongt: { order: 3,  harmonics: [1, .35, .16, .07], mesh: 2.5, drive: .145, regen: .092, rolling: .055, front: 4.5 },
};

// At the emitter, ahead of propagation and reflections. The same trim is
// applied to the garage audition and to the whole vehicle on the road.
export function vehicleSourceGain(id) {
  return (motorProfiles[id] ?? exhaustProfiles[id])?.sourceGain ?? 1;
}
