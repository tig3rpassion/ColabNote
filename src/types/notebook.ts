export type CellType = 'code' | 'markdown';

export interface StreamOutput {
  output_type: 'stream';
  name: 'stdout' | 'stderr';
  text: string;
}

export interface ExecuteResultOutput {
  output_type: 'execute_result';
  execution_count: number | null;
  data: {
    'text/plain'?: string;
    'text/html'?: string;
    'image/png'?: string;
    'image/jpeg'?: string;
  };
  metadata?: Record<string, unknown>;
}

export interface DisplayDataOutput {
  output_type: 'display_data';
  data: {
    'text/plain'?: string;
    'text/html'?: string;
    'image/png'?: string;
    'image/jpeg'?: string;
  };
  metadata?: Record<string, unknown>;
}

export interface ErrorOutput {
  output_type: 'error';
  ename: string;
  evalue: string;
  traceback: string[];
}

export type CellOutput =
  | StreamOutput
  | ExecuteResultOutput
  | DisplayDataOutput
  | ErrorOutput;

export interface NotebookCell {
  id: string;
  cell_type: CellType;
  source: string;
  execution_count: number | null;
  outputs: CellOutput[];
}

export interface NotebookDocument {
  id: string;
  name: string;
  cells: NotebookCell[];
  createdAt: number;
  updatedAt: number;
  driveFolder: string;
  isSample?: boolean;
}

export interface RecentNotebookMeta {
  id: string;
  name: string;
  cellCount: number;
  codeCellCount: number;
  markdownCellCount: number;
  updatedAt: number;
  isSample?: boolean;
}

export type RuntimeStatus = 'idle' | 'loading' | 'ready' | 'running' | 'error';

export type ScreenView = 'start' | 'editor' | 'upload';

export type AuditCategory =
  | 'local_path'
  | 'pip_install'
  | 'google_colab'
  | 'data_file_read'
  | 'gpu_cuda';

export interface AuditWarning {
  id: string;
  cellId: string;
  cellIndex: number; // 1-based cell number
  category: AuditCategory;
  categoryLabel: string;
  matchedLine: string;
  lineNumber: number;
  fixHint: string;
}
