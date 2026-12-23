// VoxVow Voice — dependency-free multilingual Web Speech kit.
 // STT (SpeechRecognition) + TTS (speechSynthesis) for hi-IN / en-IN,
 // ARIA live regions, and a typing fallback. Voice proposes; the human
 // confirms irreversible actions. This kit never clicks confirm buttons,
 // never synthesizes Enter, and never bypasses a dialog.

 export const LANGS = ["hi-IN", "en-IN"];

 export function speechRecognitionCtor() {
   if (typeof globalThis === "undefined") return null;
   return globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;
 }

 export function hasSTT() {
   return speechRecognitionCtor() !== null;
 }

 export function hasTTS() {
   return typeof globalThis !== "undefined" && "speechSynthesis" in globalThis;
 }

 // Idempotent: exactly one live region is ever created (fixes duplicate declaration).
 function ensureLiveRegion(doc) {
   const id = "voxvow-live-region";
   let region = doc.getElementById(id);
   if (!region) {
     region = doc.createElement("div");
     region.id = id;
     region.setAttribute("aria-live", "polite");
     region.setAttribute("role", "status");
     region.style.position = "absolute";
     region.style.width = "1px";
     region.style.height = "1px";
     region.style.overflow = "hidden";
     region.style.clip = "rect(0 0 0 0)";
     doc.body.appendChild(region);
   }
   return region;
 }

 export function createVoiceKit(options = {}) {
   const doc = options.document || (typeof document !== "undefined" ? document : null);
   const win = options.window || (typeof globalThis !== "undefined" ? globalThis : null);
   const defaultLang = LANGS.includes(options.lang) ? options.lang : "en-IN";
   let recognition = null;
   let listening = false;

   function announce(message, politeness = "polite") {
     if (!doc) return;
     const region = ensureLiveRegion(doc);
     region.setAttribute("aria-live", politeness === "assertive" ? "assertive" : "polite");
     region.textContent = "";
     region.textContent = String(message);
   }

   function startListening(handlers = {}) {
     const Ctor = speechRecognitionCtor();
     if (!Ctor) {
       handlers.onError?.(new Error("Speech recognition unavailable; use typing."));
       return false;
     }
     stopListening();
     recognition = new Ctor();
     recognition.lang = LANGS.includes(handlers.lang) ? handlers.lang : defaultLang;
     recognition.continuous = false;
     recognition.interimResults = Boolean(handlers.interim);
     recognition.onresult = (event) => {
       let transcript = "";
       for (let i = event.resultIndex; i < event.results.length; i += 1) {
         transcript += event.results[i][0].transcript;
       }
       const last = event.results[event.results.length - 1];
       handlers.onResult?.(transcript, last.isFinal);
     };
     recognition.onerror = (event) => handlers.onError?.(new Error(event.error || "speech-error"));
     recognition.onend = () => { listening = false; handlers.onEnd?.(); };
     listening = true;
     recognition.start();
     return true;
   }

   function stopListening() {
     if (recognition) {
       try { recognition.stop(); } catch { /* already stopped */ }
       recognition = null;
     }
     listening = false;
   }

   function speak(text, opts = {}) {
     if (!hasTTS()) {
       opts.onError?.(new Error("Speech synthesis unavailable."));
       return false;
     }
     const utterance = new SpeechSynthesisUtterance(String(text));
     utterance.lang = LANGS.includes(opts.lang) ? opts.lang : defaultLang;
     utterance.onend = () => opts.onEnd?.();
     utterance.onerror = (event) => opts.onError?.(new Error(event.error || "tts-error"));
     win.speechSynthesis.cancel();
     win.speechSynthesis.speak(utterance);
     return true;
   }

   function cancel() {
     if (hasTTS()) win.speechSynthesis.cancel();
   }

   // Fill a text input from a transcript. Never confirms anything.
   function bindInput(input, transcript) {
     if (!input) return;
     input.value = String(transcript);
     input.dispatchEvent?.(new Event("input", { bubbles: true }));
   }

   return {
     langs: LANGS,
     hasSTT: hasSTT(),
     hasTTS: hasTTS(),
     announce,
     startListening,
     stopListening,
     isListening: () => listening,
     speak,
     cancel,
     isSpeaking: () => hasTTS() && win.speechSynthesis.speaking,
     bindInput,
   };
 }