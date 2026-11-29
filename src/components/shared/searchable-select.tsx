"use client";

import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface SearchableSelectOption {
  value: string;
  /** Primary display label. */
  label: string;
  /** Optional secondary line (role, district, email). */
  description?: string;
  /** Extra match text beyond label/description (e.g. email). */
  keywords?: string;
}

interface SearchableSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
  /** Cap rendered matches for large lists (default 50). */
  maxVisible?: number;
  className?: string;
}

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function tokensMatch(haystack: string, query: string): boolean {
  if (!query) return true;
  // Every whitespace-separated token must appear (order-independent).
  const tokens = normalize(query).split(" ").filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

/**
 * Typeahead single-select for large option lists (e.g. TC / COA assignees).
 * Filters locally with deferred input; caps visible rows for render cost.
 */
export function SearchableSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select…",
  searchPlaceholder = "Type to search…",
  emptyLabel = "No matches",
  disabled = false,
  maxVisible = 50,
  className,
}: SearchableSelectProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const deferredQuery = useDeferredValue(query);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const indexed = useMemo(
    () =>
      options.map((opt) => ({
        opt,
        haystack: normalize(
          [opt.label, opt.description, opt.keywords].filter(Boolean).join(" "),
        ),
      })),
    [options],
  );

  const matches = useMemo(() => {
    const filtered = deferredQuery
      ? indexed.filter((row) => tokensMatch(row.haystack, deferredQuery))
      : indexed;
    return filtered.slice(0, maxVisible).map((row) => row.opt);
  }, [indexed, deferredQuery, maxVisible]);

  const totalMatches = useMemo(() => {
    if (!deferredQuery) return options.length;
    return indexed.filter((row) => tokensMatch(row.haystack, deferredQuery))
      .length;
  }, [indexed, deferredQuery, options.length]);

  useEffect(() => {
    setHighlight(0);
  }, [deferredQuery, open]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: globalThis.MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function openList(initialQuery = "") {
    if (disabled) return;
    setQuery(initialQuery);
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function selectOption(next: string) {
    onChange(next);
    setOpen(false);
    setQuery("");
  }

  function clearSelection(event: ReactMouseEvent) {
    event.stopPropagation();
    onChange("");
    setQuery("");
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlight((i) => Math.min(i + 1, Math.max(0, matches.length - 1)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((i) => Math.max(i - 1, 0));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const choice = matches[highlight];
      if (choice) selectOption(choice.value);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      setQuery("");
    }
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {open ? (
        <Input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            matches[highlight] ? `${listId}-${matches[highlight].value}` : undefined
          }
          value={query}
          disabled={disabled}
          placeholder={searchPlaceholder}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          autoComplete="off"
        />
      ) : (
        <button
          type="button"
          id={id}
          disabled={disabled}
          aria-expanded={false}
          aria-haspopup="listbox"
          className={cn(
            "flex h-11 w-full items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-3 text-left text-sm shadow-[var(--samu-shadow-card)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 disabled:cursor-not-allowed disabled:opacity-50",
            !selected && "text-foreground-muted",
          )}
          onClick={() => openList()}
        >
          <span className="min-w-0 flex-1 truncate">
            {selected ? (
              <>
                <span className="text-foreground">{selected.label}</span>
                {selected.description ? (
                  <span className="text-muted-foreground">
                    {" "}
                    · {selected.description}
                  </span>
                ) : null}
              </>
            ) : (
              placeholder
            )}
          </span>
          {selected ? (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear selection"
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={clearSelection}
            >
              <X className="h-4 w-4" />
            </span>
          ) : (
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
        </button>
      )}

      {open ? (
        <div
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-[var(--radius-md)] border border-border bg-surface shadow-lg"
        >
          {matches.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {emptyLabel}
            </p>
          ) : (
            <ul className="py-1">
              {matches.map((opt, index) => {
                const active = index === highlight;
                const isSelected = opt.value === value;
                return (
                  <li key={opt.value} role="presentation">
                    <button
                      type="button"
                      id={`${listId}-${opt.value}`}
                      role="option"
                      aria-selected={isSelected}
                      className={cn(
                        "flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors",
                        active ? "bg-muted" : "hover:bg-muted/60",
                      )}
                      onMouseEnter={() => setHighlight(index)}
                      onClick={() => selectOption(opt.value)}
                    >
                      <Check
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0",
                          isSelected ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {opt.label}
                        </span>
                        {opt.description ? (
                          <span className="block truncate text-xs text-muted-foreground">
                            {opt.description}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {totalMatches > matches.length ? (
            <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
              Showing {matches.length} of {totalMatches} — type more to narrow
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
