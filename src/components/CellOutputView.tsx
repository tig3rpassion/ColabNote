import DOMPurify from 'dompurify';
import { CellOutput } from '../types/notebook';

function stripAnsi(input: string): string {
  // Remove terminal ANSI color escape codes from Jupyter/Colab tracebacks
  // eslint-disable-next-line no-control-regex
  return input.replace(/\u001b\[[0-9;]*m/g, '');
}

interface CellOutputViewProps {
  outputs: CellOutput[];
}

export function CellOutputView({ outputs }: CellOutputViewProps) {
  if (!outputs.length) return null;

  return (
    <div className="space-y-2.5">
      {outputs.map((output, index) => {
        if (output.output_type === 'stream') {
          const isStderr = output.name === 'stderr';
          return (
            <pre
              key={index}
              className={`font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words px-3 py-2 rounded-md ${
                isStderr
                  ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                  : 'bg-transparent text-[#1F2328]'
              }`}
            >
              {output.text}
            </pre>
          );
        }

        if (output.output_type === 'error') {
          const cleanedTraceback = output.traceback.map(stripAnsi).join('\n');
          return (
            <div
              key={index}
              className="rounded-md bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-3 text-[#991B1B]"
            >
              <div className="font-mono text-[13px] font-semibold mb-1.5">
                {output.ename}: {output.evalue}
              </div>
              {cleanedTraceback && (
                <pre className="font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-words text-[#7F1D1D] overflow-x-auto">
                  {cleanedTraceback}
                </pre>
              )}
            </div>
          );
        }

        // execute_result or display_data
        const data = output.data;
        const imagePng = data['image/png'];
        const imageJpeg = data['image/jpeg'];
        const html = data['text/html'];
        const plain = data['text/plain'];

        if (imagePng || imageJpeg) {
          const mime = imagePng ? 'image/png' : 'image/jpeg';
          const b64 = imagePng || imageJpeg;
          return (
            <div key={index} className="py-1 overflow-x-auto">
              <img
                src={`data:${mime};base64,${b64}`}
                alt="Python 실행 그래프 출력"
                className="max-w-full h-auto rounded border border-[#ECEFF2] bg-white"
              />
            </div>
          );
        }

        if (html) {
          const sanitized = DOMPurify.sanitize(html, {
            USE_PROFILES: { html: true },
            FORBID_TAGS: ['script', 'iframe', 'object', 'embed'],
          });
          return (
            <div
              key={index}
              className="colab-df-output py-1"
              dangerouslySetInnerHTML={{ __html: sanitized }}
            />
          );
        }

        if (plain) {
          return (
            <pre
              key={index}
              className="font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words text-[#1F2328] px-2 py-1"
            >
              {plain}
            </pre>
          );
        }

        return null;
      })}
    </div>
  );
}
