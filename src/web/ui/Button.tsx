import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant =
  | "primary"
  | "teal"
  | "butter"
  | "ghost"
  | "danger"
  | "wavy"
  | "wavy-danger"
  | "icon";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  loading = false,
  disabled,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  const variantClass = variant === "wavy-danger" ? "btn--wavy btn--wavy-danger" : `btn--${variant}`;
  const sizeClass = size === "md" ? "" : `btn--${size}`;
  const fullClass = fullWidth ? "btn--full" : "";

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`btn ${variantClass} ${sizeClass} ${fullClass} ${className}`.trim()}
      {...rest}
    >
      {loading && <span className="btn-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
