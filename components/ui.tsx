"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import { createContext, startTransition, useActionState, useContext } from "react";
import { Icon } from "./icons";
import { easternDigits } from "@/lib/arabic";

export type FormState = { error?: string; done?: string };
export type FormAction = (state: FormState, data: FormData) => Promise<FormState>;

const Pending = createContext(false);

export function Submit({ children, className = "button wide", ...rest }: React.ComponentProps<"button">) {
  const pending = useContext(Pending);
  return (
    <button type="submit" className={className} {...rest} disabled={pending}>
      {children}
    </button>
  );
}

/** A form bound to a server action, showing its error or success above the button. */
export function ActionForm({ action, children, className = "stack", submit }: { action: FormAction; children?: React.ReactNode; className?: string; submit: React.ReactNode }) {
  const [state, run, pending] = useActionState(action, {});
  // React empties a form after its action, even a failed one. Submitting by hand keeps what was typed.
  function submitByHand(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => run(data));
  }
  return (
    <Pending value={pending}>
      <form className={className} action={run} onSubmit={submitByHand}>
        {children}
        <Message state={state} />
        {submit}
      </form>
    </Pending>
  );
}

export function Message({ state }: { state: FormState }) {
  return (
    <div aria-live="polite">
      {state.error && <p className="error">{state.error}</p>}
      {state.done && <p className="notice">{state.done}</p>}
    </div>
  );
}

/** One-tap action. With `confirm`, the first tap says what will happen and asks again. */
export function TapButton({ action, children, className = "button small white", confirm }: { action: FormAction; children: React.ReactNode; className?: string; confirm?: string }) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <Pending value={pending}>
      <form action={run}>
        {confirm ? (
          <details>
            <summary className={className}>{children}</summary>
            <p className="quiet">{confirm}</p>
            <Submit className={className}>أيوه، متأكد</Submit>
          </details>
        ) : (
          <Submit className={className}>{children}</Submit>
        )}
        <Message state={state} />
      </form>
    </Pending>
  );
}

export function Tabs({ waiting }: { waiting: number }) {
  const path = usePathname();
  const tabs = [
    { href: "/", icon: "book", label: "الدليل", on: path === "/" || path.startsWith("/p/") },
    { href: "/questions", icon: "ask", label: "الأسئلة", on: path.startsWith("/questions") },
    { href: "/recommend", icon: "plus", label: "رشّح", on: path === "/recommend" },
    { href: "/me", icon: "user", label: "أنا", on: path === "/me" || path === "/admin", dot: waiting },
  ];
  return (
    <nav className="tabs" aria-label="التنقل">
      <ul>
        {tabs.map((t) => (
          <li key={t.href}>
            <Link href={t.href} aria-current={t.on ? "page" : undefined}>
              <Icon name={t.icon} size={24} />
              {t.label}
              {!!t.dot && (
                <span className="dot">
                  {easternDigits(t.dot)}
                  <span className="visually-hidden"> مستنيين موافقتك</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
