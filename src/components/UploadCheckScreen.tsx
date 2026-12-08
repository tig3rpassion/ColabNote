import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  CloudOff,
  Download,
  ExternalLink,
  Folder,
  Home,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { AUDIT_RULE_META, inspectNotebookForColab } from '../lib/inspector';
import { downloadIpynb, ensureIpynbFilename } from '../lib/nbformat';
import { NotebookDocument } from '../types/notebook';
import { ColabNoteLogo } from './BrandMark';

interface UploadCheckScreenProps {
  notebook: NotebookDocument;
  includeOutputs: boolean;
  onIncludeOutputsChange: (value: boolean) => void;
  onUpdateNotebook: (updater: (prev: NotebookDocument) => NotebookDocument) => void;
  onBackToEditor: (cellId?: string) => void;
  onGoHome: () => void;
}

const CHECKLIST_ITEMS = [
  {
    id: 'privacy',
    number: '①',
    title: '개인정보·민감 연구자료가 코드와 출력에 없음',
    description:
      '연구 참여자 실명, 학번, 연락처, API 키 등 비공개 정보가 코드와 실행 결과 표에 남지 않았는지 확인했습니다.',
  },
  {
    id: 'data_access',
    number: '②',
    title: '데이터 파일과 경로를 지도교수님이 접근할 수 있게 안내함',
    description:
      '외부 데이터 파일을 쓰는 경우 공유 폴더 위치·경로를 텍스트 셀에 적었거나, 코드 내에서 데이터를 생성합니다.',
  },
  {
    id: 'packages',
    number: '③',
    title: '패키지 설치 방법과 버전을 노트북에 기록함',
    description:
      'Colab 기본 패키지 외 추가 라이브러리가 필요할 경우 설치 명령과 버전을 상단 셀에 명시했습니다.',
  },
] as const;

export function UploadCheckScreen({
  notebook,
  includeOutputs,
  onIncludeOutputsChange,
  onUpdateNotebook,
  onBackToEditor,
  onGoHome,
}: UploadCheckScreenProps) {
  const [checks, setChecks] = useState<Record<string, boolean>>({
    privacy: false,
    data_access: false,
    packages: false,
  });
  const [downloadedFileName, setDownloadedFileName] = useState<string | null>(null);

  const warnings = useMemo(() => inspectNotebookForColab(notebook), [notebook]);

  const codeCellCount = notebook.cells.filter((c) => c.cell_type === 'code').length;
  const markdownCellCount = notebook.cells.length - codeCellCount;
  const outputCount = notebook.cells.reduce((acc, cell) => acc + cell.outputs.length, 0);

  const checkedCount = Object.values(checks).filter(Boolean).length;
  const allChecked = checkedCount === CHECKLIST_ITEMS.length;

  const handleToggleCheck = (id: string) => {
    setChecks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDriveFolderChange = (folder: string) => {
    onUpdateNotebook((prev) => ({
      ...prev,
      driveFolder: folder,
      updatedAt: Date.now(),
    }));
  };

  const handleDownloadAndDeliver = () => {
    if (!allChecked) return;
    const savedName = downloadIpynb(notebook, includeOutputs);
    setDownloadedFileName(savedName);
  };

  const warningCategoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    warnings.forEach((w) => {
      map.set(w.category, (map.get(w.category) ?? 0) + 1);
    });
    return map;
  }, [warnings]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-[#DADCE0]">
        <div className="max-w-6xl mx-auto px-6 h-15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onGoHome}
              className="hover:opacity-85 transition-opacity cursor-pointer shrink-0"
              title="시작 화면으로"
            >
              <ColabNoteLogo compact />
            </button>
            <span className="text-[#DADCE0] select-none" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-semibold text-[#1F2328] truncate">
              업로드 전 확인
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onBackToEditor()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-xs font-medium text-[#1F2328] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>노트북으로 돌아가기</span>
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#5F6368] hover:bg-[#F1F3F4] hover:text-[#1F2328] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span>시작 화면</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8">
        <div className="mb-6">
          <h1
            className="text-2xl font-bold tracking-tight text-[#1F2328] mb-1.5"
            style={{ textWrap: 'balance' }}
          >
            지도교수님께 전달하기 전 최종 점검
          </h1>
          <p className="text-sm text-[#5F6368]">
            Google Colab에서 오류 없이 재실행될 수 있도록 파일 설정, 코드 재실행 점검, 필수 확인 항목을 검토합니다.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Summary + 3 Checkboxes + Deliver Action + Prototype Drive Notice */}
          <div className="lg:col-span-7 space-y-5">
            {/* 1. Notebook & Delivery Info */}
            <section className="bg-white rounded-xl border border-[#DADCE0] p-6">
              <h2 className="text-sm font-semibold text-[#1F2328] mb-4">전달 파일 정보</h2>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#ECEFF2]">
                <div>
                  <dt className="text-xs text-[#5F6368] mb-1">파일 이름</dt>
                  <dd className="text-sm font-semibold text-[#1F2328] font-mono break-all">
                    {ensureIpynbFilename(notebook.name)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#5F6368] mb-1">셀 구성</dt>
                  <dd className="text-sm font-medium text-[#1F2328] tabular-nums">
                    총 {notebook.cells.length}개 · 코드 {codeCellCount} · 텍스트 {markdownCellCount}
                  </dd>
                </div>
              </dl>

              {/* Include Outputs Toggle */}
              <div className="py-4 border-b border-[#ECEFF2] flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#1F2328]">
                    실행 출력 포함 여부
                  </div>
                  <div className="text-xs text-[#5F6368] mt-0.5 tabular-nums">
                    {includeOutputs
                      ? `표·그래프·표준출력 ${outputCount}건을 .ipynb에 함께 기록합니다.`
                      : '실행 출력과 번호를 비우고 코드·마크다운만 깔끔하게 저장합니다.'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeOutputs}
                  onClick={() => onIncludeOutputsChange(!includeOutputs)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    includeOutputs ? 'bg-[#E8710A]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      includeOutputs ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Drive Folder Input */}
              <div className="pt-4">
                <label
                  htmlFor="drive-folder-input"
                  className="block text-sm font-medium text-[#1F2328] mb-1.5"
                >
                  Drive 저장 폴더 이름
                </label>
                <div className="relative">
                  <Folder className="w-4 h-4 text-[#80868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="drive-folder-input"
                    type="text"
                    value={notebook.driveFolder}
                    onChange={(e) => handleDriveFolderChange(e.target.value)}
                    placeholder="예: Colab Notebooks/2026_연구노트"
                    className="w-full pl-9 pr-3 py-2 text-sm text-[#1F2328] bg-[#FAFAFA] border border-[#DADCE0] focus:border-[#E8710A] focus:bg-white rounded-lg outline-none transition-colors"
                  />
                </div>
                <p className="text-xs text-[#5F6368] mt-1.5">
                  Google Drive에 업로드할 때 정리해 둘 대상 폴더 경로를 미리 적어 둡니다.
                </p>
              </div>
            </section>

            {/* 2. Mandatory 3 Checkboxes */}
            <section className="bg-white rounded-xl border border-[#DADCE0] p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#1F2328]">
                  필수 확인 체크리스트
                </h2>
                <span className="text-xs font-medium text-[#5F6368] tabular-nums">
                  {checkedCount} / {CHECKLIST_ITEMS.length} 확인 완료
                </span>
              </div>

              <div className="space-y-3">
                {CHECKLIST_ITEMS.map((item) => {
                  const isChecked = Boolean(checks[item.id]);
                  return (
                    <label
                      key={item.id}
                      className={`flex items-start gap-3 p-3.5 rounded-lg border transition-colors cursor-pointer select-none ${
                        isChecked
                          ? 'border-[#E8710A] bg-[#FFFBF2]'
                          : 'border-[#E5E7EB] bg-white hover:bg-[#FAFAFA]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleCheck(item.id)}
                        className="mt-0.5 w-4 h-4 accent-[#E8710A] cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1F2328]">
                          <span className="text-[#E8710A] font-semibold mr-1.5">
                            {item.number}
                          </span>
                          {item.title}
                        </div>
                        <p className="text-xs text-[#5F6368] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Primary Deliver Button */}
              <div className="mt-5 pt-5 border-t border-[#ECEFF2]">
                <button
                  type="button"
                  disabled={!allChecked}
                  onClick={handleDownloadAndDeliver}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#E8710A] hover:bg-[#CF6000] disabled:bg-[#DADCE0] disabled:text-[#80868B] text-white text-sm font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Download className="w-4 h-4" />
                  <span>저장하고 Colab으로 전달</span>
                </button>
                {!allChecked && (
                  <p className="text-xs text-[#5F6368] text-center mt-2">
                    위 3개 항목을 모두 체크해야 버튼이 활성화됩니다.
                  </p>
                )}
              </div>

              {/* Post-Download Colab Handoff Guidance */}
              {downloadedFileName && (
                <div className="mt-5 p-4 rounded-lg bg-[#FFF8EB] border border-[#F9AB00]">
                  <div className="flex items-start gap-2.5 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                    <div className="text-sm text-[#1F2328]">
                      <span className="font-semibold font-mono">{downloadedFileName}</span> 파일이
                      내려받아졌습니다. 아래 링크에서 Colab을 열어 파일을 업로드하세요.
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 mb-3">
                    <a
                      href="https://colab.research.google.com/#create=true"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E8710A] hover:bg-[#CF6000] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      <span>Google Colab 업로드 페이지 열기</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <a
                      href="https://colab.research.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#DADCE0] bg-white hover:bg-[#FAFAFA] text-xs font-medium text-[#1F2328] transition-colors whitespace-nowrap"
                    >
                      <span>Google Colab 홈</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div className="flex items-start gap-2 text-xs text-[#7C2D12] bg-white/80 border border-[#FDE68A] rounded-md px-3 py-2.5 leading-relaxed">
                    <Info className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-semibold">
                        공유 권한은 자동으로 부여되지 않으니 Drive에서 확인하세요.
                      </strong>{' '}
                      {notebook.driveFolder.trim() && (
                        <span>
                          업로드 후 Drive의{' '}
                          <span className="font-mono font-medium">
                            {notebook.driveFolder.trim()}
                          </span>{' '}
                          폴더(또는 파일)에서 지도교수님 계정으로 공유 권한을 직접 설정해 주세요.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* 3. Direct Google Drive API Upload (Next Version Notice) */}
            <section className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#F1F3F4] text-[#5F6368] flex items-center justify-center shrink-0">
                  <CloudOff className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#3C4043]">
                    Google Drive 자동 업로드
                  </div>
                  <p className="text-xs text-[#5F6368] mt-0.5">
                    다음 버전(구글 계정 연결 필요) · 현재 웹 프로토타입은 로그인 없이 .ipynb 다운로드 후 Colab에 직접 올리는 방식으로 동작합니다.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled
                className="px-3.5 py-2 rounded-md border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-medium text-[#80868B] cursor-not-allowed whitespace-nowrap shrink-0"
              >
                다음 버전(구글 계정 연결 필요)
              </button>
            </section>
          </div>

          {/* Right Column: Reproducibility Inspector Panel */}
          <aside className="lg:col-span-5 bg-white rounded-xl border border-[#DADCE0] p-6">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h2 className="text-sm font-semibold text-[#1F2328] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E8710A]" />
                <span>재실행 점검</span>
              </h2>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  warnings.length === 0 ? 'text-[#15803D]' : 'text-[#B45309]'
                }`}
              >
                {warnings.length === 0 ? '경고 없음' : `주의 ${warnings.length}건`}
              </span>
            </div>
            <p className="text-xs text-[#5F6368] leading-relaxed mb-4">
              노트북의 모든 코드 셀을 정적 검사하여 Colab 재실행 시 문제가 될 수 있는 항목을 자동으로 찾습니다.
            </p>

            {/* Inspection Result List */}
            {warnings.length === 0 ? (
              <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-4 mb-5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-[#166534]">
                      재실행 점검을 모두 통과했습니다
                    </div>
                    <p className="text-xs text-[#166534]/85 mt-1 leading-relaxed">
                      로컬 절대 경로, 외부 파일 의존, 미고정 패키지 설치, Colab 전용 모듈, GPU 설정 누락이 감지되지 않았습니다.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3 mb-5">
                {warnings.map((warning) => (
                  <div
                    key={warning.id}
                    className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        <span>{warning.categoryLabel}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onBackToEditor(warning.cellId)}
                        className="font-mono text-[11px] font-semibold text-[#C25900] hover:underline cursor-pointer tabular-nums whitespace-nowrap"
                      >
                        셀 #{warning.cellIndex} 수정 →
                      </button>
                    </div>

                    <div className="font-mono text-[11.5px] text-[#3C4043] bg-white border border-[#F3E8D2] rounded px-2.5 py-1.5 mb-2 overflow-x-auto whitespace-nowrap">
                      <span className="text-[#80868B] mr-2 tabular-nums">
                        L{warning.lineNumber}
                      </span>
                      {warning.matchedLine}
                    </div>

                    <p className="text-xs text-[#78350F] leading-relaxed">
                      {warning.fixHint}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* 5 Inspected Rules Breakdown */}
            <div className="pt-4 border-t border-[#ECEFF2]">
              <h3 className="text-xs font-semibold text-[#5F6368] mb-2.5">
                검사 항목 (5개 규칙)
              </h3>
              <ul className="space-y-2">
                {AUDIT_RULE_META.map((rule) => {
                  const count = warningCategoryCounts.get(rule.category) ?? 0;
                  return (
                    <li
                      key={rule.category}
                      className="flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#1F2328]">{rule.label}</div>
                        <div className="text-[11px] text-[#5F6368]">{rule.description}</div>
                      </div>
                      <span
                        className={`font-mono text-[11px] font-semibold shrink-0 tabular-nums mt-0.5 ${
                          count === 0 ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        {count === 0 ? '통과' : `${count}건`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
