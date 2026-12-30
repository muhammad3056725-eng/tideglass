export function createAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let context = null;

  function play(kind = "ping") {
    if (!AudioContextClass) {
      console.warn("TIDEGLASS audio is unavailable in this browser.");
      return;
    }

    try {
      context ??= new AudioContextClass();
      if (context.state === "suspended") void context.resume();
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const presets = {
        ping: [660, 0.12, "sine"],
        launch: [220, 0.28, "triangle"],
        salvage: [880, 0.22, "sine"],
        upgrade: [520, 0.18, "triangle"],
        warning: [145, 0.32, "sawtooth"],
      };
      const [frequency, duration, type] = presets[kind] ?? presets.ping;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.42, now + duration * 0.6);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch (error) {
      console.error("TIDEGLASS could not play its generated audio cue.", error);
    }
  }

  return { play };
}
