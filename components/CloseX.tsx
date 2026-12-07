'use client';

// The one close button in the app.
//
// It used to be six near-copies, which is how a positioning bug could hide in
// one of them for seven rounds: a touch-only rule in globals.css overrode
// `absolute` on every button, and each copy had to be found and fixed
// separately. One definition means one place to get it right.
//
// `position` and `size` are whole class strings rather than things to append
// to, deliberately. Appending `top-4` to a default `top-14` leaves both in the
// class list and lets stylesheet order decide the winner, which is exactly the
// kind of silent, device-specific breakage this component exists to end.
export default function CloseX({
  onClick,
  position = 'absolute top-14 md:top-3 right-3 z-20',
  size = 'w-10 h-10 md:w-9 md:h-9',
  label = 'Close',
  className = '',
}: {
  onClick: () => void;
  position?: string;
  size?: string;
  label?: string;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`${position} ${size} ${className} rounded-full flex items-center justify-center text-lg leading-none transition-opacity hover:opacity-80`}
      style={{
        // Green on every surface it lands on — over a photograph, over
        // parchment, over white. The darker ring keeps it legible on the
        // pale backgrounds where a flat green pill would otherwise dissolve.
        background: 'var(--green)',
        color: '#fff',
        border: '1px solid var(--green-dk)',
        boxShadow: '0 2px 8px rgba(47,58,50,0.22)',
      }}
    >
      ✕
    </button>
  );
}
