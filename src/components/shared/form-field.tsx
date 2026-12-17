import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface FormFieldProps {
  label: string;
  /** Id of the control, so the label is clickable. */
  htmlFor?: string;
  /** Shows a red asterisk after the label. */
  required?: boolean;
  /**
   * When true and not required, shows an “Optional” hint on the label
   * (useful on capture wizards where required vs optional must be obvious).
   */
  showOptional?: boolean;
  /** Extra classes, e.g. `md:col-span-2` for full-width fields. */
  className?: string;
  /** Inline validation message under the control. */
  error?: string | null;
  /** Optional hint when there is no error. */
  hint?: string | null;
  children: React.ReactNode;
}

/** Label + control wrapper used by form grids. */
export function FormField({
  label,
  htmlFor,
  required,
  showOptional,
  className,
  error,
  hint,
  children,
}: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="inline-flex flex-wrap items-baseline gap-x-1.5">
        <span>{label}</span>
        {required ? (
          <span className="text-[var(--samu-danger)]" aria-hidden>
            *
          </span>
        ) : showOptional ? (
          <span className="text-xs font-normal text-foreground-muted">
            Optional
          </span>
        ) : null}
      </Label>
      {children}
      {error ? (
        <p className="text-xs text-[var(--samu-danger)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-foreground-muted">{hint}</p>
      ) : null}
    </div>
  );
}
