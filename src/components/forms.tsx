"use client";

import { startTransition, useActionState } from "react";
import type { State } from "@/app/actions";

export function ActionForm({
  action,
  submit,
  children,
  className = "",
  variant = "btn",
  confirm,
}: {
  action: (state: State, form: FormData) => Promise<State>;
  submit: string;
  children?: React.ReactNode;
  className?: string;
  variant?: string;
  confirm?: string;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    // onSubmit + action keeps typed values when the server returns an error.
    <form
      method="post"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
    >
      {children}
      <div className="col-span-full flex flex-wrap items-center gap-3">
        <button className={variant} disabled={pending}>
          {pending ? "Patientez…" : submit}
        </button>
        {state.error && <p role="alert" className="text-sm font-medium text-red-700">{state.error}</p>}
        {state.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}
