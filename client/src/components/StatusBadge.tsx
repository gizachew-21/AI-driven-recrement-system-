interface Props {
  status: string;
}

// Strict two-color palette:
// Success (shortlisted) → green
// Error   (rejected)    → red
// Active  (reviewed)    → indigo (primary accent)
// Neutral (pending)     → grey
const styles: Record<string, { background: string; color: string }> = {
  pending:     { background: '#F4F7FE',              color: '#A0AEC0' },
  reviewed:    { background: 'rgba(67,24,255,0.08)', color: '#4318FF' },
  shortlisted: { background: '#F0FDF4',              color: '#16A34A' },
  rejected:    { background: '#FEF2F2',              color: '#DC2626' },
};

export default function StatusBadge({ status }: Props) {
  const s = styles[status] || styles.pending;
  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize"
      style={s}
    >
      {status}
    </span>
  );
}
