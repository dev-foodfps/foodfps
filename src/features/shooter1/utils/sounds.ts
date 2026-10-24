// Create sound effects using Web Audio API

let audioContext: AudioContext | null = null;

const getAudioContext = () => {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
};

// Generate shooting sound
export const playShootSound = () => {
  const ctx = getAudioContext();
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  oscillator.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.frequency.setValueAtTime(200, ctx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.1);
  
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1000, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.1);

  gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

  oscillator.start(ctx.currentTime);
  oscillator.stop(ctx.currentTime + 0.15);
};

// Generate reload sound
export const playReloadSound = () => {
  const ctx = getAudioContext();
  
  // Magazine out sound
  setTimeout(() => {
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.frequency.setValueAtTime(300, ctx.currentTime);
    osc1.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.05);
    
    gain1.gain.setValueAtTime(0.15, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);
    
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.05);
  }, 0);

  // Magazine in sound
  setTimeout(() => {
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    
    osc2.frequency.setValueAtTime(150, ctx.currentTime);
    osc2.frequency.exponentialRampToValueAtTime(250, ctx.currentTime + 0.08);
    
    gain2.gain.setValueAtTime(0.2, ctx.currentTime);
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
    
    osc2.start(ctx.currentTime);
    osc2.stop(ctx.currentTime + 0.08);
  }, 300);

  // Slide sound
  setTimeout(() => {
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    
    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    
    osc3.frequency.setValueAtTime(400, ctx.currentTime);
    osc3.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.06);
    
    gain3.gain.setValueAtTime(0.18, ctx.currentTime);
    gain3.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.06);
    
    osc3.start(ctx.currentTime);
    osc3.stop(ctx.currentTime + 0.06);
  }, 600);
};

// Generate empty click sound
export const playEmptyClickSound = () => {
  const ctx = getAudioContext();
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.frequency.setValueAtTime(800, ctx.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.03);

  gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.03);

  oscillator.start(ctx.currentTime);
  oscillator.stop(ctx.currentTime + 0.03);
};

// Ambient wind sound
let ambientOscillator: OscillatorNode | null = null;
let ambientGain: GainNode | null = null;

export const startAmbientSound = () => {
  const ctx = getAudioContext();
  
  if (ambientOscillator) return;

  ambientOscillator = ctx.createOscillator();
  ambientGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  ambientOscillator.connect(filter);
  filter.connect(ambientGain);
  ambientGain.connect(ctx.destination);

  ambientOscillator.type = 'sawtooth';
  ambientOscillator.frequency.setValueAtTime(60, ctx.currentTime);
  
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(200, ctx.currentTime);
  filter.Q.setValueAtTime(0.5, ctx.currentTime);

  ambientGain.gain.setValueAtTime(0, ctx.currentTime);
  ambientGain.gain.linearRampToValueAtTime(0.02, ctx.currentTime + 2);

  ambientOscillator.start(ctx.currentTime);

  // Modulate frequency for wind effect
  const modulateWind = () => {
    if (!ambientOscillator) return;
    const time = ctx.currentTime;
    ambientOscillator.frequency.setValueAtTime(60, time);
    ambientOscillator.frequency.linearRampToValueAtTime(65, time + 3);
    ambientOscillator.frequency.linearRampToValueAtTime(58, time + 6);
    setTimeout(modulateWind, 6000);
  };
  modulateWind();
};

export const stopAmbientSound = () => {
  if (ambientOscillator && ambientGain) {
    const ctx = getAudioContext();
    ambientGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1);
    setTimeout(() => {
      ambientOscillator?.stop();
      ambientOscillator = null;
      ambientGain = null;
    }, 1000);
  }
};
