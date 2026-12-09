export function Mark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="8" fill="#234237" />
      <path d="M12 10h16v4.2h-9.6V18h7.2v4H18.4V30H12V10z" fill="#f4efe6" />
    </svg>
  )
}
