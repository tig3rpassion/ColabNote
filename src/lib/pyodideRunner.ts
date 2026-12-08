import { CellOutput, RuntimeStatus } from '../types/notebook';

const PYODIDE_VERSION = '0.26.4';
const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;

const KOREAN_FONT_URLS = [
  'https://cdn.jsdelivr.net/gh/fonts-archive/NanumGothic/NanumGothic.ttf',
  'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/nanumgothic/NanumGothic-Regular.ttf',
];

interface PyodideInstance {
  loadPackage: (packages: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (name: string, value: unknown) => void;
    get: (name: string) => unknown;
  };
  FS: {
    writeFile: (path: string, data: Uint8Array) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

export interface RuntimeSnapshot {
  status: RuntimeStatus;
  detail: string;
  koreanFontLoaded: boolean;
  errorMessage: string | null;
}

type Listener = (snapshot: RuntimeSnapshot) => void;

const HARNESS_PYTHON = `
import ast
import base64
import io
import json
import sys
import traceback
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

_colabnote_ns = {}
_colabnote_pending_outputs = []

def _colabnote_format_rich(obj):
    data = {}
    try:
        if hasattr(obj, '_repr_html_') and callable(obj._repr_html_):
            html = obj._repr_html_()
            if isinstance(html, str) and html.strip():
                data['text/html'] = html
    except Exception:
        pass
    try:
        if hasattr(obj, '_repr_png_') and callable(obj._repr_png_):
            png = obj._repr_png_()
            if isinstance(png, (bytes, bytearray)):
                data['image/png'] = base64.b64encode(png).decode('ascii')
            elif isinstance(png, str):
                data['image/png'] = png
    except Exception:
        pass
    try:
        data['text/plain'] = repr(obj)
    except Exception:
        data['text/plain'] = str(obj)
    return data

def _colabnote_display(*objs):
    for obj in objs:
        _colabnote_pending_outputs.append({
            'output_type': 'display_data',
            'data': _colabnote_format_rich(obj),
            'metadata': {},
        })

def _colabnote_capture_figures():
    fignums = plt.get_fignums()
    for num in fignums:
        fig = plt.figure(num)
        buf = io.BytesIO()
        fig.savefig(buf, format='png', bbox_inches='tight', facecolor='white', dpi=fig.dpi)
        buf.seek(0)
        b64 = base64.b64encode(buf.read()).decode('ascii')
        _colabnote_pending_outputs.append({
            'output_type': 'display_data',
            'data': {
                'image/png': b64,
                'text/plain': '<Figure>'
            },
            'metadata': {},
        })
    plt.close('all')

def _colabnote_patched_show(*args, **kwargs):
    _colabnote_capture_figures()

plt.show = _colabnote_patched_show

def _colabnote_reset_namespace():
    global _colabnote_ns
    plt.close('all')
    _colabnote_ns = {
        '__name__': '__main__',
        'display': _colabnote_display,
    }

_colabnote_reset_namespace()

def _colabnote_preprocess(code):
    processed = []
    notes = []
    for line in code.splitlines():
        stripped = line.strip()
        if stripped.startswith('%matplotlib'):
            processed.append('# ' + line)
        elif stripped.startswith('!pip') or stripped.startswith('%pip'):
            processed.append('# ' + line)
            notes.append(f"[ColabNote 안내] 브라우저 로컬 환경(Pyodide)에서는 '{stripped}' 명령을 건너뜁니다. (numpy·pandas·matplotlib 기본 로드됨)\\n")
        else:
            processed.append(line)
    return '\\n'.join(processed), ''.join(notes)

def _colabnote_run_cell(raw_code, exec_count):
    global _colabnote_pending_outputs
    _colabnote_pending_outputs = []
    outputs = []

    code, magic_notes = _colabnote_preprocess(raw_code)
    if magic_notes:
        outputs.append({
            'output_type': 'stream',
            'name': 'stdout',
            'text': magic_notes,
        })

    if not code.strip():
        return json.dumps(outputs)

    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    old_stdout, old_stderr = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = stdout_buf, stderr_buf

    try:
        tree = ast.parse(code, filename='<cell>', mode='exec')
        last_expr = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_expr = ast.Expression(tree.body.pop().value)
            ast.fix_missing_locations(last_expr)

        if tree.body:
            exec(compile(tree, '<cell>', 'exec'), _colabnote_ns, _colabnote_ns)

        result = None
        if last_expr is not None:
            result = eval(compile(last_expr, '<cell>', 'eval'), _colabnote_ns, _colabnote_ns)

        # Flush any figures left open without explicit plt.show()
        _colabnote_capture_figures()

        out_text = stdout_buf.getvalue()
        if out_text:
            outputs.append({
                'output_type': 'stream',
                'name': 'stdout',
                'text': out_text,
            })

        err_text = stderr_buf.getvalue()
        if err_text:
            outputs.append({
                'output_type': 'stream',
                'name': 'stderr',
                'text': err_text,
            })

        if _colabnote_pending_outputs:
            outputs.extend(_colabnote_pending_outputs)

        if result is not None:
            outputs.append({
                'output_type': 'execute_result',
                'execution_count': exec_count,
                'data': _colabnote_format_rich(result),
                'metadata': {},
            })

    except Exception as exc:
        out_text = stdout_buf.getvalue()
        if out_text:
            outputs.append({
                'output_type': 'stream',
                'name': 'stdout',
                'text': out_text,
            })
        err_text = stderr_buf.getvalue()
        if err_text:
            outputs.append({
                'output_type': 'stream',
                'name': 'stderr',
                'text': err_text,
            })
        if _colabnote_pending_outputs:
            outputs.extend(_colabnote_pending_outputs)

        tb_lines = traceback.format_exception(type(exc), exc, exc.__traceback__)
        filtered_tb = [
            line for line in tb_lines
            if '_colabnote_run_cell' not in line and '<exec>' not in line
        ]
        outputs.append({
            'output_type': 'error',
            'ename': type(exc).__name__,
            'evalue': str(exc),
            'traceback': filtered_tb if filtered_tb else tb_lines,
        })
    finally:
        sys.stdout, sys.stderr = old_stdout, old_stderr
        plt.close('all')

    return json.dumps(outputs)
`;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (window.loadPyodide) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Pyodide 스크립트를 불러오지 못했습니다.')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Pyodide CDN 스크립트를 불러오지 못했습니다.'));
    document.head.appendChild(script);
  });
}

async function fetchKoreanFontBytes(): Promise<Uint8Array | null> {
  for (const url of KOREAN_FONT_URLS) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      window.clearTimeout(timeoutId);
      if (response.ok) {
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength > 10000) {
          return new Uint8Array(buffer);
        }
      }
    } catch {
      window.clearTimeout(timeoutId);
    }
  }
  return null;
}

class PyodideRuntimeManager {
  private pyodide: PyodideInstance | null = null;
  private initPromise: Promise<PyodideInstance> | null = null;
  private listeners = new Set<Listener>();
  private snapshot: RuntimeSnapshot = {
    status: 'idle',
    detail: 'Python 런타임 대기 중',
    koreanFontLoaded: false,
    errorMessage: null,
  };

  getSnapshot(): RuntimeSnapshot {
    return this.snapshot;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial: Partial<RuntimeSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial };
    this.listeners.forEach((fn) => fn(this.snapshot));
  }

  async initialize(): Promise<PyodideInstance> {
    if (this.pyodide) return this.pyodide;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        this.emit({
          status: 'loading',
          detail: 'Pyodide 런타임 불러오는 중...',
          errorMessage: null,
        });

        await loadScript(PYODIDE_SCRIPT_URL);
        if (!window.loadPyodide) {
          throw new Error('Pyodide 로더 초기화에 실패했습니다.');
        }

        const pyodide = await window.loadPyodide({ indexURL: PYODIDE_INDEX_URL });

        this.emit({
          status: 'loading',
          detail: 'numpy · pandas · matplotlib 준비 중...',
        });

        await pyodide.loadPackage(['numpy', 'pandas', 'matplotlib']);
        await pyodide.runPythonAsync(HARNESS_PYTHON);

        // Attempt to install NanumGothic TTF so Korean matplotlib labels render cleanly
        this.emit({
          status: 'loading',
          detail: '그래프 한글 폰트 설정 중...',
        });
        let fontLoaded = false;
        const fontBytes = await fetchKoreanFontBytes();
        if (fontBytes) {
          try {
            pyodide.FS.writeFile('/tmp/NanumGothic.ttf', fontBytes);
            await pyodide.runPythonAsync(`
import matplotlib.font_manager as fm
import matplotlib.pyplot as plt
fm.fontManager.addfont('/tmp/NanumGothic.ttf')
_font_name = fm.FontProperties(fname='/tmp/NanumGothic.ttf').get_name()
plt.rcParams['font.family'] = _font_name
plt.rcParams['axes.unicode_minus'] = False
`);
            fontLoaded = true;
          } catch {
            fontLoaded = false;
          }
        }

        this.pyodide = pyodide;
        this.emit({
          status: 'ready',
          detail: '준비됨 (Pyodide · Python 3)',
          koreanFontLoaded: fontLoaded,
          errorMessage: null,
        });
        return pyodide;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Python 런타임 연결 중 오류가 발생했습니다.';
        this.initPromise = null;
        this.emit({
          status: 'error',
          detail: '연결 실패',
          errorMessage: message,
        });
        throw err;
      }
    })();

    return this.initPromise;
  }

  async runCell(code: string, executionCount: number): Promise<CellOutput[]> {
    const pyodide = await this.initialize();
    this.emit({
      status: 'running',
      detail: '셀 실행 중...',
      errorMessage: null,
    });

    try {
      pyodide.globals.set('_colabnote_input_code', code);
      pyodide.globals.set('_colabnote_input_count', executionCount);

      const rawJson = (await pyodide.runPythonAsync(
        '_colabnote_run_cell(_colabnote_input_code, _colabnote_input_count)'
      )) as string;

      const parsed = JSON.parse(rawJson) as CellOutput[];
      this.emit({
        status: 'ready',
        detail: '준비됨 (Pyodide · Python 3)',
        errorMessage: null,
      });
      return parsed;
    } catch (err) {
      this.emit({
        status: 'ready',
        detail: '준비됨 (Pyodide · Python 3)',
        errorMessage: null,
      });
      const message = err instanceof Error ? err.message : String(err);
      return [
        {
          output_type: 'error',
          ename: 'RuntimeError',
          evalue: message,
          traceback: [`RuntimeError: ${message}`],
        },
      ];
    }
  }

  async resetNamespace(): Promise<void> {
    if (!this.pyodide) return;
    await this.pyodide.runPythonAsync('_colabnote_reset_namespace()');
    this.emit({
      status: 'ready',
      detail: '준비됨 (변수 초기화됨)',
      errorMessage: null,
    });
  }
}

export const pyodideRuntime = new PyodideRuntimeManager();
