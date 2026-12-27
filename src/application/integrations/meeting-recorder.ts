// Records a meeting in the page. It lives outside the block so that moving to
// another page does not end the recording.
import { keepTranscriberAwake } from '@/application/services/js-services/http/meeting-api';

interface Recording {
  blockId: string;
  startedAt: number;
  stop: () => Promise<File>;
}

let current: Recording | undefined;
let starting = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export function subscribeRecorder(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const currentRecording = () => current;

export async function startRecording(workspaceId: string, blockId: string, withTabAudio: boolean) {
  if (current || starting) throw new Error('A recording is already running');
  starting = true;
  const streams: MediaStream[] = [];
  let context: AudioContext | undefined;
  const release = () => {
    streams.forEach((stream) => stream.getTracks().forEach((track) => track.stop()));
    void context?.close();
  };

  try {
    // Screen capture must be asked for directly from the click.
    if (withTabAudio) {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });

      streams.push(display);
      if (!display.getAudioTracks().length) throw new Error('Choose a browser tab and turn on “Share tab audio”');
    }

    streams.push(
      await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    );
    context = new AudioContext();
    const mix = context.createMediaStreamDestination();

    for (const stream of streams) {
      context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(mix);
    }

    await context.resume();
    const recorder = new MediaRecorder(mix.stream, { audioBitsPerSecond: 32_000 });
    const chunks: Blob[] = [];

    recorder.ondataavailable = ({ data }) => chunks.push(data);
    recorder.start(5000);

    const keepAwake = () => void keepTranscriberAwake(workspaceId).catch(() => undefined);
    const timer = setInterval(keepAwake, 60_000);
    const guard = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    keepAwake();
    window.addEventListener('beforeunload', guard);
    current = {
      blockId,
      startedAt: Date.now(),
      stop: () =>
        new Promise<File>((resolve) => {
          recorder.onstop = () => {
            const type = recorder.mimeType || 'audio/webm';
            const extension = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm';
            const name = `Meeting ${new Date().toLocaleString('sv-SE').slice(0, 16).replace(':', '.')}.${extension}`;

            clearInterval(timer);
            window.removeEventListener('beforeunload', guard);
            release();
            current = undefined;
            changed();
            resolve(new File(chunks, name, { type }));
          };

          recorder.stop();
        }),
    };
    changed();
  } catch (error) {
    release();
    throw error;
  } finally {
    starting = false;
  }
}
