import { useState, useRef, useEffect } from 'react';
import { X } from 'lucide-react';

interface Props {
  skills: string[];
  /** Max badges shown before truncation. Default: 3 */
  limit?: number;
  /** Badge colour scheme: 'green' (default) or 'indigo' */
  variant?: 'green' | 'indigo';
}

/**
 * Renders up to `limit` skill badges, then a "+N more" pill.
 * Clicking the pill opens a floating popover with the full list.
 * Clicking anywhere outside (or the ✕ button) closes it.
 */
export default function SkillsCell({ skills = [], limit = 2, variant = 'green' }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Normalise: handle both string[] and legacy single-string formats
  // (comma-separated OR bullet-separated "• skill1 • skill2 …")
  const normalised: string[] = skills.flatMap((s) => {
    if (typeof s !== 'string') return [s];
    // bullet-separated: "• Patient Care & Assessment • Clinical Documentation"
    if (s.includes('•')) {
      return s.split('•').map((x) => x.trim()).filter(Boolean);
    }
    // comma-separated legacy format
    if (s.includes(',')) {
      return s.split(',').map((x) => x.trim()).filter(Boolean);
    }
    return [s];
  });

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  if (!normalised.length) return <span className="text-xs text-gray-300 italic">—</span>;

  const visible = normalised.slice(0, limit);
  const hidden  = normalised.slice(limit);
  const extra   = hidden.length;

  // Colour tokens
  const badgeBg    = variant === 'indigo' ? 'rgba(67,24,255,0.08)' : '#F0FDF4';
  const badgeColor = variant === 'indigo' ? '#4318FF'              : '#16A34A';
  const moreBg     = variant === 'indigo' ? 'rgba(67,24,255,0.12)' : 'rgba(22,163,74,0.10)';
  const moreColor  = variant === 'indigo' ? '#4318FF'              : '#15803d';
  const popoverAccent = variant === 'indigo' ? '#4318FF' : '#16A34A';

  return (
    <div className="relative" ref={ref}>
      <div className="flex flex-wrap gap-1 items-center">
        {visible.map((s) => (
          <span
            key={s}
            className="text-xs px-1.5 py-0.5 rounded font-medium whitespace-nowrap"
            style={{ background: badgeBg, color: badgeColor }}
          >
            {s}
          </span>
        ))}

        {extra > 0 && (
          <button
            onClick={() => setOpen((v) => !v)}
            className="text-xs px-2 py-0.5 rounded-full font-semibold transition-all hover:scale-105 active:scale-95 whitespace-nowrap"
            style={{
              background: moreBg,
              color: moreColor,
              border: `1px solid ${moreColor}40`,
            }}
          >
            +{extra} more
          </button>
        )}
      </div>

      {/* ── Popover ── */}
      {open && (
        <div
          className="absolute z-50 top-full left-0 mt-2 w-72 rounded-2xl shadow-2xl p-4"
          style={{
            background: '#fff',
            border: '1px solid #E8EDF5',
            boxShadow: '0 8px 32px rgba(0,0,0,0.14)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <span
              className="text-xs font-bold uppercase tracking-widest"
              style={{ color: popoverAccent }}
            >
              All Matched Skills
            </span>
            <button
              onClick={() => setOpen(false)}
              className="w-6 h-6 rounded-full flex items-center justify-center transition-colors hover:bg-gray-100"
              style={{ color: '#A0AEC0' }}
            >
              <X size={13} />
            </button>
          </div>

          {/* Count pill */}
          <p className="text-[11px] mb-3" style={{ color: '#A0AEC0' }}>
            {normalised.length} skill{normalised.length !== 1 ? 's' : ''} matched
          </p>

          {/* Full skill grid */}
          <div className="flex flex-wrap gap-1.5 max-h-52 overflow-y-auto pr-1">
            {normalised.map((s) => (
              <span
                key={s}
                className="text-xs px-2 py-1 rounded-lg font-medium"
                style={{ background: badgeBg, color: badgeColor }}
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
