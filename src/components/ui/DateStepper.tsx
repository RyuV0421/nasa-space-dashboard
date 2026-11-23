import { addDays } from '@/lib/dates';

import { ChevronLeftIcon, ChevronRightIcon } from './icons';

interface DateStepperProps {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (date: string) => void;
  disabled?: boolean;
}

/** 이전/다음 날 버튼이 붙은 날짜 선택기 (브라우저 기본 date picker 사용) */
export function DateStepper({ label, value, min, max, onChange, disabled }: DateStepperProps) {
  const prev = addDays(value, -1);
  const next = addDays(value, 1);
  const canPrev = !disabled && (!min || prev >= min);
  const canNext = !disabled && (!max || next <= max);

  return (
    <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1">
      <button
        type="button"
        className="icon-btn"
        onClick={() => onChange(prev)}
        disabled={!canPrev}
        aria-label="이전 날짜"
      >
        <ChevronLeftIcon />
      </button>
      <label className="relative flex items-center gap-2 px-2">
        <span className="sr-only">{label}</span>
        <input
          type="date"
          className="date-input"
          value={value}
          min={min}
          max={max}
          disabled={disabled}
          onChange={(event) => {
            const picked = event.target.value;
            if (!picked) return;
            if ((min && picked < min) || (max && picked > max)) return;
            onChange(picked);
          }}
        />
      </label>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onChange(next)}
        disabled={!canNext}
        aria-label="다음 날짜"
      >
        <ChevronRightIcon />
      </button>
    </div>
  );
}
