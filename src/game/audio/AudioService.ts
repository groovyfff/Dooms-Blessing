export class AudioService {
  private context?: AudioContext;
  private master = 0.55;
  private music = 0.35;
  private effects = 0.85;
  private muted = false;
  private beatTimer?: number;
  private pitch = 1;
  private worldShift = 1;
  private themeSeed = 0;
  private voices = new Set<OscillatorNode>();
  private musicVoices = new Set<OscillatorNode>();
  private beatIndex = 0;

  setTheme(theme: string, world = 0): void {
    this.themeSeed = [...theme].reduce(
      (sum, letter) => sum + letter.charCodeAt(0),
      world * 17,
    );
    this.pitch = 0.82 + (this.themeSeed % 11) * 0.035;
    this.worldShift = 2 ** (((world % 14) - 6) / 24);
  }

  unlock(): void {
    try {
      this.context ??= new AudioContext();
      void this.context.resume();
    } catch {
      /* autoplay or WebAudio unavailable: game remains playable */
    }
  }

  setMuted(value: boolean): void {
    this.muted = value;
    if(value) void this.context?.suspend();
    else void this.context?.resume();
  }
  setMaster(value: number): void {
    this.master = Math.max(0, Math.min(1, value));
  }
  setVolumes(master: number, music: number, effects: number): void {
    this.master = Math.max(0, Math.min(1, master));
    this.music = Math.max(0, Math.min(1, music));
    this.effects = Math.max(0, Math.min(1, effects));
  }

  tone(
    kind: "shoot" | "hit" | "dodge" | "magic" | "power" | "ui" | "hurt",
  ): void {
    if (this.muted || this.voices.size >= 16) return;
    this.unlock();
    const ctx = this.context;
    if (!ctx) return;
    const presets = {
      shoot: [420, 0.055, "square"],
      hit: [115, 0.09, "sawtooth"],
      dodge: [760, 0.12, "sine"],
      magic: [280, 0.14, "triangle"],
      power: [90, 0.35, "sawtooth"],
      ui: [610, 0.06, "sine"],
      hurt: [72, 0.18, "square"],
    } as const;
    const [frequency, duration, type] = presets[kind];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const themedFrequency = frequency * this.pitch * this.worldShift;
    osc.type = type;
    osc.frequency.setValueAtTime(themedFrequency, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(45, themedFrequency * 0.55),
      ctx.currentTime + duration,
    );
    gain.gain.setValueAtTime(
      0.12 * this.effects * this.master,
      ctx.currentTime,
    );
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    this.voices.add(osc);
    osc.onended = () => this.voices.delete(osc);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  startMusic(intensity = 1): void {
    this.stopMusic();
    this.unlock();this.beatIndex=0;
    const roots=[110,98,116.54,103.83],root=roots[this.themeSeed%roots.length]*this.worldShift,melody=[1,1.2,1.5,1.333,1.8,1.5,1.2,1.125,1,1.333,1.6,1.5,1.2,1.125,1,1.5],stepMs=Math.max(260,430/Math.min(1.45,intensity));
    const tick=()=>{if(this.muted||!this.context)return;const step=this.beatIndex++,note=melody[step%melody.length];
      this.musicTone(root*note*2,step%4===2?.7:.42,"sine",.032,2400);
      if(step%2===0)this.musicTone(root*note*4,.16,"triangle",.012,3600);
      if(step%4===0)this.musicTone(root/2*(step%8===0?1:1.2),.82,"triangle",.038,620);
      if(step%8===0){[1,1.2,1.5].forEach((ratio,index)=>this.musicTone(root*ratio,3.1,"sine",.012-index*.001,1250));this.musicTone(64,.18,"sine",.045,280)}
    };
    tick();this.beatTimer=window.setInterval(tick,stepMs);
  }

  private musicTone(frequency:number,duration:number,type:OscillatorType,level:number,cutoff:number):void{
    const ctx=this.context;if(!ctx)return;const osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter(),now=ctx.currentTime;osc.type=type;osc.frequency.setValueAtTime(frequency,now);filter.type="lowpass";filter.frequency.setValueAtTime(cutoff,now);gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(level*this.music*this.master,now+.035);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(filter).connect(gain).connect(ctx.destination);this.musicVoices.add(osc);osc.onended=()=>this.musicVoices.delete(osc);osc.start(now);osc.stop(now+duration+.03);
  }

  stopMusic(): void {
    if (this.beatTimer) window.clearInterval(this.beatTimer);
    this.beatTimer = undefined;for(const voice of this.musicVoices)try{voice.stop()}catch{/* already stopped */}this.musicVoices.clear();
  }
  get activeVoiceCount(): number {
    return this.voices.size;
  }
}

export const audioService = new AudioService();
