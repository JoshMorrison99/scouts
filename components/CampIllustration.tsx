export default function CampIllustration() {
  return (
    <svg viewBox="0 0 550 180" className="camp-illustration" aria-hidden="true">
      <defs>
        <linearGradient id="hill" x2="0" y2="1">
          <stop stopColor="#dce6ca" />
          <stop offset="1" stopColor="#b5c6aa" />
        </linearGradient>
      </defs>
      <circle cx="394" cy="43" r="27" fill="#ead7a1" />
      <path
        d="M0 152 105 42 158 100 235 14 352 148 443 65 550 160Z"
        fill="#e0e8d7"
      />
      <path
        d="m105 42-22 38 23-9 17 10Zm130-28-29 45 26-12 28 15Z"
        fill="#f5f7ed"
      />
      <path d="M0 150Q130 98 264 138T550 123V180H0Z" fill="url(#hill)" />
      <path d="m328 151 38-75 38 75h-17l-21-43-19 43Z" fill="#496951" />
      <path d="m408 151 31-62 31 62Z" fill="#749272" />
      <path d="m484 148 34-75 34 75Z" fill="#3e604a" />
      <path d="M80 169 153 88 225 169Z" fill="#ca8356" />
      <path d="m153 88 3 81h69Z" fill="#e3ab78" />
      <path d="m153 117-38 52h43Z" fill="#324d3c" />
      <path
        d="m153 88 73 81h21m-94-81-74 81H60"
        fill="none"
        stroke="#795e42"
        strokeWidth="2"
      />
      <path d="m270 165 18-2-10-12-3 9-6-4Z" fill="#e9ab65" />
      <path
        d="m265 170 24-3m-22-2 21 7"
        stroke="#6c6950"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="m445 43 7-3 7 3m-173 9 5-3 6 3"
        fill="none"
        stroke="#79907c"
        strokeWidth="2"
      />
    </svg>
  );
}
