interface Props {
  score: number;
}

export default function ScoreBadge({ score }: Props) {
  // Two-color palette: green for good, red for poor, indigo for mid
  const style =
    score >= 75
      ? { background: '#F0FDF4', color: '#16A34A' }
      : score >= 40
      ? { background: 'rgba(67,24,255,0.08)', color: '#4318FF' }
      : { background: '#FEF2F2', color: '#DC2626' };

  return (
    <span
      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
      style={style}
    >
      {score}% match
    </span>
  );
}
