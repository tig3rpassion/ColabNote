import { AuditCategory, AuditWarning, NotebookDocument } from '../types/notebook';

interface AuditRule {
  category: AuditCategory;
  categoryLabel: string;
  pattern: RegExp;
  fixHint: string;
}

export const AUDIT_RULE_META: ReadonlyArray<{
  category: AuditCategory;
  label: string;
  description: string;
}> = [
  {
    category: 'local_path',
    label: '로컬 절대 경로',
    description: '/Users/, C:\\, /home/ 등 개인 PC 전용 경로 검출',
  },
  {
    category: 'pip_install',
    label: '패키지 설치 명령',
    description: '!pip, %pip 설치 구문 및 버전 고정 여부 점검',
  },
  {
    category: 'google_colab',
    label: 'google.colab 임포트',
    description: 'Colab 전용 모듈(drive, files 등) 의존성 점검',
  },
  {
    category: 'data_file_read',
    label: '외부 데이터 읽기',
    description: 'read_csv, read_excel, open() 등 외부 파일 의존성 점검',
  },
  {
    category: 'gpu_cuda',
    label: 'GPU(CUDA) 사용',
    description: 'cuda, GPU 디바이스 지정 코드의 런타임 설정 안내 확인',
  },
];

const AUDIT_RULES: AuditRule[] = [
  {
    category: 'local_path',
    categoryLabel: '로컬 절대 경로',
    pattern: /(\/Users\/|\/home\/|\/Volumes\/|[A-Za-z]:\\|[A-Za-z]:\/)/,
    fixHint:
      '상대 경로("./data/...")로 수정하거나 Google Drive 마운트 경로 안내를 상단 텍스트 셀에 추가하세요.',
  },
  {
    category: 'pip_install',
    categoryLabel: '패키지 설치 명령 (!pip / %pip)',
    pattern: /^\s*(!|%)(pip|pip3)\s+/i,
    fixHint:
      'Colab 재실행 시 버전 충돌을 막으려면 패키지 버전을 고정(예: pandas==2.2.2)해 첫 번째 셀에 모아 두세요.',
  },
  {
    category: 'google_colab',
    categoryLabel: 'google.colab 전용 임포트',
    pattern: /\b(from\s+google\.colab\b|import\s+google\.colab\b)/,
    fixHint:
      '로컬과 Colab 모두에서 실행하려면 try/except ImportError 분기로 감싸고 대체 경로를 안내하세요.',
  },
  {
    category: 'data_file_read',
    categoryLabel: '외부 데이터 파일 읽기',
    pattern:
      /\b(read_csv|read_excel|read_json|read_parquet|read_table|read_feather|read_pickle|np\.load|np\.loadtxt|np\.genfromtxt|pickle\.load|joblib\.load|torch\.load)\s*\(|\bopen\s*\([^)]*['"`]/,
    fixHint:
      '지도교수님이 데이터 파일에 접근할 수 있도록 공유 Drive 폴더 위치와 파일명을 상단 텍스트 셀에 명시하세요.',
  },
  {
    category: 'gpu_cuda',
    categoryLabel: 'GPU(CUDA) 하드웨어 의존',
    pattern:
      /\b(torch\.cuda|\.cuda\s*\(|\.to\s*\(\s*['"]cuda|device\s*=\s*['"]cuda|list_physical_devices\s*\(\s*['"]GPU)/i,
    fixHint:
      'Colab 메뉴에서 "런타임 > 런타임 유형 변경 > T4 GPU" 설정이 필요함을 노트북 상단에 안내하세요.',
  },
];

export function inspectNotebookForColab(notebook: NotebookDocument): AuditWarning[] {
  const warnings: AuditWarning[] = [];

  notebook.cells.forEach((cell, idx) => {
    if (cell.cell_type !== 'code') return;

    const lines = cell.source.split('\n');
    const seenRuleInCell = new Set<string>();

    lines.forEach((rawLine, lineIdx) => {
      const trimmed = rawLine.trim();
      if (!trimmed) return;
      // Ignore pure Python comments so explanatory comments do not produce false positives
      if (trimmed.startsWith('#')) return;

      for (const rule of AUDIT_RULES) {
        if (rule.pattern.test(rawLine)) {
          const dedupeKey = `${cell.id}:${rule.category}`;
          if (seenRuleInCell.has(dedupeKey)) continue;
          seenRuleInCell.add(dedupeKey);

          warnings.push({
            id: `${cell.id}_${rule.category}_${lineIdx + 1}`,
            cellId: cell.id,
            cellIndex: idx + 1,
            category: rule.category,
            categoryLabel: rule.categoryLabel,
            matchedLine: trimmed.length > 92 ? `${trimmed.slice(0, 92)}…` : trimmed,
            lineNumber: lineIdx + 1,
            fixHint: rule.fixHint,
          });
        }
      }
    });
  });

  return warnings;
}
