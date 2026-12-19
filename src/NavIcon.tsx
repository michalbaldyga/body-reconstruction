export function NavIcon({ name }: { name: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {name === 0 && (
        <path d="m6 5 13 13M4 7l3-3m10 16 3-3M2 5l3-3m14 20 3-3M3 9l6-6m6 18 6-6" />
      )}
      {name === 1 && (
        <>
          <path d="M4 11a8 8 0 1 1 1 5M3 5v6h6" />
          <path d="M12 7v5l3 2" />
        </>
      )}
      {name === 2 && (
        <>
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l3 2M9 2h6m-3 0v3" />
        </>
      )}
      {name === 3 && (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 22v-2a8 8 0 0 1 16 0v2" />
        </>
      )}
    </svg>
  );
}
