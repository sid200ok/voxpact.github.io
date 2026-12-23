export class VoiceKit {
  constructor(options = {}) {
    this.options = {
      // Default options
      onResult: () => {},
      onError: () => {},
      onEnd: () => {},
      onSpeakEnd: () => {},
      onTranscript: (text) => {},
      onFocus: () => {},
      onBlur: () => {},
      // STT options
      stt: {
        language: 'hi-IN',
        interimResults: true,
        interimTimeout: 500
      },
      // TTS options
      tts: {
        voice: 'hi-IN' // Could be 'en-US' for English
      }
    };
  }

  // STT Methods
  async startListening({ language = 'hi-IN', onResult, onError, onEnd } = {}) {
    this.options.onResult = onResult;
    this.options.onError = onError;
    this.options.onEnd = onEnd;

    // Check if SpeechRecognition is available
    if (!('SpeechRecognition' in window) && !('webkitSpeechRecognition' in window)) {
      console.error('SpeechRecognition not supported in this browser');
      this.options.onError?.(new Error('SpeechRecognition not supported'));
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognizer = new SpeechRecognition();
    this.recognizer.lang = language;
    this.recognizer.interimResults = this.options.stt.interimResults;
    this.recognizer.interimTimeout = this.options.stt.interimTimeout;

    this.recognizer.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map(result => result[0].transcript)
        .join('');
      this.options.onResult(transcript);
      this.options.onTranscript(transcript);
    };

    this.recognizer.onerror = (event) => {
      console.error('Speech error:', event.error);
      this.options.onError?.(new Error(`Speech error: ${event.error}`));
    };

    this.recognizer.onend = () => {
      this.options.onEnd?.();
    };

    this.recognizer.start();
  }

  stopListening() {
    if (this.recognizer) {
      this.recognizer.stop();
    }
  }

  isListening() {
    return !!this.recognizer && this.recognizer.isListening;
  }

  // TTS Methods
  async speak({ text, voice = 'hi-IN', onEnd, onError } = {}) {
    if (!('speechSynthesis' in window)) {
      console.error('speechSynthesis not supported');
      this.options.onError?.(new Error('speechSynthesis not supported'));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) {
      const voices = window.speechSynthesis.getVoices();
      const voiceOption = voices.find(v => v.lang.includes(voice)) || voices[0];
      utterance.voice = voiceOption;
    }

    utterance.onend = () => {
      this.options.onSpeakEnd?.();
    };

    utterance.onerror = (event) => {
      console.error('TTS error:', event.error);
      this.options.onError?.(new Error(`TTS error: ${event.error}`));
    };

    window.speechSynthesis.speak(utterance);
  }

  async speakText({ text, voice = 'hi-IN', onEnd, onError } = {}) {
    this.speak({ text, voice, onEnd, onError });
  }

  // ARIA Live Regions
  announce(message, { politeness = 'polite' } = {}) {
    if (!('aria-live' in document)) return;

    const liveRegion = document.getElementById('voxpact-live-region');
    if (!liveRegion) {
      const liveRegion = document.createElement('div');
      liveRegion.id = 'voxpact-live-region';
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.setAttribute('aria-atomic', 'true');
      liveRegion.style.position = 'absolute';
      liveRegion.style.left = '-9999px';
      liveRegion.style.top = '-9999px';
      document.body.appendChild(liveRegion);
    }

    const liveRegion = document.getElementById('voxpact-live-region');
    liveRegion.textContent = message;
    liveRegion.setAttribute('aria-live', politeness);
  }

  // Input Binding (voice fills inputs and opens dialogs)
  bindInput(inputElement, { lang = 'hi-IN', onTranscript } = {}) {
    if (!inputElement) return;

    // Set ARIA attributes for accessibility
    inputElement.setAttribute('aria-label', 'Voice input');
    inputElement.setAttribute('aria-live', 'polite');

    // Handle voice input
    const handleTranscript = (transcript) => {
      if (inputElement.value !== transcript) {
        inputElement.value = transcript;
        inputElement.dispatchEvent(new Event('input', { bubbles: true }));
        this.options.onFocus?.();
      }
    };

    // Listen for STT results
    this.startListening({
      language: lang,
      onResult: handleTranscript,
      onError: (error) => this.options.onError?.(error),
      onEnd: () => this.options.onBlur?.()
    });

    // Handle manual input (typing fallback)
    inputElement.addEventListener('input', () => {
      this.options.onFocus?.();
    });

    inputElement.addEventListener('blur', () => {
      this.options.onBlur?.();
    });
  }
}

// Helper function to create the VoiceKit instance
export function createVoiceKit(options) {
  return new VoiceKit(options);
}