import { target } from './engine-voice.js';

// ISO 9613-1 attenuation in dB per metre. Relative humidity is entered in
// percent, air pressure in kPa, and pure-tone frequency in Hz.
export function atmosphere(temperatureC, humidityPercent, pressureKPa) {
  const kelvin = temperatureC + 273.15, temperature = kelvin / 293.15;
  const pressure = pressureKPa / 101.325;
  const water = humidityPercent * 10 ** (-6.8346 * (273.16/kelvin)**1.261 + 4.6151) / pressure;
  const oxygenHz = pressure * (24 + 40400*water*(.02+water)/(.391+water));
  const nitrogenHz = pressure / Math.sqrt(temperature) *
    (9 + 280*water*Math.exp(-4.17*(temperature**(-1/3)-1)));
  const thermal = 8.686 * temperature**-2.5;
  const classical = 8.686 * 1.84e-11 * Math.sqrt(temperature) / pressure;
  const oxygen = thermal * .01275 * Math.exp(-2239.1/kelvin);
  const nitrogen = thermal * .1068 * Math.exp(-3352/kelvin);
  return {
    nitrogenHz, nitrogenPlateau: nitrogen * nitrogenHz,
    lossAt(frequency) {
      const f2 = frequency*frequency;
      return f2 * (classical + oxygen/(oxygenHz+f2/oxygenHz) + nitrogen/(nitrogenHz+f2/nitrogenHz));
    },
  };
}

// Fixed near-sea-level race atmosphere, consistent with the 343 m/s travel model.
export const raceAtmosphere = atmosphere(20, 70, 101.325);
const tables = new Map(), stages = 4;

function settingsTable(sampleRate) {
  if (tables.has(sampleRate)) return tables.get(sampleRate);
  const hi = Math.min(8000,sampleRate*.35), lo = hi/2;
  const xHi = Math.tan(Math.PI*hi/sampleRate)**2, xLo = Math.tan(Math.PI*lo/sampleRate)**2;
  const hiPerMetre = Math.max(0,raceAtmosphere.lossAt(hi)-raceAtmosphere.nitrogenPlateau);
  const loPerMetre = Math.max(0,raceAtmosphere.lossAt(lo)-raceAtmosphere.nitrogenPlateau);
  const dbScale = Math.LN10 / (10*stages);
  // One-metre bins introduce less than 0.04 dB error at 8 kHz. Coefficients
  // are shared by all cars and echoes; no curve fitting runs in the game loop.
  const table = Array.from({length: 2001}, (_, metres) => {
    const high = Math.expm1(dbScale*hiPerMetre*metres), low = Math.expm1(dbScale*loPerMetre*metres);
    if (!high) return {frequency:sampleRate/2, qDb:-6.0206};
    // A biquad's inverse squared magnitude is 1 + u*x + v*x², where
    // x = tan(pi*f/fs)². Fit at 4 and 8 kHz (scaled on low-rate devices).
    const fit = (high/xHi - low/xLo)/(xHi-xLo);
    const minV = (Math.expm1(.5*Math.log1p(high))/xHi)**2;
    const v = Math.max(minV,Math.min(high/(xHi*xHi),fit));
    const u = Math.max(0,high/xHi-v*xHi);
    // Q between 0.5 and 1/sqrt(2) keeps every stage monotone. The Web Audio
    // lowpass parameter expects Q in dB, unlike its peaking filter.
    return {frequency:sampleRate/Math.PI*Math.atan(v**-.25), qDb:-10*Math.log10(2+u/Math.sqrt(v))};
  });
  tables.set(sampleRate,table);
  return table;
}

export class AirAbsorption {
  constructor(ctx, output) {
    this.table = settingsTable(ctx.sampleRate);
    this.input = ctx.createBiquadFilter();
    this.input.type = 'highshelf';
    this.input.frequency.value = raceAtmosphere.nitrogenHz;
    this.input.gain.value = 0;
    this.lowpasses = [];
    let end = this.input;
    for (let i=0;i<stages;i++) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = ctx.sampleRate/2;
      filter.Q.value = -6.0206;
      end.connect(filter);
      this.lowpasses.push(filter);
      end = filter;
    }
    end.connect(output);
  }

  setDistance(distance, now, cut = false) {
    // A cut can change the distance by hundreds of metres at once. Ease the
    // large coefficient change without slowing continuous physical motion.
    if (cut && this.metres !== undefined) this.transitionUntil = now+.275;
    const smoothing = now < (this.transitionUntil ?? 0) ? .11 : .03;
    const metres = Math.max(0,Math.min(this.table.length-1,Math.round(distance)));
    if (this.metres === metres) return;
    this.metres = metres;
    const {frequency,qDb} = this.table[metres];
    target(this.input.gain,-raceAtmosphere.nitrogenPlateau*metres,now,smoothing);
    for (const node of this.lowpasses) {
      target(node.frequency,frequency,now,smoothing);
      target(node.Q,qDb,now,smoothing);
    }
  }

  disconnect() {
    this.input.disconnect();
    for (const filter of this.lowpasses) filter.disconnect();
  }
}
