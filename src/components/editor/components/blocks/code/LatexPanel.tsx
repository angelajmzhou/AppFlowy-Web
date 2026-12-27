import { Dialog } from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Editor, Node, Path, Transforms } from 'slate';
import { ReactEditor, useSlateStatic } from 'slate-react';

import { YjsEditor } from '@/application/slate-yjs';
import { CustomEditor } from '@/application/slate-yjs/command';
import { findSlateEntryByBlockId } from '@/application/slate-yjs/utils/editor';
import { PDFPages } from '@/components/editor/components/blocks/pdf/PDFPages';
import { usePDFDocument } from '@/components/editor/components/blocks/pdf/usePDFDocument';
import { CodeNode } from '@/components/editor/editor.type';

type Source = { id: string; name: string; page: string; source: string };

const modes = [
  ['code', 'Code'],
  ['split', 'Split'],
  ['preview', 'PDF'],
] as const;

async function errorFrom(response: Response) {
  const body = (await response.json().catch(() => ({}))) as { error?: string };

  return body.error || 'Grove could not be reached.';
}

function Pages({ url }: { url: string }) {
  const { state } = usePDFDocument(url);

  if (state.status === 'ready') return <PDFPages document={state.document} />;
  return <div role='status'>{state.status === 'error' ? 'Could not show the PDF.' : 'Loading PDF…'}</div>;
}

export default function LatexPanel({ node, readOnly }: { node: CodeNode; readOnly: boolean }) {
  const editor = useSlateStatic() as YjsEditor;
  const source = Node.string(node);
  const mode = node.data.latex_display_mode ?? 'split';
  const [pdf, setPdf] = useState<{ url: string; source: string }>();
  const [error, setError] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [scratch, setScratch] = useState(false);
  const [sources, setSources] = useState<Source[] | 'loading'>();
  const [filter, setFilter] = useState('');
  const [output, setOutput] = useState<Element | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const latest = useRef(source);
  const busy = useRef(false);

  latest.current = source;

  useEffect(() => {
    setOutput(bar.current?.parentElement?.querySelector(`[data-latex-output="${node.blockId}"]`) ?? null);
  }, [node.blockId]);

  const compile = useCallback(async () => {
    const text = latest.current;

    if (busy.current || !text.trim()) return;
    busy.current = true;
    setCompiling(true);
    setError('');
    try {
      const response = await fetch('/api/latex/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: text }),
      });

      if (!response.ok) throw Error(await errorFrom(response));
      setPdf({ url: URL.createObjectURL(await response.blob()), source: text });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      busy.current = false;
      setCompiling(false);
    }
  }, []);

  // A finished document shows its PDF when the page opens. Later edits wait for Compile.
  const whole = /\\documentclass/.test(source) && /\\end\{document\}/.test(source);
  const opened = useRef(false);
  const imported = useRef(false);

  useEffect(() => {
    if (!source) return;
    if (imported.current || (!opened.current && whole)) void compile();
    opened.current = true;
    imported.current = false;
  }, [source, whole, compile]);

  useEffect(() => () => void (pdf && URL.revokeObjectURL(pdf.url)), [pdf]);

  // Ctrl/⌘+Enter compiles while the cursor is in this block.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || !editor.selection) return;
      if (!ReactEditor.isFocused(editor)) return;
      const entry = findSlateEntryByBlockId(editor, node.blockId);

      if (!entry || !Path.isDescendant(editor.selection.anchor.path, entry[1])) return;
      event.preventDefault();
      event.stopPropagation();
      void compile();
    };

    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editor, node.blockId, compile]);

  const textPath = () => {
    const entry = findSlateEntryByBlockId(editor, node.blockId);

    return entry ? entry[1].concat(0) : null;
  };

  const startFromScratch = () => {
    const path = textPath();

    setScratch(true);
    if (!path) return;
    // The clicked button is removed by this render, which takes focus with it.
    // ReactEditor.focus does nothing while Slate still thinks it is focused.
    setTimeout(() => {
      ReactEditor.toDOMNode(editor, editor).focus({ preventScroll: true });
      Transforms.select(editor, Editor.start(editor, path));
    });
  };

  const browse = async () => {
    setSources('loading');
    setFilter('');
    try {
      const response = await fetch('/api/latex/sources');

      if (!response.ok) throw Error(await errorFrom(response));
      setSources((await response.json()) as Source[]);
    } catch (failure) {
      setSources(undefined);
      setError(failure instanceof Error ? failure.message : String(failure));
    }
  };

  const copy = (item: Source) => {
    const path = textPath();

    setSources(undefined);
    if (!path) return;
    imported.current = true;
    Transforms.insertText(editor, item.source.replace(/\r\n?/g, '\n'), { at: Editor.range(editor, path) });
  };

  const download = () => {
    if (!pdf) return;
    const link = window.document.createElement('a');
    const name = node.data.caption || window.document.title.split(' | ')[0] || 'document';

    link.href = pdf.url;
    link.download = `${name.replace(/[\\/]/g, '-')}.pdf`;
    link.click();
  };

  const stale = !!pdf && pdf.source !== source;
  const matches =
    Array.isArray(sources) &&
    sources.filter((item) => `${item.page} ${item.name}`.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div ref={bar} contentEditable={false} className='latex-bar' onClick={(event) => event.stopPropagation()}>
      {!source && !scratch && !readOnly ? (
        <>
          <button type='button' onClick={startFromScratch}>
            Start from scratch
          </button>
          <button type='button' onClick={() => void browse()}>
            Copy a .tex from the workspace
          </button>
        </>
      ) : (
        <>
          {!readOnly &&
            modes.map(([value, label]) => (
              <button
                key={value}
                type='button'
                aria-pressed={mode === value}
                onClick={() => CustomEditor.setBlockData(editor, node.blockId, { latex_display_mode: value })}
              >
                {label}
              </button>
            ))}
          {stale && <span role='status'>Edited since last compile</span>}
          <button
            type='button'
            className='latex-compile'
            disabled={compiling || !source.trim()}
            title='Ctrl/⌘ + Enter'
            onClick={() => void compile()}
          >
            {compiling ? 'Compiling…' : 'Compile'}
          </button>
          <button type='button' disabled={!pdf} onClick={download}>
            Download PDF
          </button>
        </>
      )}
      {output &&
        createPortal(
          <>
            {error && (
              <pre role='alert' className='latex-error'>
                {error}
              </pre>
            )}
            {mode !== 'code' &&
              (pdf ? (
                <div className='min-h-0 flex-1'>
                  <Pages key={pdf.url} url={pdf.url} />
                </div>
              ) : (
                !error && <div role='status'>{compiling ? 'Compiling…' : 'Compile to see the PDF.'}</div>
              ))}
          </>,
          output
        )}
      <Dialog
        open={sources !== undefined}
        onClose={() => setSources(undefined)}
        fullWidth
        maxWidth='xs'
        onKeyDown={(event) => event.stopPropagation()}
      >
        <div className='flex flex-col gap-2 p-4'>
          <b>Copy a .tex from the workspace</b>
          {sources === 'loading' ? (
            <div role='status'>Looking through your pages…</div>
          ) : (
            <>
              <input
                autoFocus
                aria-label='Filter'
                placeholder='Filter by page or file name'
                className='rounded border border-border-primary bg-transparent px-2 py-1'
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
              <div className='flex max-h-[50vh] flex-col overflow-auto'>
                {matches &&
                  matches.map((item) => (
                    <button
                      key={item.id}
                      type='button'
                      className='rounded px-2 py-1 text-left hover:bg-fill-content-hover'
                      onClick={() => copy(item)}
                    >
                      {item.page} <span className='text-text-secondary'>· {item.name}</span>
                    </button>
                  ))}
              </div>
              {matches && !matches.length && (
                <div role='status' className='text-text-secondary'>
                  No .tex found. Attach a .tex file to a page, or paste it into the block.
                </div>
              )}
            </>
          )}
        </div>
      </Dialog>
    </div>
  );
}
