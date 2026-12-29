// One Hodgkin-Huxley neuron driven by Poisson synaptic input.
//
//   C dV/dt = - gNa m^3 h (V - ENa) - gK n^4 (V - EK) - gL (V - EL)
//             - gAMPA (V - Eexc) - gNMDA B(V) (V - Eexc) - gGABA (V - Einh)
//
// Channel kinetics are the Traub and Miles pyramidal cell equations, with the
// single-compartment conductances used by Olufsen et al. (2003).
// B(V) is the NMDA magnesium block of Jahr and Stevens (1990).
// Units: mV, ms, mS/cm2, uF/cm2. Input rates are in Hz per synapse.

export const N_EXC = 20;
export const N_INH = 5;
export const DT = 0.01; // firing rates no longer change below this step

export const params = {
  C: 1,
  gNa: 100, ENa: 50,
  gK: 80, EK: -100,
  gL: 0.1, EL: -67,
  Eexc: 0, Einh: -75,
  // Peak conductance added by one input spike.
  wAMPA: 0.1, wNMDA: 0.01, wGABA: 0.3,
  // Rise and decay times.
  AMPA: [0.4, 2], NMDA: [3, 80], GABA: [0.5, 8],
  Mg: 1, // mM
};

// x / (1 - exp(-x / k)), without dividing by zero at x = 0.
const ratio = (x, k) => (Math.abs(x / k) < 1e-6 ? k + x / 2 : x / (1 - Math.exp(-x / k)));

export const rates = {
  am: (v) => 0.32 * ratio(v + 54, 4),
  bm: (v) => 0.28 * ratio(-(v + 27), 5),
  ah: (v) => 0.128 * Math.exp(-(v + 50) / 18),
  bh: (v) => 4 / (1 + Math.exp(-(v + 27) / 5)),
  an: (v) => 0.032 * ratio(v + 52, 5),
  bn: (v) => 0.5 * Math.exp(-(v + 57) / 40),
};

export const mgBlock = (v, mg = params.Mg) => 1 / (1 + (mg / 3.57) * Math.exp(-0.062 * v));

// A synapse with separate rise and decay, scaled so one spike peaks at its weight.
function synapse([rise, decay], weight, dt) {
  const peak = ((rise * decay) / (decay - rise)) * Math.log(decay / rise);
  const scale = weight / (Math.exp(-peak / decay) - Math.exp(-peak / rise));
  const fallR = Math.exp(-dt / rise);
  const fallD = Math.exp(-dt / decay);
  let r = 0, d = 0;
  return {
    spike() { r += scale; d += scale; },
    step() { r *= fallR; d *= fallD; return d - r; },
  };
}

export function createNeuron({ dt = DT, random = Math.random, p = params } = {}) {
  let v = p.EL;
  let m = rates.am(v) / (rates.am(v) + rates.bm(v));
  let h = rates.ah(v) / (rates.ah(v) + rates.bh(v));
  let n = rates.an(v) / (rates.an(v) + rates.bn(v));
  let above = false;
  const ampa = synapse(p.AMPA, p.wAMPA, dt);
  const nmda = synapse(p.NMDA, p.wNMDA, dt);
  const gaba = synapse(p.GABA, p.wGABA, dt);
  const gate = (x, a, b) => a / (a + b) + (x - a / (a + b)) * Math.exp(-dt * (a + b));

  return {
    excitation: 5, // Hz per synapse
    inhibition: 20,
    current: 0, // injected, uA/cm2; used only by the tests
    get v() { return v; },
    /** Advance by `ms`. Returns the input spikes that arrived and any output spike. */
    advance(ms) {
      const exc = [], inh = [];
      let fired = false;
      const pe = (N_EXC * this.excitation * dt) / 1000;
      const pi = (N_INH * this.inhibition * dt) / 1000;
      for (let k = Math.round(ms / dt); k > 0; k--) {
        // Each excitatory spike opens both AMPA and NMDA receptors.
        if (random() < pe) { ampa.spike(); nmda.spike(); exc.push(Math.floor(random() * N_EXC)); }
        if (random() < pi) { gaba.spike(); inh.push(Math.floor(random() * N_INH)); }

        const gNa = p.gNa * m * m * m * h;
        const gK = p.gK * n * n * n * n;
        const gE = ampa.step() + nmda.step() * mgBlock(v, p.Mg);
        const gI = gaba.step();
        const g = gNa + gK + p.gL + gE + gI;
        const target = (gNa * p.ENa + gK * p.EK + p.gL * p.EL + gE * p.Eexc + gI * p.Einh + this.current) / g;
        // Exponential Euler: exact for the step if the conductances hold still.
        v = target + (v - target) * Math.exp((-dt * g) / p.C);
        m = gate(m, rates.am(v), rates.bm(v));
        h = gate(h, rates.ah(v), rates.bh(v));
        n = gate(n, rates.an(v), rates.bn(v));

        if (v > 0 && !above) fired = true;
        above = above ? v > -20 : v > 0;
      }
      return { v, exc, inh, fired };
    },
  };
}
