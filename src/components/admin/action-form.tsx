"use client";

import { createContext, startTransition, useActionState, useContext, type FormEvent, type ReactNode } from "react";
import type { ActionState } from "@/lib/action";
import { CheckField, SelectField, TextArea, TextField } from "../ui/field";

const Errors = createContext<Record<string, string>>({});
type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

/** Runs a server action and shows its answer. Typed values survive a failed save. */
export function ActionForm({
  action,
  children,
  submit = "Save",
  tone = "ink",
  className = "space-y-5",
  confirm,
  hidden = {},
}: {
  action: Action;
  children?: ReactNode;
  submit?: ReactNode;
  tone?: "ink" | "line" | "plain" | "none";
  className?: string;
  confirm?: string;
  hidden?: Record<string, string>;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(data));
  };
  const styles = { ink: "btn btn-ink", line: "btn btn-line min-h-11 px-5", plain: "link py-1 text-sm", none: "" };
  return (
    <Errors.Provider value={state?.fields ?? {}}>
      <form onSubmit={onSubmit} className={className} aria-busy={pending} noValidate>
        {Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        {children}
        {tone !== "none" && (
          <button type="submit" disabled={pending} className={styles[tone]}>
            {pending ? "Working" : submit}
          </button>
        )}
        <p role="status" className={`text-sm empty:hidden ${state?.ok ? "text-ink" : "text-alert"}`}>
          {pending ? "" : state?.message}
        </p>
      </form>
    </Errors.Provider>
  );
}

type Props<T extends (...args: never[]) => ReactNode> = Parameters<T>[0];
const useError = (name: string) => useContext(Errors)[name];

export function Input(props: Props<typeof TextField>) {
  return <TextField {...props} error={useError(props.name)} />;
}
export function Area(props: Props<typeof TextArea>) {
  return <TextArea {...props} error={useError(props.name)} />;
}
export function Select(props: Props<typeof SelectField>) {
  return <SelectField {...props} error={useError(props.name)} />;
}
export function Check(props: Props<typeof CheckField>) {
  return <CheckField {...props} error={useError(props.name)} />;
}
