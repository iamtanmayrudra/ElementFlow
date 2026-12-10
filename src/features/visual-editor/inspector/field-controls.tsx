"use client";

import { useState, type ReactNode } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { ActionResult } from "../store/editor.store";

/** Called with the raw input; returns whether the editor accepted it. */
export type Commit<T> = (value: T) => ActionResult;

interface ShellProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  /** True when this value is set on the active (non-desktop) breakpoint layer. */
  overridden?: boolean;
  children: ReactNode;
}

function FieldShell({
  id,
  label,
  hint,
  error,
  overridden,
  children,
}: ShellProps) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="flex items-center gap-1.5 text-xs">
        {label}
        {overridden ? (
          <>
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-primary"
            />
            <span className="sr-only">(overridden at this breakpoint)</span>
          </>
        ) : null}
      </Label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string | null) {
  if (error) return `${id}-error`;
  return hint ? `${id}-hint` : undefined;
}

interface TextFieldProps extends Omit<ShellProps, "children" | "error"> {
  value: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  onCommit: Commit<string>;
}

/**
 * Text input with a local draft. Valid input is committed on every keystroke
 * (the store merges those into one undo step); invalid input stays in the box
 * with an error until it is fixed or the field loses focus.
 */
export function TextField({
  id,
  label,
  hint,
  overridden,
  value,
  placeholder,
  multiline,
  rows = 3,
  onCommit,
}: TextFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (next: string) => {
    setDraft(next);
    const result = onCommit(next);
    setError(result.ok ? null : result.error);
  };
  const handleBlur = () => {
    setDraft(null);
    setError(null);
  };

  const shared = {
    id,
    value: draft ?? value,
    placeholder,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy(id, hint, error),
    onBlur: handleBlur,
  } as const;

  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      overridden={overridden}
    >
      {multiline ? (
        <Textarea
          {...shared}
          rows={rows}
          onChange={(event) => handleChange(event.target.value)}
        />
      ) : (
        <Input
          {...shared}
          className="h-8"
          onChange={(event) => handleChange(event.target.value)}
        />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps extends Omit<ShellProps, "children" | "error"> {
  value: string;
  options: readonly string[];
  /** Label for the "no value" option, e.g. "Default (flex)". */
  emptyLabel?: string;
  onCommit: Commit<string>;
}

export function SelectField({
  id,
  label,
  hint,
  overridden,
  value,
  options,
  emptyLabel,
  onCommit,
}: SelectFieldProps) {
  const [error, setError] = useState<string | null>(null);
  // Keep a stored value selectable even if it is not one of the presets.
  const all = value && !options.includes(value) ? [...options, value] : options;

  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      overridden={overridden}
    >
      <Select
        id={id}
        className="h-8"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        onChange={(event) => {
          const result = onCommit(event.target.value);
          setError(result.ok ? null : result.error);
        }}
      >
        {emptyLabel !== undefined ? (
          <option value="">{emptyLabel}</option>
        ) : null}
        {all.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Select>
    </FieldShell>
  );
}

interface CheckboxFieldProps {
  id: string;
  label: string;
  checked: boolean;
  hint?: string;
  onCommit: Commit<boolean>;
}

export function CheckboxField({
  id,
  label,
  checked,
  hint,
  onCommit,
}: CheckboxFieldProps) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          aria-describedby={describedBy(id, hint, error)}
          onChange={(event) => {
            const result = onCommit(event.target.checked);
            setError(result.ok ? null : result.error);
          }}
          className="size-4 accent-(--primary)"
        />
        <Label htmlFor={id} className="text-xs">
          {label}
        </Label>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface ColorFieldProps extends Omit<ShellProps, "children" | "error"> {
  value: string;
  /** Value inherited from a larger breakpoint, for the swatch and placeholder. */
  effective?: string;
  onCommit: Commit<string>;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Free-form value (hex, rgb(), token(...)) plus a native picker for hex colours. */
export function ColorField({
  id,
  label,
  hint,
  overridden,
  value,
  effective,
  onCommit,
}: ColorFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const swatch =
    [value, effective].find((v) => v && HEX_COLOR.test(v)) ?? "#000000";

  const commit = (next: string) => {
    const result = onCommit(next);
    setError(result.ok ? null : result.error);
  };

  return (
    <FieldShell
      id={id}
      label={label}
      hint={hint}
      error={error}
      overridden={overridden}
    >
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={swatch}
          onChange={(event) => commit(event.target.value)}
          className={cn(
            "h-8 w-9 shrink-0 cursor-pointer rounded-md border border-input bg-surface p-0.5",
          )}
        />
        <Input
          id={id}
          className="h-8"
          value={draft ?? value}
          placeholder={effective ?? "#000000"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error)}
          onChange={(event) => {
            setDraft(event.target.value);
            commit(event.target.value);
          }}
          onBlur={() => {
            setDraft(null);
            setError(null);
          }}
        />
      </div>
    </FieldShell>
  );
}
