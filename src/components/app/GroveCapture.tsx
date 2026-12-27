import { useCallback, useEffect, useRef, useState } from 'react';

type Task = { title: string; due: string; minutes: number | null; repeat?: string };

const repeats: Record<string, string> = {
  day: 'every day',
  weekday: 'every weekday',
  week: 'every week',
  '2weeks': 'every 2 weeks',
  month: 'every month',
};

async function capture(text: string, preview: boolean): Promise<Task> {
  const response = await fetch('/api/capture', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, preview }),
  });

  if (!response.ok) throw Error('capture failed');
  return response.json();
}

const describe = (task: Task) =>
  [
    task.title,
    task.due &&
      'due ' +
        new Date(task.due + 'T12:00Z').toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }),
    task.minutes && task.minutes + ' min',
    task.repeat && 'repeats ' + repeats[task.repeat],
  ]
    .filter(Boolean)
    .join(' · ');

// Adds a task from any screen: Alt+N, or the sidebar's Quick add button.
export function GroveCapture() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<Task | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const open = useCallback(() => {
    setNote('');
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.code !== 'KeyN') return;
      event.preventDefault();
      event.stopPropagation();
      open();
    };

    // Capture phase, so the editor doesn't take the keystroke first.
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('grove-capture', open);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('grove-capture', open);
    };
  }, [open]);

  useEffect(() => {
    setPreview(null);
    if (!text.trim()) return;
    let current = true;
    const timer = setTimeout(() => {
      capture(text, true)
        .then(task => current && setPreview(task))
        .catch(() => undefined);
    }, 200);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text]);

  return (
    <dialog ref={dialog} className="grove-capture" aria-label="Quick add">
      <form
        onSubmit={async event => {
          event.preventDefault();
          if (busy || !text.trim()) return;
          setBusy(true);
          try {
            const task = await capture(text, false);

            setText('');
            setNote('Added ' + describe(task));
          } catch {
            setNote('Couldn’t add that task. Try again.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <input
          autoFocus
          aria-label="New task"
          maxLength={2000}
          placeholder="essay fri 2h"
          value={text}
          onChange={event => {
            setText(event.target.value);
            setNote('');
          }}
        />
        <p role="status">{note || (preview ? describe(preview) : 'Enter adds it, Esc closes.')}</p>
        <div>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
          <button type="submit" disabled={busy}>
            Add task
          </button>
        </div>
      </form>
    </dialog>
  );
}
