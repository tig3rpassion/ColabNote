import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CloudUpload,
  FileCode2,
  FolderOpen,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { RuntimeSnapshot } from '../lib/pyodideRunner';
import { formatKoreanDateTime } from '../lib/storage';
import { RecentNotebookMeta } from '../types/notebook';
import { ColabNoteLogo, RuntimeStatusIndicator } from './BrandMark';

interface StartScreenProps {
  runtime: RuntimeSnapshot;
  recentNotebooks: RecentNotebookMeta[];
  onInitializeRuntime: () => void;
  onCreateNew: () => void;
  onOpenSample: () => void;
  onOpenIpynbFile: (file: File) => Promise<void>;
  onOpenRecent: (id: string) => void;
  onDeleteRecent: (id: string) => void;
  onGoToUploadFromStart: (id?: string) => void;
}

export function StartScreen({
  runtime,
  recentNotebooks,
  onInitializeRuntime,
  onCreateNew,
  onOpenSample,
  onOpenIpynbFile,
  onOpenRecent,
  onDeleteRecent,
  onGoToUploadFromStart,
}: StartScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setFileError(null);
    try {
      await onOpenIpynbFile(file);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : '파일을 여는 중 오류가 발생했습니다.');
    }
  };

  const handleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await handleFileSelected(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    await handleFileSelected(file);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-[#DADCE0]">
        <div className="max-w-6xl mx-auto px-6 h-15 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <ColabNoteLogo />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <RuntimeStatusIndicator
              runtime={runtime}
              onInitialize={onInitializeRuntime}
              showDetail
            />
            <button
              type="button"
              onClick={() => onGoToUploadFromStart()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E8710A] hover:bg-[#CF6000] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CloudUpload className="w-4 h-4" />
              <span>Drive 업로드</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10">
        {/* Intro Heading */}
        <section className="mb-8">
          <h1
            className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1F2328] mb-2"
            style={{ textWrap: 'balance' }}
          >
            로컬에서 실행하고 Colab 형식으로 공유하는 연구 노트
          </h1>
          <p className="text-[15px] text-[#5F6368] max-w-2xl leading-relaxed">
            브라우저 안에서 Python(numpy·pandas·matplotlib)을 바로 실행하고, 표준{' '}
            <code className="font-mono text-[13px] text-[#B45309] bg-[#FFF4E0] px-1.5 py-0.5 rounded">
              .ipynb
            </code>{' '}
            파일로 저장해 지도교수님이 Google Colab에서 그대로 재실행할 수 있도록 점검합니다.
          </p>
        </section>

        {/* File Error Alert */}
        {fileError && (
          <div className="mb-6 flex items-start gap-3 px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1">{fileError}</div>
            <button
              type="button"
              onClick={() => setFileError(null)}
              className="text-xs font-medium underline cursor-pointer whitespace-nowrap"
            >
              닫기
            </button>
          </div>
        )}

        {/* Primary Action Grid */}
        <section aria-label="노트북 시작하기" className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          {/* 1. 새 노트 만들기 */}
          <button
            type="button"
            onClick={onCreateNew}
            className="group text-left p-6 rounded-xl bg-white border border-[#DADCE0] hover:border-[#E8710A] transition-colors cursor-pointer flex flex-col justify-between min-h-[164px]"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#FFF4E0] text-[#E8710A] flex items-center justify-center mb-4 group-hover:bg-[#E8710A] group-hover:text-white transition-colors">
                <Plus className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#1F2328] mb-1.5">새 노트 만들기</h2>
              <p className="text-sm text-[#5F6368] leading-relaxed">
                코드 셀과 마크다운 설명 셀이 준비된 빈 Python 연구 노트를 새로 시작합니다.
              </p>
            </div>
            <div className="mt-4 text-xs font-semibold text-[#E8710A]">
              편집기 바로 열기 →
            </div>
          </button>

          {/* 2. .ipynb 열기 */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`group text-left p-6 rounded-xl bg-white border transition-colors cursor-pointer flex flex-col justify-between min-h-[164px] ${
              isDragging
                ? 'border-[#E8710A] bg-[#FFF8EB]'
                : 'border-[#DADCE0] hover:border-[#E8710A]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".ipynb,.json"
              onChange={handleInputChange}
              className="hidden"
            />
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#F1F3F4] text-[#3C4043] flex items-center justify-center mb-4 group-hover:bg-[#FFF4E0] group-hover:text-[#E8710A] transition-colors">
                <FolderOpen className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#1F2328] mb-1.5">.ipynb 열기</h2>
              <p className="text-sm text-[#5F6368] leading-relaxed">
                Jupyter나 Colab에서 작성한 표준 .ipynb 파일을 불러와 셀과 기존 출력을 확인합니다.
              </p>
            </div>
            <div className="mt-4 text-xs font-medium text-[#5F6368]">
              클릭하거나 파일을 이곳에 끌어놓기
            </div>
          </div>

          {/* 3. 예제 노트북 열기 */}
          <button
            type="button"
            onClick={onOpenSample}
            className="group text-left p-6 rounded-xl bg-white border border-[#DADCE0] hover:border-[#E8710A] transition-colors cursor-pointer flex flex-col justify-between min-h-[164px]"
          >
            <div>
              <div className="w-10 h-10 rounded-lg bg-[#FEF7E0] text-[#B45309] flex items-center justify-center mb-4 group-hover:bg-[#F9AB00] group-hover:text-white transition-colors">
                <BookOpen className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[#1F2328] mb-1.5">예제 노트북 열기</h2>
              <p className="text-sm text-[#5F6368] leading-relaxed">
                체육 수업 만족도 예제(30명 가상 데이터 · pandas 기술통계 표 · 학년별 막대그래프)로 바로 시연합니다.
              </p>
            </div>
            <div className="mt-4 text-xs font-semibold text-[#B45309]">
              체육_수업_만족도_예제.ipynb 열기 →
            </div>
          </button>
        </section>

        {/* Recent Notebooks Section */}
        <section aria-labelledby="recent-work-heading">
          <div className="flex items-center justify-between mb-3">
            <h2 id="recent-work-heading" className="text-base font-semibold text-[#1F2328]">
              최근 작업
            </h2>
            <span className="text-xs text-[#5F6368] tabular-nums">
              브라우저 로컬 저장 · 총 {recentNotebooks.length}개
            </span>
          </div>

          <div className="bg-white rounded-xl border border-[#DADCE0] overflow-hidden">
            {recentNotebooks.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <FileCode2 className="w-8 h-8 text-[#9AA0A6] mx-auto mb-3" />
                <p className="text-sm font-medium text-[#3C4043] mb-1">
                  아직 저장된 최근 작업이 없습니다
                </p>
                <p className="text-xs text-[#5F6368] mb-5">
                  새 노트를 만들거나 예제 노트북을 열면 모든 변경 사항이 이 브라우저에 자동 저장됩니다.
                </p>
                <button
                  type="button"
                  onClick={onOpenSample}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-sm font-medium text-[#1F2328] transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#E8710A]" />
                  <span>체육 수업 만족도 예제로 시작하기</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#ECEFF2]">
                {recentNotebooks.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 hover:bg-[#FFFBF2] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenRecent(item.id)}
                      className="flex items-start sm:items-center gap-3.5 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <FileCode2 className="w-5 h-5 text-[#E8710A] shrink-0 mt-0.5 sm:mt-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1F2328] truncate">
                          {item.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5F6368] mt-0.5 tabular-nums">
                          <span>셀 {item.cellCount}개</span>
                          <span aria-hidden="true">·</span>
                          <span>코드 {item.codeCellCount}</span>
                          <span aria-hidden="true">·</span>
                          <span>텍스트 {item.markdownCellCount}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatKoreanDateTime(item.updatedAt)}</span>
                          {item.isSample && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#B45309]">내장 예제</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => onGoToUploadFromStart(item.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#DADCE0] bg-white hover:border-[#E8710A] hover:text-[#C25900] text-xs font-medium text-[#3C4043] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>업로드 전 확인</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecent(item.id)}
                        title="최근 목록에서 삭제"
                        aria-label={`${item.name} 삭제`}
                        className="p-1.5 rounded-md text-[#80868B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#5F6368]">
          <span>ColabNote 웹 프로토타입 · 모든 노트북은 브라우저 localStorage에만 저장됩니다</span>
          <span>표준 nbformat 4.5 (.ipynb) 호환 · Pyodide 브라우저 Python 실행</span>
        </div>
      </footer>
    </div>
  );
}
