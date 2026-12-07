import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M4 32C4 16.536 16.536 4 32 4H54C57.314 4 60 6.686 60 10V54C60 57.314 57.314 60 54 60H10C6.686 60 4 57.314 4 54V32Z"
          fill="#E2F1EF"
          stroke="#0B6166"
          strokeWidth="2.5"
        />
        <path
          d="M32 14C35 23 41 29 50 32C41 35 35 41 32 50C29 41 23 35 14 32C23 29 29 23 32 14Z"
          fill="#FFFFFF"
          stroke="#0B6166"
          strokeWidth="2"
        />
        <circle cx="32" cy="32" r="5" fill="#FFD659" stroke="#06383B" strokeWidth="2" />
      </svg>
      <p className="empty-state__title font-display font-extrabold">{title}</p>
      <p className="empty-state__text">{description}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
