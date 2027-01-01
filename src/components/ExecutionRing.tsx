interface ExecutionRingProps {
  score: number; // 0-100
  size?: number;
  strokeWidth?: number;
  label?: string;
}

export function ExecutionRing({
  score,
  size = 156,
  strokeWidth = 8,
  label = 'Execution',
}: ExecutionRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const pad = 10;
  const radius = (size - strokeWidth) / 2 - pad;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const center = size / 2;

  const gradId = `axis-ring-${size}`;
  const startColor =
    clamped >= 80
      ? 'var(--accent)'
      : clamped >= 50
      ? 'var(--amber)'
      : clamped > 0
      ? 'var(--danger)'
      : 'var(--border-strong)';
  const endColor =
    clamped >= 80
      ? 'var(--accent-bright)'
      : clamped >= 50
      ? '#fde047'
      : clamped > 0
      ? '#fda4af'
      : 'var(--border-strong)';

  const tipAngleRad = ((-90 + (clamped / 100) * 360) * Math.PI) / 180;
  const tipX = center + radius * Math.cos(tipAngleRad);
  const tipY = center + radius * Math.sin(tipAngleRad);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Daily Execution Score ${clamped} percent`}
    >
      {/* Subtle atmospheric aura strictly proportional to completion */}
      {clamped > 0 && (
        <div
          aria-hidden="true"
          className="absolute inset-4 rounded-full pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${startColor} 0%, transparent 72%)`,
            opacity: 0.14,
            filter: 'blur(18px)',
          }}
        />
      )}

      <svg width={size} height={size} className="relative" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={startColor} />
            <stop offset="100%" stopColor={endColor} />
          </linearGradient>
        </defs>

        {/* Continuous recessed track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--hairline)"
          strokeWidth={strokeWidth}
        />

        {/* Active luminous gradient arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
          style={{
            transition: 'stroke-dashoffset 680ms cubic-bezier(0.16, 1, 0.3, 1), stroke 300ms ease',
          }}
        />

        {/* Luminous leading dot (Oura Gen 4 / Apple Watch Ultra craft) */}
        {clamped > 2 && clamped < 100 && (
          <circle
            cx={tipX}
            cy={tipY}
            r={strokeWidth * 0.42}
            fill="#ffffff"
            style={{
              filter: `drop-shadow(0 0 6px ${startColor})`,
              transition: 'cx 680ms cubic-bezier(0.16, 1, 0.3, 1), cy 680ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none">
        <div className="display-num text-[44px] text-[var(--text)] flex items-baseline">
          <span>{clamped}</span>
          <span className="text-[16px] font-normal text-[var(--text-muted)] ml-0.5">%</span>
        </div>
        <span className="mt-1 text-[10px] font-medium tracking-[0.06em] text-[var(--text-muted)]">
          {label}
        </span>
      </div>
    </div>
  );
}
