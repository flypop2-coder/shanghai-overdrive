import { ClickRepair } from './output-declick.js';

class OutputDeclick extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{name:'impact', defaultValue:0, minValue:0, maxValue:1, automationRate:'k-rate'}];
  }
  constructor() {
    super();
    this.ears = [new ClickRepair(sampleRate), new ClickRepair(sampleRate)];
  }

  process(inputs, outputs, parameters) {
    const impact = parameters.impact[0] > .5;
    const input = inputs[0], output = outputs[0];
    for (let c = 0; c < output.length; c++) {
      const source = input[c], samples = output[c], ear = this.ears[c];
      for (let i = 0; i < samples.length; i++) samples[i] = ear.sample(source ? source[i] : 0,impact);
    }
    return true;
  }
}
registerProcessor('game-output-declick', OutputDeclick);
