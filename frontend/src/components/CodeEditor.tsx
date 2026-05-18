import Editor, { type OnMount } from '@monaco-editor/react';
import { useCallback, useEffect, useRef } from 'react';
import { Card, CardHeader } from './ui/Card';

const STORAGE_KEY = 'cew:editor:draft';

export interface CodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  onRun?: () => void;
  onSubmit?: () => void;
  disabled?: boolean;
  height?: string | number;
}

const DEFAULT_SNIPPET = `# Code Execution Website — Python 3.11 sandbox
# pandas and scipy are pre-installed inside the executor.
# • Cmd/Ctrl + ↵         to test
# • Cmd/Ctrl + Shift + ↵ to submit

import pandas as pd
from scipy.stats import describe

df = pd.DataFrame({"x": [1, 2, 3, 4, 5], "y": [2, 4, 5, 4, 7]})
print(df)
print()
print("describe(y):", describe(df["y"]))
`;

export function readInitialDraft(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? DEFAULT_SNIPPET;
  } catch {
    return DEFAULT_SNIPPET;
  }
}

export function CodeEditor({
  value,
  onChange,
  onRun,
  onSubmit,
  disabled,
  height = '100%',
}: CodeEditorProps) {
  const lastSaved = useRef<string>(value);

  useEffect(() => {
    if (value === lastSaved.current) return;
    const id = requestAnimationFrame(() => {
      try {
        localStorage.setItem(STORAGE_KEY, value);
        lastSaved.current = value;
      } catch {
        /* storage may be unavailable in private mode */
      }
    });
    return () => cancelAnimationFrame(id);
  }, [value]);

  const handleMount: OnMount = useCallback(
    (editor, monaco) => {
      // Pull Monaco closer to the rest of the design.
      monaco.editor.defineTheme('cew-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
          { token: '', foreground: 'c9ced6', background: '0f131a' },
          { token: 'comment', foreground: '5a6068', fontStyle: 'italic' },
          { token: 'keyword', foreground: '8aaa9c' },
          { token: 'string', foreground: 'b89a6e' },
          { token: 'number', foreground: 'b89a6e' },
          { token: 'function', foreground: 'c9ced6' },
        ],
        colors: {
          'editor.background': '#0f131a',
          'editor.foreground': '#c9ced6',
          'editor.lineHighlightBackground': '#161b22',
          'editor.lineHighlightBorder': '#00000000',
          'editorLineNumber.foreground': '#3d434c',
          'editorLineNumber.activeForeground': '#8b9099',
          'editorCursor.foreground': '#8aaa9c',
          'editor.selectionBackground': '#8aaa9c30',
          'editor.inactiveSelectionBackground': '#8aaa9c1f',
          'editorIndentGuide.background': '#1c2128',
          'editorIndentGuide.activeBackground': '#232830',
          'editorWidget.background': '#10141a',
          'editorWidget.border': '#232830',
        },
      });
      monaco.editor.setTheme('cew-dark');

      editor.addAction({
        id: 'cew.run',
        label: 'Test Code',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
        run: () => onRun?.(),
      });
      editor.addAction({
        id: 'cew.submit',
        label: 'Submit',
        keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter],
        run: () => onSubmit?.(),
      });
    },
    [onRun, onSubmit],
  );

  return (
    <Card className="flex h-full min-h-0 flex-col overflow-hidden">
      <CardHeader
        title="Editor"
        subtitle="python · 3.11"
        right={
          <span className="font-mono text-[10px] uppercase tracking-widest text-ink-dim">
            <kbd className="kbd">⌘/Ctrl ↵</kbd> run ·{' '}
            <kbd className="kbd">⌘/Ctrl ⇧ ↵</kbd> submit
          </span>
        }
      />
      <div className="min-h-0 flex-1">
        <Editor
          height={height}
          defaultLanguage="python"
          theme="cew-dark"
          value={value}
          onChange={(v) => onChange(v ?? '')}
          onMount={handleMount}
          options={{
            readOnly: disabled,
            fontFamily: 'JetBrains Mono, IBM Plex Mono, ui-monospace, monospace',
            fontSize: 13.5,
            fontLigatures: true,
            minimap: { enabled: false },
            smoothScrolling: true,
            scrollBeyondLastLine: false,
            tabSize: 4,
            insertSpaces: true,
            renderLineHighlight: 'gutter',
            automaticLayout: true,
            padding: { top: 12, bottom: 12 },
            scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
          }}
        />
      </div>
    </Card>
  );
}
