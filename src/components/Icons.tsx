type IconProps = { size?: number };
function Svg({ size = 22, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}
export const MicIcon = () => (<Svg><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></Svg>);
export const SpeakerIcon = () => (<Svg><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></Svg>);
export const StopIcon = () => (<Svg><rect x="6" y="6" width="12" height="12" rx="2" /></Svg>);
export const CopyIcon = () => (<Svg><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></Svg>);
export const PasteIcon = () => (<Svg><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4h6v3H9zM9 12h6M9 16h4" /></Svg>);
export const CheckIcon = () => (<Svg><path d="M5 12.5l4.5 4.5L19 7" /></Svg>);
export const BrushIcon = () => (<Svg><path d="M14 4l6 6-8 8H6v-6l8-8z" /><path d="M4 21c2 0 3-1 3-3" /></Svg>);
export const MusicIcon = ({ off = false }: { off?: boolean }) => (
  <Svg>
    <path d="M9 18V6l10-2v12" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="16.5" cy="16" r="2.5" />
    {off ? <path d="M3 3l18 18" /> : null}
  </Svg>
);
export const NextIcon = () => (<Svg><path d="M5 5l9 7-9 7V5zM19 5v14" /></Svg>);
