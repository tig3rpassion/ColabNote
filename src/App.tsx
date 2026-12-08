import { useCallback, useEffect, useRef, useState } from 'react';
import { NotebookEditor } from './components/NotebookEditor';
import { StartScreen } from './components/StartScreen';
import { UploadCheckScreen } from './components/UploadCheckScreen';
import { parseIpynbContent } from './lib/nbformat';
import { pyodideRuntime, RuntimeSnapshot } from './lib/pyodideRunner';
import { createBlankNotebook, createSampleNotebook } from './lib/sampleNotebook';
import {
  deleteNotebookFromStorage,
  loadNotebookById,
  loadRecentNotebooks,
  saveNotebookToStorage,
} from './lib/storage';
import { NotebookDocument, RecentNotebookMeta, ScreenView } from './types/notebook';

export default function App() {
  const [screen, setScreen] = useState<ScreenView>('start');
  const [recentNotebooks, setRecentNotebooks] = useState<RecentNotebookMeta[]>(() =>
    loadRecentNotebooks()
  );
  const [activeNotebook, setActiveNotebook] = useState<NotebookDocument | null>(null);
  const [includeOutputs, setIncludeOutputs] = useState<boolean>(true);
  const [runtime, setRuntime] = useState<RuntimeSnapshot>(() => pyodideRuntime.getSnapshot());
  const [runningCellId, setRunningCellId] = useState<string | null>(null);
  const [isRunningAll, setIsRunningAll] = useState<boolean>(false);
  const [saveStatusText, setSaveStatusText] = useState<string>('자동 저장됨');
  const [focusCellId, setFocusCellId] = useState<string | null>(null);

  const executionCounterRef = useRef<number>(1);
  const activeNotebookRef = useRef<NotebookDocument | null>(null);
  activeNotebookRef.current = activeNotebook;

  // Subscribe to real Pyodide runtime status and warm up in the background
  useEffect(() => {
    const unsubscribe = pyodideRuntime.subscribe(setRuntime);
    void pyodideRuntime.initialize().catch(() => {
      // Handled via runtime error state in UI
    });
    return unsubscribe;
  }, []);

  // Auto-save active notebook to browser localStorage whenever it changes
  useEffect(() => {
    if (!activeNotebook) return;
    setSaveStatusText('저장 중...');
    const timer = window.setTimeout(() => {
      const ok = saveNotebookToStorage(activeNotebook);
      setRecentNotebooks(loadRecentNotebooks());
      setSaveStatusText(ok ? '자동 저장됨' : '저장 공간 부족');
    }, 300);
    return () => window.clearTimeout(timer);
  }, [activeNotebook]);

  const syncExecutionCounterFromNotebook = (doc: NotebookDocument) => {
    const maxCount = doc.cells.reduce((max, cell) => {
      return typeof cell.execution_count === 'number' && cell.execution_count > max
        ? cell.execution_count
        : max;
    }, 0);
    executionCounterRef.current = maxCount + 1;
  };

  const openNotebookDocument = useCallback((doc: NotebookDocument, targetScreen: ScreenView = 'editor') => {
    syncExecutionCounterFromNotebook(doc);
    setActiveNotebook(doc);
    saveNotebookToStorage(doc);
    setRecentNotebooks(loadRecentNotebooks());
    setScreen(targetScreen);
  }, []);

  const handleCreateNew = useCallback(() => {
    const blank = createBlankNotebook();
    void pyodideRuntime.resetNamespace();
    openNotebookDocument(blank, 'editor');
  }, [openNotebookDocument]);

  const handleOpenSample = useCallback(() => {
    const sample = createSampleNotebook();
    void pyodideRuntime.resetNamespace();
    openNotebookDocument(sample, 'editor');
  }, [openNotebookDocument]);

  const handleOpenIpynbFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = parseIpynbContent(text, file.name);
      void pyodideRuntime.resetNamespace();
      openNotebookDocument(parsed, 'editor');
    },
    [openNotebookDocument]
  );

  const handleOpenRecent = useCallback(
    (id: string) => {
      const loaded = loadNotebookById(id);
      if (!loaded) {
        setRecentNotebooks(deleteNotebookFromStorage(id));
        return;
      }
      void pyodideRuntime.resetNamespace();
      openNotebookDocument(loaded, 'editor');
    },
    [openNotebookDocument]
  );

  const handleDeleteRecent = useCallback((id: string) => {
    const nextRecent = deleteNotebookFromStorage(id);
    setRecentNotebooks(nextRecent);
    setActiveNotebook((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  const handleGoToUploadFromStart = useCallback(
    (id?: string) => {
      if (id) {
        const loaded = loadNotebookById(id);
        if (loaded) {
          openNotebookDocument(loaded, 'upload');
          return;
        }
      }
      if (activeNotebookRef.current) {
        setScreen('upload');
        return;
      }
      const recent = loadRecentNotebooks();
      if (recent.length > 0) {
        const latest = loadNotebookById(recent[0].id);
        if (latest) {
          openNotebookDocument(latest, 'upload');
          return;
        }
      }
      // If no notebook exists yet, open the built-in sample straight into upload pre-check
      const sample = createSampleNotebook();
      openNotebookDocument(sample, 'upload');
    },
    [openNotebookDocument]
  );

  const handleUpdateNotebook = useCallback(
    (updater: (prev: NotebookDocument) => NotebookDocument) => {
      setActiveNotebook((prev) => (prev ? updater(prev) : prev));
    },
    []
  );

  const handleRunCell = useCallback(async (cellId: string) => {
    const doc = activeNotebookRef.current;
    if (!doc) return;
    const cell = doc.cells.find((c) => c.id === cellId);
    if (!cell || cell.cell_type !== 'code') return;

    const currentCount = executionCounterRef.current;
    executionCounterRef.current += 1;
    setRunningCellId(cellId);

    try {
      const outputs = await pyodideRuntime.runCell(cell.source, currentCount);
      setActiveNotebook((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          updatedAt: Date.now(),
          cells: prev.cells.map((c) =>
            c.id === cellId
              ? {
                  ...c,
                  execution_count: currentCount,
                  outputs,
                }
              : c
          ),
        };
      });
    } finally {
      setRunningCellId(null);
    }
  }, []);

  const handleRunAll = useCallback(async () => {
    const doc = activeNotebookRef.current;
    if (!doc) return;
    const codeCellIds = doc.cells
      .filter((c) => c.cell_type === 'code')
      .map((c) => c.id);
    if (codeCellIds.length === 0) return;

    setIsRunningAll(true);
    try {
      for (const cellId of codeCellIds) {
        const latestDoc = activeNotebookRef.current;
        const cell = latestDoc?.cells.find((c) => c.id === cellId);
        if (!cell) continue;

        const currentCount = executionCounterRef.current;
        executionCounterRef.current += 1;
        setRunningCellId(cellId);

        const outputs = await pyodideRuntime.runCell(cell.source, currentCount);
        setActiveNotebook((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            updatedAt: Date.now(),
            cells: prev.cells.map((c) =>
              c.id === cellId
                ? {
                    ...c,
                    execution_count: currentCount,
                    outputs,
                  }
                : c
            ),
          };
        });

        // Stop sequential run-all if a cell raised an unhandled error (matches Colab behavior)
        if (outputs.some((o) => o.output_type === 'error')) {
          break;
        }
      }
    } finally {
      setRunningCellId(null);
      setIsRunningAll(false);
    }
  }, []);

  const handleRestartRuntime = useCallback(async () => {
    await pyodideRuntime.resetNamespace();
    executionCounterRef.current = 1;
    setActiveNotebook((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        cells: prev.cells.map((c) =>
          c.cell_type === 'code' ? { ...c, execution_count: null } : c
        ),
      };
    });
  }, []);

  const handleInitializeRuntime = useCallback(() => {
    void pyodideRuntime.initialize().catch(() => {
      // Handled via runtime state
    });
  }, []);

  if (screen === 'editor' && activeNotebook) {
    return (
      <NotebookEditor
        notebook={activeNotebook}
        runtime={runtime}
        runningCellId={runningCellId}
        isRunningAll={isRunningAll}
        includeOutputs={includeOutputs}
        saveStatusText={saveStatusText}
        focusCellId={focusCellId}
        onClearFocusCell={() => setFocusCellId(null)}
        onIncludeOutputsChange={setIncludeOutputs}
        onUpdateNotebook={handleUpdateNotebook}
        onRunCell={handleRunCell}
        onRunAll={handleRunAll}
        onRestartRuntime={handleRestartRuntime}
        onInitializeRuntime={handleInitializeRuntime}
        onGoHome={() => setScreen('start')}
        onGoUploadCheck={() => setScreen('upload')}
      />
    );
  }

  if (screen === 'upload' && activeNotebook) {
    return (
      <UploadCheckScreen
        notebook={activeNotebook}
        includeOutputs={includeOutputs}
        onIncludeOutputsChange={setIncludeOutputs}
        onUpdateNotebook={handleUpdateNotebook}
        onBackToEditor={(cellId) => {
          if (cellId) setFocusCellId(cellId);
          setScreen('editor');
        }}
        onGoHome={() => setScreen('start')}
      />
    );
  }

  return (
    <StartScreen
      runtime={runtime}
      recentNotebooks={recentNotebooks}
      onInitializeRuntime={handleInitializeRuntime}
      onCreateNew={handleCreateNew}
      onOpenSample={handleOpenSample}
      onOpenIpynbFile={handleOpenIpynbFile}
      onOpenRecent={handleOpenRecent}
      onDeleteRecent={handleDeleteRecent}
      onGoToUploadFromStart={handleGoToUploadFromStart}
    />
  );
}
