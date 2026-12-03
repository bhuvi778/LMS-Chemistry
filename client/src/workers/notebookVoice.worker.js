import { env, pipeline } from '@huggingface/transformers';
import wasmUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url';
import wasmModuleUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.mjs?url';

// Audio stays on the device. Only public model files are downloaded.
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;
env.backends.onnx.wasm.wasmPaths = { wasm: wasmUrl, mjs: wasmModuleUrl };

let running = false;
self.onmessage = async ({ data }) => {
  if (running || data.type !== 'transcribe') return;
  running = true;
  let transcriber;
  let phase = 'loading';
  try {
    const files = new Map();
    transcriber = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', {
      device: 'wasm', dtype: 'q8',
      progress_callback: progress => {
        if (progress.file && progress.total) files.set(progress.file, { loaded: progress.loaded || 0, total: progress.total });
        const totals = [...files.values()].reduce((sum, file) => ({ loaded: sum.loaded + file.loaded, total: sum.total + file.total }), { loaded: 0, total: 0 });
        self.postMessage({ type: 'progress', phase: 'loading', percent: totals.total ? Math.min(99, Math.round(100 * totals.loaded / totals.total)) : null });
      },
    });
    phase = 'transcribing';
    self.postMessage({ type: 'progress', phase, percent: null });
    const output = await transcriber(data.audio, {
      task: 'transcribe', ...(data.language === 'auto' ? {} : { language: data.language }),
      chunk_length_s: 30, stride_length_s: 5, return_timestamps: false,
    });
    const text = output.text?.trim();
    if (!text) throw new Error('NO_SPEECH');
    self.postMessage({ type: 'complete', text });
  } catch (error) {
    self.postMessage({ type: 'error', message: error.message === 'NO_SPEECH' ? 'No speech was detected. Try a clearer recording or select its language.' : phase === 'loading' ? 'The speech model could not be loaded. Check your internet connection and available memory, then try again.' : 'This device could not finish converting the audio. Try a shorter recording or another browser.' });
  } finally {
    await transcriber?.dispose().catch(() => {});
    running = false;
  }
};
