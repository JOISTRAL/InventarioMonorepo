import { useEffect, useMemo, useRef } from 'react';

type Props = {
  value: string;
  onChange: (v: string) => void;
  length?: number;        // longitud visual (default 12)
  onlyUppercase?: boolean;// forzar mayúsculas (default true)
  autoFocus?: boolean;
  ariaLabel?: string;
};

export default function CodeInput({
  value,
  onChange,
  length = 12,
  onlyUppercase = true,
  autoFocus = false,
  ariaLabel = 'Código',
}: Props) {
  const refs = useRef<Array<HTMLInputElement|null>>([]);

  useEffect(() => {
    if (autoFocus) refs.current[0]?.focus();
  }, [autoFocus]);

  const chars = useMemo(() => {
    const s = (value ?? '').toString();
    return Array.from({ length }, (_, i) => s[i] ?? '');
  }, [value, length]);

  function setCharAt(idx: number, ch: string) {
    const arr = chars.slice();
    arr[idx] = ch;
    onChange(arr.join('').trim());
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>, idx: number) {
    e.preventDefault();
    let text = e.clipboardData.getData('text').replace(/\s+/g, '');
    if (onlyUppercase) text = text.toUpperCase();
    const arr = chars.slice();
    for (let i = 0; i < text.length && idx + i < length; i++) {
      const c = text[i];
      if (/^[A-Za-z0-9-]$/.test(c)) arr[idx + i] = c;
    }
    onChange(arr.join('').trim());
    const last = Math.min(idx + text.length, length - 1);
    refs.current[last]?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>, idx: number) {
    const key = e.key;
    if (key === 'ArrowLeft' && idx > 0) {
      e.preventDefault(); refs.current[idx - 1]?.focus();
    } else if (key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault(); refs.current[idx + 1]?.focus();
    } else if (key === 'Backspace') {
      if (!chars[idx] && idx > 0) {
        setCharAt(idx - 1, ''); refs.current[idx - 1]?.focus();
      } else {
        setCharAt(idx, ''); // limpia actual
      }
      e.preventDefault();
    }
  }

  function onChangeBox(e: React.ChangeEvent<HTMLInputElement>, idx: number) {
    let v = e.target.value.slice(-1);
    if (onlyUppercase) v = v.toUpperCase();
    if (!/^[A-Za-z0-9-]$/.test(v)) { e.target.value = chars[idx]; return; }
    setCharAt(idx, v);
    if (idx < length - 1) refs.current[idx + 1]?.focus();
  }

  return (
    <div className="code-input" role="group" aria-label={ariaLabel}>
      {chars.map((c, i) => (
        <input
          key={i}
          ref={el => { refs.current[i] = el }}
          className="code-box"
          inputMode="text"
          autoComplete="one-time-code"
          aria-label={`Posición ${i+1} de ${length}`}
          value={c}
          onChange={(e)=>onChangeBox(e, i)}
          onKeyDown={(e)=>onKeyDown(e, i)}
          onPaste={(e)=>handlePaste(e, i)}
          maxLength={1}
        />
      ))}
    </div>
  );
}
