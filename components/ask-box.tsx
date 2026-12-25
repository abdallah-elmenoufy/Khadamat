"use client";

import { useState } from "react";
import { suggestFor } from "@/lib/search";
import type { Job, Person } from "@/lib/types";
import { PersonRow } from "./person-row";
import { ActionForm, Submit, type FormAction } from "./ui";

/** Ask the neighbours. People who may already answer show up while typing. */
export function AskBox({ action, people, jobs, initial }: { action: FormAction; people: Person[]; jobs: Job[]; initial: string }) {
  const [body, setBody] = useState(initial);
  const found = body.trim().length > 2 ? suggestFor(people, jobs, body).slice(0, 3) : [];
  return (
    <>
      <div className="ask">
        <h1 className="title big">مين يعرف حد؟</h1>
        <ActionForm action={action} className="stack" submit={<Submit>اسأل الجيران</Submit>}>
          <label className="field">
            <span className="visually-hidden">سؤالك</span>
            <input name="body" value={body} onChange={(e) => setBody(e.target.value)} required minLength={4} maxLength={200} placeholder="بيصلّح تكييف في الحي التامن؟" autoComplete="off" />
          </label>
        </ActionForm>
      </div>
      {found.length > 0 && (
        <section className="panel" aria-live="polite">
          <h2 className="section">دول موجودين في الدليل</h2>
          <ul className="list">{found.map((p) => <li key={p.id}><PersonRow person={p} jobs={jobs} /></li>)}</ul>
        </section>
      )}
    </>
  );
}
