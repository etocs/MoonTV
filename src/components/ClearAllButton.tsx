'use client';

import { useState } from 'react';

interface ClearAllButtonProps {
  label: string;
  onClear: () => Promise<void>;
}

export default function ClearAllButton({
  label,
  onClear,
}: ClearAllButtonProps) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleClear = async () => {
    if (pending || !window.confirm(`确定清空全部${label}？此操作无法撤销。`)) {
      return;
    }

    setPending(true);
    setFailed(false);
    try {
      await onClear();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  };

  return (
    <span className='ml-3 inline-flex flex-wrap items-center gap-2 text-sm font-normal'>
      <button
        type='button'
        aria-label={`清空${label}`}
        disabled={pending}
        onClick={handleClear}
        className='text-gray-500 hover:text-red-500 disabled:opacity-60 dark:text-gray-400 dark:hover:text-red-400'
      >
        {pending ? '清空中…' : '清空'}
      </button>
      {failed && (
        <span role='alert' className='text-red-600 dark:text-red-400'>
          未能确认清空{label}，请刷新核对或重试。
        </span>
      )}
    </span>
  );
}
