import { useEffect, useState, useSyncExternalStore } from 'react';

import { currentRecording, startRecording, subscribeRecorder } from '@/application/integrations/meeting-recorder';
import { Button } from '@/components/ui/button';

export function GroveRecorder({
  workspaceId,
  blockId,
  canStart,
  onRecorded,
}: {
  workspaceId: string;
  blockId: string;
  canStart: boolean;
  onRecorded: (file: File) => void;
}) {
  const recording = useSyncExternalStore(subscribeRecorder, currentRecording);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState<{ url: string; name: string }>();
  const [, tick] = useState(0);
  const mine = recording?.blockId === blockId;

  useEffect(() => {
    if (!mine) return;
    const timer = setInterval(() => tick((value) => value + 1), 1000);

    return () => clearInterval(timer);
  }, [mine]);

  if (!mine && !canStart && !saved) return null;

  const start = (withTabAudio: boolean) => {
    setError('');
    void startRecording(workspaceId, blockId, withTabAudio).catch((failure: unknown) => {
      setError(failure instanceof Error ? failure.message : 'Recording could not start');
    });
  };

  const stop = async () => {
    if (!recording) return;
    const file = await recording.stop();

    // A copy to keep in case the upload or transcription fails.
    setSaved({ url: URL.createObjectURL(file), name: file.name });
    onRecorded(file);
  };

  const seconds = mine ? Math.floor((Date.now() - recording.startedAt) / 1000) : 0;

  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2" contentEditable={false}>
      {mine ? (
        <>
          <span className="text-sm text-text-secondary">
            Recording {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
          </span>
          <Button type="button" onClick={() => void stop()}>
            Stop and write notes
          </Button>
        </>
      ) : canStart ? (
        <>
          <Button type="button" disabled={Boolean(recording)} onClick={() => start(false)}>
            Record
          </Button>
          <Button type="button" variant="outline" disabled={Boolean(recording)} onClick={() => start(true)}>
            Record with tab audio
          </Button>
        </>
      ) : null}
      {saved && (
        <a className="text-sm underline" href={saved.url} download={saved.name}>
          Download recording
        </a>
      )}
      {error && <span className="text-sm text-text-error">{error}</span>}
    </div>
  );
}
