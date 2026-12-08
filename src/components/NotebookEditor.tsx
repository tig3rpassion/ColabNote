import React, { useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Download,
  Edit3,
  Eraser,
  Eye,
  ListTree,
  Loader2,
  Play,
  PlayCircle,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { downloadIpynb, generateCellId } from '../lib/nbformat';
import { RuntimeSnapshot } from '../lib/pyodideRunner';
import { CellType, NotebookCell, NotebookDocument } from '../types/notebook';
import { ColabNoteLogo, RuntimeStatusIndicator } from './BrandMark';
import { CellOutputView } from './CellOutputView';

marked.setOptions({
  breaks: true,
  gfm: true,
});

interface AutoResizeTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  ariaLabel: string;
}

function AutoResizeTextarea({
  value,
  onChange,
  onKeyDown,
  onFocus,
  onBlur,
  placeholder,
  className,
  autoFocus,
  ariaLabel,
}: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 48)}px`;
  }, [value]);

  useEffect(() => {
    if (autoFocus && ref.current) {
      ref.current.focus();
    }
  }, [autoFocus]);

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
      placeholder={placeholder}
      aria-label={ariaLabel}
      rows={1}
      spellCheck={false}
      className={className}
    />
  );
}

interface TocItem {
  cellId: string;
  level: number;
  text: string;
}

interface NotebookEditorProps {
  notebook: NotebookDocument;
  runtime: RuntimeSnapshot;
  runningCellId: string | null;
  isRunningAll: boolean;
  includeOutputs: boolean;
  saveStatusText: string;
  focusCellId: string | null;
  onClearFocusCell: () => void;
  onIncludeOutputsChange: (value: boolean) => void;
  onUpdateNotebook: (updater: (prev: NotebookDocument) => NotebookDocument) => void;
  onRunCell: (cellId: string) => Promise<void>;
  onRunAll: () => Promise<void>;
  onRestartRuntime: () => Promise<void>;
  onInitializeRuntime: () => void;
  onGoHome: () => void;
  onGoUploadCheck: () => void;
}

export function NotebookEditor({
  notebook,
  runtime,
  runningCellId,
  isRunningAll,
  includeOutputs,
  saveStatusText,
  focusCellId,
  onClearFocusCell,
  onIncludeOutputsChange,
  onUpdateNotebook,
  onRunCell,
  onRunAll,
  onRestartRuntime,
  onInitializeRuntime,
  onGoHome,
  onGoUploadCheck,
}: NotebookEditorProps) {
  const [activeCellId, setActiveCellId] = useState<string | null>(
    notebook.cells[0]?.id ?? null
  );
  const [editingMarkdownIds, setEditingMarkdownIds] = useState<Record<string, boolean>>({});
  const [showToc, setShowToc] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const cellElementRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Scroll to a specific cell when jumping from Screen 3 Reproducibility Inspector
  useEffect(() => {
    if (!focusCellId) return;
    setActiveCellId(focusCellId);
    const el = cellElementRefs.current[focusCellId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const timer = window.setTimeout(() => {
      onClearFocusCell();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [focusCellId, onClearFocusCell]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const tocItems = useMemo<TocItem[]>(() => {
    const items: TocItem[] = [];
    notebook.cells.forEach((cell) => {
      if (cell.cell_type !== 'markdown') return;
      const lines = cell.source.split('\n');
      for (const line of lines) {
        const match = /^(#{1,3})\s+(.+)$/.exec(line.trim());
        if (match) {
          items.push({
            cellId: cell.id,
            level: match[1].length,
            text: match[2].replace(/[*_`]/g, '').trim(),
          });
        }
      }
    });
    return items;
  }, [notebook.cells]);

  const handleRename = (newName: string) => {
    onUpdateNotebook((prev) => ({
      ...prev,
      name: newName,
      updatedAt: Date.now(),
    }));
  };

  const handleAddCell = (type: CellType, insertAtIndex?: number) => {
    const newCell: NotebookCell = {
      id: generateCellId(),
      cell_type: type,
      source: '',
      execution_count: null,
      outputs: [],
    };

    onUpdateNotebook((prev) => {
      const nextCells = [...prev.cells];
      const targetIndex =
        insertAtIndex !== undefined ? insertAtIndex : nextCells.length;
      nextCells.splice(targetIndex, 0, newCell);
      return {
        ...prev,
        cells: nextCells,
        updatedAt: Date.now(),
      };
    });

    setActiveCellId(newCell.id);
    if (type === 'markdown') {
      setEditingMarkdownIds((prev) => ({ ...prev, [newCell.id]: true }));
    }
  };

  const handleUpdateCellSource = (cellId: string, source: string) => {
    onUpdateNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) => (c.id === cellId ? { ...c, source } : c)),
      updatedAt: Date.now(),
    }));
  };

  const handleMoveCell = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= notebook.cells.length) return;
    onUpdateNotebook((prev) => {
      const nextCells = [...prev.cells];
      const [moved] = nextCells.splice(index, 1);
      nextCells.splice(targetIndex, 0, moved);
      return {
        ...prev,
        cells: nextCells,
        updatedAt: Date.now(),
      };
    });
  };

  const handleDeleteCell = (cellId: string) => {
    onUpdateNotebook((prev) => {
      const remaining = prev.cells.filter((c) => c.id !== cellId);
      const nextCells: NotebookCell[] =
        remaining.length > 0
          ? remaining
          : [
              {
                id: generateCellId(),
                cell_type: 'code',
                source: '',
                execution_count: null,
                outputs: [],
              },
            ];
      return {
        ...prev,
        cells: nextCells,
        updatedAt: Date.now(),
      };
    });
  };

  const handleClearCellOutput = (cellId: string) => {
    onUpdateNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) =>
        c.id === cellId ? { ...c, outputs: [], execution_count: null } : c
      ),
      updatedAt: Date.now(),
    }));
  };

  const handleClearAllOutputs = () => {
    onUpdateNotebook((prev) => ({
      ...prev,
      cells: prev.cells.map((c) =>
        c.cell_type === 'code' ? { ...c, outputs: [], execution_count: null } : c
      ),
      updatedAt: Date.now(),
    }));
    showToast('모든 셀 출력을 비웠습니다.');
  };

  const handleDownloadIpynb = () => {
    const savedName = downloadIpynb(notebook, includeOutputs);
    showToast(
      `${savedName} 저장 완료 (${includeOutputs ? '출력 포함' : '출력 제외'})`
    );
  };

  const handleCodeKeyDown = async (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    cell: NotebookCell,
    index: number
  ) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated =
        cell.source.substring(0, start) + '    ' + cell.source.substring(end);
      handleUpdateCellSource(cell.id, updated);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
      return;
    }

    if (e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      await onRunCell(cell.id);
      if (e.shiftKey && index + 1 < notebook.cells.length) {
        setActiveCellId(notebook.cells[index + 1].id);
      }
    }
  };

  const renderMarkdownHtml = (source: string): string => {
    const rawHtml = marked.parse(source || '', { async: false }) as string;
    return DOMPurify.sanitize(rawHtml, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed'],
    });
  };

  const isBusy = isRunningAll || runningCellId !== null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      {/* Primary Editor Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#DADCE0]">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          {/* Left: Home + Editable File Name + Auto-save text */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onGoHome}
              title="시작 화면으로 돌아가기"
              className="hover:opacity-85 transition-opacity cursor-pointer shrink-0"
            >
              <ColabNoteLogo compact />
            </button>

            <span className="text-[#DADCE0] select-none shrink-0" aria-hidden="true">
              /
            </span>

            <input
              type="text"
              value={notebook.name}
              onChange={(e) => handleRename(e.target.value)}
              aria-label="노트북 파일 이름"
              className="text-sm font-semibold text-[#1F2328] bg-transparent border border-transparent hover:border-[#DADCE0] focus:border-[#E8710A] focus:bg-white rounded-md px-2 py-1 outline-none transition-colors min-w-[140px] max-w-[300px] w-full truncate"
            />

            <span className="hidden md:inline text-xs text-[#5F6368] whitespace-nowrap shrink-0">
              {saveStatusText}
            </span>
          </div>

          {/* Right: Runtime Status + Run All + Save .ipynb + Pre-upload Check */}
          <div className="flex items-center gap-2 shrink-0">
            <RuntimeStatusIndicator
              runtime={runtime}
              onInitialize={onInitializeRuntime}
              showDetail
            />

            <button
              type="button"
              onClick={async () => {
                await onRestartRuntime();
                showToast('Python 런타임 변수를 초기화했습니다.');
              }}
              disabled={isBusy || runtime.status === 'loading'}
              title="런타임 다시 시작 (공유 변수 초기화)"
              aria-label="런타임 다시 시작"
              className="p-2 rounded-md border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-[#5F6368] hover:text-[#1F2328] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onRunAll}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-xs font-semibold text-[#1F2328] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isRunningAll ? (
                <Loader2 className="w-3.5 h-3.5 text-[#E8710A] animate-spin" />
              ) : (
                <PlayCircle className="w-3.5 h-3.5 text-[#E8710A]" />
              )}
              <span>전체 실행</span>
            </button>

            <div className="hidden sm:flex items-center rounded-md border border-[#DADCE0] bg-white overflow-hidden shrink-0">
              <label
                title="체크 해제 시 코드와 마크다운만 깨끗하게 저장합니다"
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#3C4043] border-r border-[#ECEFF2] cursor-pointer select-none hover:bg-[#F8F9FA] whitespace-nowrap"
              >
                <input
                  type="checkbox"
                  checked={includeOutputs}
                  onChange={(e) => onIncludeOutputsChange(e.target.checked)}
                  className="accent-[#E8710A] w-3.5 h-3.5 cursor-pointer"
                />
                <span>출력 포함</span>
              </label>
              <button
                type="button"
                onClick={handleDownloadIpynb}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 hover:bg-[#F8F9FA] text-xs font-semibold text-[#1F2328] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#5F6368]" />
                <span>.ipynb 저장</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onGoUploadCheck}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#E8710A] hover:bg-[#CF6000] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>업로드 전 확인</span>
            </button>
          </div>
        </div>

        {/* Secondary Colab-style Cell Action Bar */}
        <div className="px-4 h-10 border-t border-[#ECEFF2] bg-[#FAFAFA] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowToc((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showToc
                  ? 'bg-[#FFF4E0] text-[#B45309]'
                  : 'text-[#5F6368] hover:bg-[#ECEFF2] hover:text-[#1F2328]'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>목차</span>
            </button>

            <span className="h-4 w-px bg-[#DADCE0]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => handleAddCell('code')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#3C4043] hover:bg-[#ECEFF2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#E8710A]" />
              <span>코드</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddCell('markdown')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#3C4043] hover:bg-[#ECEFF2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#5F6368]" />
              <span>텍스트</span>
            </button>

            <span className="h-4 w-px bg-[#DADCE0] hidden sm:inline-block" aria-hidden="true" />

            <button
              type="button"
              onClick={handleClearAllOutputs}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#5F6368] hover:bg-[#ECEFF2] hover:text-[#1F2328] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>출력 모두 지우기</span>
            </button>

            {/* Mobile Save shortcut */}
            <button
              type="button"
              onClick={handleDownloadIpynb}
              className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-[#3C4043] hover:bg-[#ECEFF2] cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.ipynb</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs text-[#5F6368] tabular-nums">
            <span>셀 {notebook.cells.length}개</span>
            <span aria-hidden="true">·</span>
            <span>Shift+Enter로 실행</span>
          </div>
        </div>
      </header>

      {/* Save Toast Banner */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1F2328] text-white text-xs font-medium shadow-lg">
          <Check className="w-4 h-4 text-[#F9AB00] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Workspace: Optional TOC + Centered Notebook Canvas */}
      <div className="flex-1 flex min-h-0">
        {showToc && (
          <aside
            aria-label="노트북 목차"
            className="hidden lg:flex flex-col w-60 shrink-0 border-r border-[#E5E7EB] bg-white px-4 py-5 sticky top-24 self-start max-h-[calc(100vh-6rem)] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-[#5F6368]">목차</h2>
              <button
                type="button"
                onClick={() => setShowToc(false)}
                aria-label="목차 닫기"
                className="text-[#80868B] hover:text-[#1F2328] p-0.5 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {tocItems.length === 0 ? (
              <p className="text-xs text-[#80868B] leading-relaxed">
                텍스트 셀에 <code className="font-mono"># 제목</code>을 입력하면 목차가 자동으로 생성됩니다.
              </p>
            ) : (
              <nav className="space-y-1">
                {tocItems.map((item, i) => (
                  <button
                    key={`${item.cellId}_${i}`}
                    type="button"
                    onClick={() => {
                      setActiveCellId(item.cellId);
                      cellElementRefs.current[item.cellId]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                    }}
                    className={`w-full text-left text-xs py-1.5 px-2 rounded hover:bg-[#FFF8EB] hover:text-[#B45309] transition-colors truncate cursor-pointer ${
                      activeCellId === item.cellId
                        ? 'bg-[#FFF8EB] text-[#B45309] font-semibold'
                        : 'text-[#3C4043]'
                    }`}
                    style={{ paddingLeft: `${(item.level - 1) * 12 + 8}px` }}
                  >
                    {item.text}
                  </button>
                ))}
              </nav>
            )}

            <div className="mt-6 pt-4 border-t border-[#ECEFF2] text-[11px] text-[#5F6368] space-y-1.5">
              <div>실행 환경: Pyodide (브라우저)</div>
              <div>기본 패키지: numpy · pandas · matplotlib</div>
              <div>저장 형식: nbformat 4.5 (.ipynb)</div>
            </div>
          </aside>
        )}

        {/* Notebook Cells Column */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6">
          <div className="max-w-4xl mx-auto space-y-3">
            {notebook.cells.map((cell, index) => {
              const isActive = activeCellId === cell.id;
              const isRunningThis = runningCellId === cell.id;
              const isMarkdown = cell.cell_type === 'markdown';
              const isEditingMd =
                isMarkdown && (Boolean(editingMarkdownIds[cell.id]) || cell.source.trim() === '');

              return (
                <div
                  key={cell.id}
                  ref={(el) => {
                    cellElementRefs.current[cell.id] = el;
                  }}
                  onClick={() => setActiveCellId(cell.id)}
                  className="group relative"
                >
                  {/* Cell Card */}
                  <div
                    className={`rounded-lg bg-white border transition-colors ${
                      isActive
                        ? 'border-[#E8710A] shadow-[0_1px_4px_rgba(232,113,10,0.12)]'
                        : 'border-[#DADCE0] hover:border-[#BDC1C6]'
                    }`}
                  >
                    {/* Cell Top Action Strip */}
                    <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#F1F3F4] bg-[#FAFAFA] rounded-t-lg">
                      <div className="flex items-center gap-2 text-[11px] text-[#5F6368] tabular-nums">
                        {isMarkdown ? (
                          <Type className="w-3.5 h-3.5 text-[#5F6368]" />
                        ) : (
                          <Code2 className="w-3.5 h-3.5 text-[#E8710A]" />
                        )}
                        <span className="font-medium text-[#3C4043]">
                          {isMarkdown ? '텍스트' : '코드'} #{index + 1}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {isMarkdown && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingMarkdownIds((prev) => ({
                                ...prev,
                                [cell.id]: !isEditingMd,
                              }));
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-[#3C4043] hover:bg-[#ECEFF2] transition-colors cursor-pointer"
                          >
                            {isEditingMd ? (
                              <>
                                <Eye className="w-3 h-3" />
                                <span>미리보기</span>
                              </>
                            ) : (
                              <>
                                <Edit3 className="w-3 h-3" />
                                <span>편집</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveCell(index, -1);
                          }}
                          disabled={index === 0}
                          title="위로 이동"
                          aria-label="셀 위로 이동"
                          className="p-1 rounded text-[#5F6368] hover:bg-[#ECEFF2] hover:text-[#1F2328] disabled:opacity-30 transition-colors cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveCell(index, 1);
                          }}
                          disabled={index === notebook.cells.length - 1}
                          title="아래로 이동"
                          aria-label="셀 아래로 이동"
                          className="p-1 rounded text-[#5F6368] hover:bg-[#ECEFF2] hover:text-[#1F2328] disabled:opacity-30 transition-colors cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCell(cell.id);
                          }}
                          title="셀 삭제"
                          aria-label="셀 삭제"
                          className="p-1 rounded text-[#5F6368] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Cell Body */}
                    {isMarkdown ? (
                      <div className="px-5 py-4">
                        {isEditingMd ? (
                          <div>
                            <AutoResizeTextarea
                              value={cell.source}
                              onChange={(val) => handleUpdateCellSource(cell.id, val)}
                              onKeyDown={(e) => {
                                if ((e.key === 'Enter' && e.shiftKey) || e.key === 'Escape') {
                                  e.preventDefault();
                                  setEditingMarkdownIds((prev) => ({
                                    ...prev,
                                    [cell.id]: false,
                                  }));
                                }
                              }}
                              onFocus={() => setActiveCellId(cell.id)}
                              placeholder="마크다운으로 연구 설명, 수식 안내, 데이터 출처를 작성하세요... (Shift+Enter로 미리보기)"
                              ariaLabel={`텍스트 셀 ${index + 1} 편집기`}
                              className="w-full resize-none font-mono text-[13.5px] leading-relaxed text-[#1F2328] bg-[#FAFAFA] border border-[#E5E7EB] focus:border-[#E8710A] rounded-md p-3 outline-none"
                            />
                            <div className="mt-2 flex items-center justify-between text-[11px] text-[#5F6368]">
                              <span>Markdown 문법 지원 (# 제목, **굵게**, 목록, 코드 블록)</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingMarkdownIds((prev) => ({
                                    ...prev,
                                    [cell.id]: false,
                                  }));
                                }}
                                className="px-2.5 py-1 rounded bg-[#1F2328] text-white font-medium hover:bg-[#374151] cursor-pointer"
                              >
                                편집 완료
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onDoubleClick={() =>
                              setEditingMarkdownIds((prev) => ({
                                ...prev,
                                [cell.id]: true,
                              }))
                            }
                            title="더블클릭하여 마크다운 편집"
                            className="colab-markdown cursor-text"
                            dangerouslySetInnerHTML={{
                              __html: renderMarkdownHtml(cell.source),
                            }}
                          />
                        )}
                      </div>
                    ) : (
                      /* Code Cell Layout: Left Play Gutter + Code Editor */
                      <div>
                        <div className="flex items-stretch">
                          {/* Left Execution Gutter */}
                          <div className="w-16 shrink-0 flex flex-col items-center pt-3 pb-3 border-r border-[#F1F3F4] bg-[#FCFCFD] select-none">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRunCell(cell.id);
                              }}
                              disabled={isBusy}
                              title="셀 실행 (Shift+Enter)"
                              aria-label={`코드 셀 ${index + 1} 실행`}
                              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
                                isRunningThis
                                  ? 'bg-[#FFF4E0] text-[#E8710A]'
                                  : 'bg-[#1F2328] hover:bg-[#E8710A] text-white'
                              }`}
                            >
                              {isRunningThis ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Play className="w-3.5 h-3.5 ml-0.5 fill-current" />
                              )}
                            </button>
                            <span className="mt-1.5 font-mono text-[11px] text-[#5F6368] tabular-nums">
                              [{isRunningThis ? '*' : cell.execution_count ?? ' '}]
                            </span>
                          </div>

                          {/* Code Editor Textarea */}
                          <div className="flex-1 min-w-0 bg-[#FCFCFD] p-3">
                            <AutoResizeTextarea
                              value={cell.source}
                              onChange={(val) => handleUpdateCellSource(cell.id, val)}
                              onKeyDown={(e) => handleCodeKeyDown(e, cell, index)}
                              onFocus={() => setActiveCellId(cell.id)}
                              placeholder="# Python 코드를 입력하세요 (Shift+Enter로 실행)"
                              ariaLabel={`코드 셀 ${index + 1} 편집기`}
                              className="w-full resize-none font-mono text-[13.5px] leading-[1.6] text-[#1F2328] bg-transparent outline-none"
                            />
                          </div>
                        </div>

                        {/* Cell Output Area */}
                        {cell.outputs.length > 0 && (
                          <div className="border-t border-[#ECEFF2] bg-white rounded-b-lg flex items-start">
                            <div className="w-16 shrink-0 flex flex-col items-center pt-3 pb-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleClearCellOutput(cell.id);
                                }}
                                title="이 셀의 출력 지우기"
                                aria-label="셀 출력 지우기"
                                className="p-1 rounded text-[#9AA0A6] hover:text-[#5F6368] hover:bg-[#F1F3F4] transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex-1 min-w-0 px-3 py-3 overflow-x-auto">
                              <CellOutputView outputs={cell.outputs} />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Subtle Between-Cell Insert Bar on Hover */}
                  <div className="h-5 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <div className="inline-flex items-center gap-1.5 bg-[#F8F9FA] px-2">
                      <button
                        type="button"
                        onClick={() => handleAddCell('code', index + 1)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#DADCE0] bg-white hover:border-[#E8710A] hover:text-[#C25900] text-[11px] font-medium text-[#5F6368] transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>코드</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddCell('markdown', index + 1)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#DADCE0] bg-white hover:border-[#E8710A] hover:text-[#C25900] text-[11px] font-medium text-[#5F6368] transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>텍스트</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Bottom Add Cell Controls */}
            <div className="pt-2 pb-16 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleAddCell('code')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#DADCE0] bg-white hover:border-[#E8710A] hover:text-[#C25900] text-xs font-semibold text-[#3C4043] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#E8710A]" />
                <span>코드 셀 추가</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddCell('markdown')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#DADCE0] bg-white hover:border-[#E8710A] hover:text-[#C25900] text-xs font-semibold text-[#3C4043] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#5F6368]" />
                <span>텍스트 셀 추가</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
