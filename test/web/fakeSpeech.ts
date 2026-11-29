export class FakeRecognition {
  static instances: FakeRecognition[] = []
  continuous = false
  interimResults = false
  lang = ''
  onresult: ((e: any) => void) | null = null
  onerror: ((e: any) => void) | null = null
  onend: (() => void) | null = null
  started = 0
  stopped = 0
  constructor() { FakeRecognition.instances.push(this) }
  start() { this.started++ }
  stop() { this.stopped++; this.onend?.() }
  abort() { this.stop() }
  emitFinal(text: string) {
    const result = Object.assign([{ transcript: text }], { isFinal: true })
    this.onresult?.({ resultIndex: 0, results: [result] })
  }
  emitInterim(text: string) {
    const result = Object.assign([{ transcript: text }], { isFinal: false })
    this.onresult?.({ resultIndex: 0, results: [result] })
  }
  emitError(error: string) { this.onerror?.({ error }) }
  static latest() { return FakeRecognition.instances[FakeRecognition.instances.length - 1] }
}

export function installFakeSpeech() {
  FakeRecognition.instances = []
  ;(window as any).webkitSpeechRecognition = FakeRecognition
  const spoken: string[] = []
  ;(window as any).speechSynthesis = {
    speaking: false,
    getVoices: () => [],
    cancel: () => {},
    speak: (u: any) => { spoken.push(u.text); setTimeout(() => u.onend?.(), 0) },
  }
  ;(window as any).SpeechSynthesisUtterance = class { text: string; voice: any; rate = 1; onend: any; onerror: any; constructor(t: string) { this.text = t } }
  return { spoken }
}

export function uninstallFakeSpeech() {
  delete (window as any).webkitSpeechRecognition
  delete (window as any).speechSynthesis
  delete (window as any).SpeechSynthesisUtterance
}
