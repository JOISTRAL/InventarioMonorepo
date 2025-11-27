import { type ReactNode } from 'react';
import { Search } from 'lucide-react';

export function KPI({
  label,
  value,
  accent = 'indigo', // 'indigo' | 'green' | 'yellow'
  ring = true,
  right,
}: {
  label: string;
  value: ReactNode;
  accent?: 'indigo' | 'green' | 'yellow';
  ring?: boolean;
  right?: ReactNode;
}) {
  const cls = [
    'kpi',
    accent === 'indigo' && 'kpi--indigo',
    accent === 'green' && 'kpi--green',
    accent === 'yellow' && 'kpi--yellow',
    ring && 'kpi--ring',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={cls}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {right ? <div className="kpi-icon">{right}</div> : null}
    </div>
  );
}

export function Toolbar({
  children,
  right,
}: {
  children?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="page-toolbar">
      <div className="grow">{children}</div>
      {right}
    </div>
  );
}

export function ToolbarSearch({
  value,
  onChange,
  placeholder = 'Buscar…',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div style={{ position: 'relative', maxWidth: 520, width: '100%' }}>
      <Search
        aria-hidden
        style={{ position: 'absolute', left: 10, top: 10, width: 18, height: 18, opacity: 0.6 }}
      />
      <input
        className="toolbar-input"
        style={{ paddingLeft: 36 }}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  );
}

export function Pill({
  children,
  tone = 'neutral', // 'neutral' | 'low' | 'ok' | 'warn' | 'danger'
}: {
  children: ReactNode;
  tone?: 'neutral' | 'low' | 'ok' | 'warn' | 'danger';
}) {
  const base = 'cell-pill';
  const map = {
    neutral: '',
    low: '--low',
    ok: '',
    warn: '',
    danger: '',
  };
  const cls = [base, map[tone] && `${base} ${map[tone]}`].filter(Boolean).join(' ');
  return <span className={cls}>{children}</span>;
}

export function IconBtn({
  title,
  tone = 'neutral', // 'neutral' | 'danger'
  onClick,
  children,
}: {
  title?: string;
  tone?: 'neutral' | 'danger';
  onClick?: () => void;
  children: ReactNode;
}) {
  const cls = `icon-btn${tone === 'danger' ? ' danger' : ''}`;
  return (
    <button type="button" className={cls} title={title} onClick={onClick}>
      {children}
    </button>
  );
}

export function BarcodeSVG({ code }: { code: string }) {
  const bars = String(code).split('');
  const baseWidth = 2;
  return (
    <svg viewBox="0 0 100 20" width={100} height={20} xmlns="http://www.w3.org/2000/svg">
      <rect width="100" height="20" fill="#fff" />
      {bars.map((ch, i) => {
        const w = baseWidth + ((Number(ch) || 0) % 3) / 2;
        const x = i * (baseWidth + 1);
        return <rect key={i} x={x} y="0" width={w} height="20" fill="#000" />;
      })}
      <text x="50" y="16" textAnchor="middle" fontSize="5" fill="#000" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
        {code}
      </text>
    </svg>
  );
}
