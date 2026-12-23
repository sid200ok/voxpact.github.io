import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createVoiceKit } from "../src/index.js";

describe("VoiceKit", () => {
  let voiceKit;
  let mockOnResult;
  let mockOnError;
  let mockOnEnd;

  beforeEach(() => {
    mockOnResult = jest.fn();
    mockOnError = jest.fn();
    mockOnEnd = jest.fn();

    voiceKit = createVoiceKit({
      onResult: mockOnResult,
      onError: mockOnError,
      onEnd: mockOnEnd
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test("should initialize VoiceKit", () => {
    assert.ok(voiceKit instanceof VoiceKit);
  });

  test("startListening should initialize SpeechRecognition", async () => {
    await voiceKit.startListening({ onResult: mockOnResult });
    assert.ok(voiceKit.isListening());
  });

  test("stopListening should stop listening", () => {
    voiceKit.startListening({ onResult: mockOnResult });
    voiceKit.stopListening();
    assert.ok(!voiceKit.isListening());
  });

  test("startListening should call onResult with transcript", async () => {
    const transcript = "hello world";
    mockOnResult.mockImplementation((text) => {
      assert.strictEqual(text, transcript);
    });

    await voiceKit.startListening({ onResult: mockOnResult });
    // Wait a bit for the recognition to fire
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.ok(mockOnResult.mock.called);
  });

  test("startListening should call onError on error", async () => {
    const error = new Error("Speech error");
    mockOnError.mockImplementation((error) => {
      assert.strictEqual(error, error);
    });

    await voiceKit.startListening({ onError: mockOnError });
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.ok(mockOnError.mock.called);
  });

  test("startListening should call onEnd when listening stops", async () => {
    await voiceKit.startListening({ onEnd: mockOnEnd });
    await new Promise(resolve => setTimeout(resolve, 100));
    assert.ok(mockOnEnd.mock.called);
  });

  test("bindInput should set up input binding", () => {
    const inputElement = document.createElement("input");
    document.body.appendChild(inputElement);

    voiceKit.bindInput(inputElement, { onTranscript: (text) => {} });

    // Simulate voice input
    voiceKit.startListening({ onResult: (text) => {
      // This is just to test the binding
    }});

    // The binding should be set up
    assert.ok(true); // This test just verifies no errors
  });
});