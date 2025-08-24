class AudioManager {
  private bgAudio: HTMLAudioElement | null = null;

  constructor() {
    const storedBg = parseFloat(localStorage.getItem("bgVolume") || "0.5");

    if (this.bgAudio) {
      this.bgAudio.volume = storedBg;
    }
  }
  stopBackgroundMusic() {
    if (this.bgAudio) {
      this.bgAudio.pause();
      this.bgAudio.currentTime = 0;
    }
  }
  setBackgroundVolume(volume: number) {
    localStorage.setItem("bgVolume", volume.toString());
    if (this.bgAudio) {
      this.bgAudio.volume = volume;
    }
  }
  playBackgroundMusic(src: string, muted = false) {
    if (!this.bgAudio) this.bgAudio = new Audio(src);
    this.bgAudio.loop = true;

    const storedVolume = parseFloat(localStorage.getItem("bgVolume") || "0.5");
    this.bgAudio.volume = storedVolume;

    this.bgAudio.muted = muted;
    this.bgAudio.play().catch(() => { });
  }

  unmuteBackground() {
    if (this.bgAudio) {
      this.bgAudio.muted = false;
      this.bgAudio.play().catch(() => { });
    }
  }
}

export const audioManager = new AudioManager();
