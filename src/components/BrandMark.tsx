import { AlertCircle, CheckCircle2, Loader2, Play } from 'lucide-react';
import { RuntimeSnapshot } from '../lib/pyodideRunner';

export function ColabNoteLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={compact ? 26 : 30}
        height={compact ? 26 : 30}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill="#FFF4E0" />
        <path
          d="M11.6 10.5C8.5 10.5 6 12.96 6 16C6 19.04 8.5 21.5 11.6 21.5C13.6 21.5 15.2 20.5 16.2 18.9L14.2 17.5C13.6 18.5 12.7 19.1 11.6 19.1C9.8 19.1 8.4 17.7 8.4 16C8.4 14.3 9.8 12.9 11.6 12.9C12.7 12.9 13.6 13.5 14.2 14.5L16.2 13.1C15.2 11.5 13.6 10.5 11.6 10.5Z"
          fill="#F9AB00"
        />
        <path
          d="M20.4 10.5C17.3 10.5 14.8 12.96 14.8 16C14.8 19.04 17.3 21.5 20.4 21.5C23.5 21.5 26 19.04 26 16C26 12.96 23.5 10.5 20.4 10.5ZM20.4 19.1C18.6 19.1 17.2 17.7 17.2 16C17.2 14.3 18.6 12.9 20.4 12.9C22.2 12.9 23.6 14.3 23.6 16C23.6 17.7 22.2 19.1 20.4 19.1Z"
          fill="#E8710A"
        />
      </svg>
      <span className="font-bold tracking-tight text-[#1F2328] text-[17px]">
        Colab<span className="text-[#E8710A]">Note</span>
      </span>
    </span>
  );
}

interface RuntimeStatusIndicatorProps {
  runtime: RuntimeSnapshot;
  onInitialize?: () => void;
  showDetail?: boolean;
}

export function RuntimeStatusIndicator({
  runtime,
  onInitialize,
  showDetail = false,
}: RuntimeStatusIndicatorProps) {
  const { status, detail } = runtime;

  const statusConfig = {
    idle: {
      label: '연결 대기',
      textClass: 'text-[#5F6368]',
      icon: <Play className="w-3.5 h-3.5 text-[#5F6368]" />,
    },
    loading: {
      label: '연결 중',
      textClass: 'text-[#B45309]',
      icon: <Loader2 className="w-3.5 h-3.5 text-[#E8710A] animate-spin" />,
    },
    ready: {
      label: '준비됨',
      textClass: 'text-[#15803D]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />,
    },
    running: {
      label: '실행 중',
      textClass: 'text-[#C25900]',
      icon: <Loader2 className="w-3.5 h-3.5 text-[#E8710A] animate-spin" />,
    },
    error: {
      label: '연결 오류',
      textClass: 'text-[#B91C1C]',
      icon: <AlertCircle className="w-3.5 h-3.5 text-[#B91C1C]" />,
    },
  }[status];

  const isClickable = (status === 'idle' || status === 'error') && Boolean(onInitialize);

  const content = (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0">
      {statusConfig.icon}
      <span className={statusConfig.textClass}>{statusConfig.label}</span>
      {showDetail && status === 'loading' && (
        <span className="text-[#5F6368] hidden xl:inline font-normal">· {detail}</span>
      )}
    </span>
  );

  if (isClickable) {
    return (
      <button
        type="button"
        onClick={onInitialize}
        title={runtime.errorMessage || '클릭하여 Python 런타임 연결'}
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {content}
      </button>
    );
  }

  return (
    <div
      title={runtime.errorMessage || detail}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] whitespace-nowrap shrink-0"
    >
      {content}
    </div>
  );
}
