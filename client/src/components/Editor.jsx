import { useRef, useEffect, useCallback } from 'react';
import MonacoEditor from '@monaco-editor/react';
import { useEditorStore } from '../store/editorStore.js';

const EDITOR_OPTIONS = {
  minimap: { enabled: false },
  fontSize: 14,
  fontFamily: "'JetBrains Mono', monospace",
  lineNumbers: 'on',
  wordWrap: 'on',
  scrollBeyondLastLine: false,
  automaticLayout: true,
  padding: { top: 16 },
  renderLineHighlight: 'line',
  cursorBlinking: 'smooth',
  smoothScrolling: true,
  bracketPairColorization: { enabled: true },
};

export default function Editor({ onChange, onCursorChange, setApplying }) {
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef([]);
  const lastTextRef = useRef('');

  const { text, isApplyingRemote, users, clientId, remoteCursors, userColor } =
    useEditorStore();

  // Sync remote text into Monaco without triggering local change handler
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || text === lastTextRef.current) return;

    setApplying(true);
    const model = editor.getModel();
    if (model) {
      editor.executeEdits('remote', [
        {
          range: model.getFullModelRange(),
          text,
        },
      ]);
    }
    lastTextRef.current = text;
    requestAnimationFrame(() => setApplying(false));
  }, [text, setApplying]);

  const handleMount = useCallback(
    (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;

      monaco.editor.defineTheme('crdt-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
          { token: '', foreground: 'e2e8f0' },
        ],
        colors: {
          'editor.background': '#0d0d14',
          'editor.foreground': '#e2e8f0',
          'editor.lineHighlightBackground': '#1a1a2e',
          'editor.selectionBackground': '#8b5cf640',
          'editorCursor.foreground': userColor,
          'editorLineNumber.foreground': '#4a4a6a',
          'editorLineNumber.activeForeground': '#8b5cf6',
        },
      });
      monaco.editor.setTheme('crdt-dark');

      lastTextRef.current = editor.getValue();

      editor.onDidChangeModelContent(() => {
        const value = editor.getValue();
        if (value !== lastTextRef.current) {
          lastTextRef.current = value;
          onChange(value);
        }
      });

      editor.onDidChangeCursorPosition(({ position }) => {
        onCursorChange({
          line: position.lineNumber,
          column: position.column,
          lineNumber: position.lineNumber,
        });
      });
    },
    [onChange, onCursorChange, userColor]
  );

  // Render remote cursor decorations
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const newDecorations = [];

    for (const user of users) {
      if (user.clientId === clientId) continue;
      const cursor = remoteCursors[user.clientId];
      if (!cursor) continue;

      const line = cursor.lineNumber ?? cursor.line ?? 1;
      const column = cursor.column ?? 1;

      newDecorations.push({
        range: new monaco.Range(line, column, line, column),
        options: {
          className: '',
          beforeContentClassName: '',
          afterContentClassName: '',
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
          zIndex: 10,
          overviewRuler: {
            color: user.color,
            position: monaco.editor.OverviewRulerLane.Full,
          },
        },
      });

      // Cursor line highlight
      newDecorations.push({
        range: new monaco.Range(line, 1, line, 1),
        options: {
          isWholeLine: true,
          className: 'remote-cursor-line',
          inlineClassName: 'remote-cursor-inline',
          overviewRuler: {
            color: user.color + '44',
            position: monaco.editor.OverviewRulerLane.Full,
          },
        },
      });
    }

    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      newDecorations
    );
  }, [remoteCursors, users, clientId]);

  return (
    <div className="h-full glass rounded-xl overflow-hidden glow-purple relative">
      <style>{`
        .remote-cursor-line {
          background: rgba(139, 92, 246, 0.05) !important;
          border-left: 2px solid var(--cursor-color, #8b5cf6);
        }
      `}</style>
      <MonacoEditor
        height="100%"
        language="plaintext"
        theme="crdt-dark"
        options={EDITOR_OPTIONS}
        onMount={handleMount}
        loading={
          <div className="flex items-center justify-center h-full text-slate-400 text-sm">
            Loading editor...
          </div>
        }
      />
    </div>
  );
}
