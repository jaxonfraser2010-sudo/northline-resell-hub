import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

type Base = { label: string; name: string; error?: string; hint?: ReactNode; optional?: boolean };

function Shell({ label, name, error, hint, optional, children }: Base & { children: ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 flex justify-between text-sm">
        {label}
        {optional && <span className="text-graphite">Optional</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${name}-hint`} className="mt-1.5 text-xs text-graphite">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-xs text-alert">
          {error}
        </p>
      )}
    </div>
  );
}

const aria = ({ name, error, hint }: Base) => ({
  id: name,
  name,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${name}-error` : hint ? `${name}-hint` : undefined,
});

export function TextField({ label, hint, error, optional, ...input }: Base & Omit<InputHTMLAttributes<HTMLInputElement>, "name">) {
  const base = { label, hint, error, optional, name: input.name };
  return (
    <Shell {...base}>
      <input {...input} {...aria(base)} className="field" />
    </Shell>
  );
}

export function TextArea({ label, hint, error, optional, ...input }: Base & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "name">) {
  const base = { label, hint, error, optional, name: input.name };
  return (
    <Shell {...base}>
      <textarea rows={6} {...input} {...aria(base)} className="field" />
    </Shell>
  );
}

export function SelectField({ label, hint, error, optional, children, ...input }: Base & Omit<SelectHTMLAttributes<HTMLSelectElement>, "name">) {
  const base = { label, hint, error, optional, name: input.name };
  return (
    <Shell {...base}>
      <select {...input} {...aria(base)} className="field">
        {children}
      </select>
    </Shell>
  );
}

export function CheckField({ name, error, children, ...input }: { name: string; error?: string; children: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="flex gap-3 text-sm leading-normal">
        <input type="checkbox" name={name} id={name} aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined} className="check mt-0.5" {...input} />
        <span>{children}</span>
      </label>
      {error && (
        <p id={`${name}-error`} className="mt-1.5 pl-8 text-xs text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
