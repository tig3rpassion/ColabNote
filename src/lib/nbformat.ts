import { CellOutput, NotebookCell, NotebookDocument } from '../types/notebook';

export interface NbformatCell {
  id: string;
  cell_type: 'code' | 'markdown';
  metadata: Record<string, unknown>;
  source: string[];
  execution_count?: number | null;
  outputs?: NbformatOutput[];
}

export type NbformatOutput =
  | {
      output_type: 'stream';
      name: 'stdout' | 'stderr';
      text: string[];
    }
  | {
      output_type: 'execute_result';
      execution_count: number | null;
      data: Record<string, string | string[]>;
      metadata: Record<string, unknown>;
    }
  | {
      output_type: 'display_data';
      data: Record<string, string | string[]>;
      metadata: Record<string, unknown>;
    }
  | {
      output_type: 'error';
      ename: string;
      evalue: string;
      traceback: string[];
    };

export interface NbformatDocument {
  nbformat: 4;
  nbformat_minor: 5;
  metadata: {
    kernelspec: {
      display_name: string;
      language: string;
      name: string;
    };
    language_info: {
      name: string;
      version: string;
      mimetype: string;
      file_extension: string;
    };
    colab: {
      name: string;
      provenance: unknown[];
    };
  };
  cells: NbformatCell[];
}

export function generateCellId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 8; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function ensureIpynbFilename(name: string): string {
  const trimmed = name.trim() || '제목_없는_노트북';
  return trimmed.toLowerCase().endsWith('.ipynb') ? trimmed : `${trimmed}.ipynb`;
}

function splitToNbLines(text: string): string[] {
  if (!text) return [];
  const lines = text.split('\n');
  return lines.map((line, index) => (index < lines.length - 1 ? `${line}\n` : line));
}

function joinNbText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item : String(item ?? ''))).join('');
  }
  return '';
}

function normalizeBase64Image(value: unknown): string | undefined {
  const raw = joinNbText(value).replace(/\s+/g, '');
  if (!raw) return undefined;
  return raw.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
}

function serializeOutput(output: CellOutput): NbformatOutput {
  if (output.output_type === 'stream') {
    return {
      output_type: 'stream',
      name: output.name,
      text: splitToNbLines(output.text),
    };
  }

  if (output.output_type === 'error') {
    return {
      output_type: 'error',
      ename: output.ename,
      evalue: output.evalue,
      traceback: output.traceback,
    };
  }

  const data: Record<string, string | string[]> = {};
  if (output.data['text/plain'] !== undefined) {
    data['text/plain'] = splitToNbLines(output.data['text/plain']);
  }
  if (output.data['text/html'] !== undefined) {
    data['text/html'] = splitToNbLines(output.data['text/html']);
  }
  if (output.data['image/png'] !== undefined) {
    data['image/png'] = output.data['image/png'];
  }
  if (output.data['image/jpeg'] !== undefined) {
    data['image/jpeg'] = output.data['image/jpeg'];
  }

  if (output.output_type === 'execute_result') {
    return {
      output_type: 'execute_result',
      execution_count: output.execution_count ?? null,
      data,
      metadata: output.metadata ?? {},
    };
  }

  return {
    output_type: 'display_data',
    data,
    metadata: output.metadata ?? {},
  };
}

export function serializeToIpynb(
  notebook: NotebookDocument,
  includeOutputs: boolean
): NbformatDocument {
  const fileName = ensureIpynbFilename(notebook.name);

  const cells: NbformatCell[] = notebook.cells.map((cell) => {
    const safeId = /^[a-zA-Z0-9_-]{1,64}$/.test(cell.id) ? cell.id : generateCellId();

    if (cell.cell_type === 'markdown') {
      return {
        id: safeId,
        cell_type: 'markdown',
        metadata: {},
        source: splitToNbLines(cell.source),
      };
    }

    return {
      id: safeId,
      cell_type: 'code',
      metadata: {},
      execution_count: includeOutputs ? cell.execution_count : null,
      source: splitToNbLines(cell.source),
      outputs: includeOutputs ? cell.outputs.map(serializeOutput) : [],
    };
  });

  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: 'Python 3',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.12',
        mimetype: 'text/x-python',
        file_extension: '.py',
      },
      colab: {
        name: fileName,
        provenance: [],
      },
    },
    cells,
  };
}

function parseOutput(raw: Record<string, unknown>): CellOutput | null {
  const outputType = raw.output_type;

  if (outputType === 'stream') {
    return {
      output_type: 'stream',
      name: raw.name === 'stderr' ? 'stderr' : 'stdout',
      text: joinNbText(raw.text),
    };
  }

  if (outputType === 'error') {
    const traceback = Array.isArray(raw.traceback)
      ? raw.traceback.map((line) => String(line))
      : [];
    return {
      output_type: 'error',
      ename: typeof raw.ename === 'string' ? raw.ename : 'Error',
      evalue: typeof raw.evalue === 'string' ? raw.evalue : '',
      traceback,
    };
  }

  if (outputType === 'execute_result' || outputType === 'display_data') {
    const rawData =
      raw.data && typeof raw.data === 'object' ? (raw.data as Record<string, unknown>) : {};
    const data: {
      'text/plain'?: string;
      'text/html'?: string;
      'image/png'?: string;
      'image/jpeg'?: string;
    } = {};

    if (rawData['text/plain'] !== undefined) {
      data['text/plain'] = joinNbText(rawData['text/plain']);
    }
    if (rawData['text/html'] !== undefined) {
      data['text/html'] = joinNbText(rawData['text/html']);
    }
    if (rawData['image/png'] !== undefined) {
      const png = normalizeBase64Image(rawData['image/png']);
      if (png) data['image/png'] = png;
    }
    if (rawData['image/jpeg'] !== undefined) {
      const jpeg = normalizeBase64Image(rawData['image/jpeg']);
      if (jpeg) data['image/jpeg'] = jpeg;
    }

    if (outputType === 'execute_result') {
      return {
        output_type: 'execute_result',
        execution_count:
          typeof raw.execution_count === 'number' ? raw.execution_count : null,
        data,
        metadata:
          raw.metadata && typeof raw.metadata === 'object'
            ? (raw.metadata as Record<string, unknown>)
            : {},
      };
    }

    return {
      output_type: 'display_data',
      data,
      metadata:
        raw.metadata && typeof raw.metadata === 'object'
          ? (raw.metadata as Record<string, unknown>)
          : {},
    };
  }

  return null;
}

export function parseIpynbContent(
  jsonText: string,
  fileName: string
): NotebookDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('올바른 JSON(.ipynb) 형식이 아닙니다. 파일이 손상되었는지 확인해 주세요.');
  }

  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { cells?: unknown }).cells)) {
    throw new Error('표준 Jupyter 노트북(.ipynb) 구조(cells 배열)를 찾을 수 없습니다.');
  }

  const rawDoc = parsed as { cells: unknown[]; nbformat?: number };
  const cells: NotebookCell[] = rawDoc.cells
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((rawCell) => {
      const cellType = rawCell.cell_type === 'markdown' ? 'markdown' : 'code';
      const rawOutputs = Array.isArray(rawCell.outputs) ? rawCell.outputs : [];
      const outputs: CellOutput[] =
        cellType === 'code'
          ? rawOutputs
              .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
              .map(parseOutput)
              .filter((o): o is CellOutput => o !== null)
          : [];

      const id =
        typeof rawCell.id === 'string' && rawCell.id.trim().length > 0
          ? rawCell.id.trim()
          : generateCellId();

      return {
        id,
        cell_type: cellType,
        source: joinNbText(rawCell.source),
        execution_count:
          cellType === 'code' && typeof rawCell.execution_count === 'number'
            ? rawCell.execution_count
            : null,
        outputs,
      };
    });

  const now = Date.now();
  return {
    id: `nb_${now}_${generateCellId()}`,
    name: ensureIpynbFilename(fileName),
    cells:
      cells.length > 0
        ? cells
        : [
            {
              id: generateCellId(),
              cell_type: 'code',
              source: '',
              execution_count: null,
              outputs: [],
            },
          ],
    createdAt: now,
    updatedAt: now,
    driveFolder: 'Colab Notebooks',
  };
}

export function downloadIpynb(
  notebook: NotebookDocument,
  includeOutputs: boolean
): string {
  const fileName = ensureIpynbFilename(notebook.name);
  const nbformatDoc = serializeToIpynb(notebook, includeOutputs);
  const content = JSON.stringify(nbformatDoc, null, 2);
  const blob = new Blob([content], { type: 'application/x-ipynb+json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return fileName;
}
