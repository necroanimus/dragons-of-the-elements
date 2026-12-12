export function Mark({ size = 36 }: { size?: number }) {
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#120f1a" stroke="#e4c27a" strokeWidth="1.4" />
      <path
        d="M12 42c7-16 14-18 18-8 3 8 7 12 16 4 5-5 9-3 10 3"
        fill="none"
        stroke="#f3ead7"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M46 30l8-5-1.5 9z" fill="#e4c27a" />
      <circle cx="46" cy="29" r="1.2" fill="#1b140c" />
      <circle cx="16" cy="20" r="2.3" fill="#d5def8" />
      <circle cx="32" cy="14" r="2.3" fill="#ff6b3d" />
      <circle cx="48" cy="20" r="2.3" fill="#7ee0d2" />
      <circle cx="32" cy="50" r="2.3" fill="#e4c27a" />
    </svg>
  );
}
