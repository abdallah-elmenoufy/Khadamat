"use client";

import Link from "@/components/link";
import { startTransition, useActionState, useState } from "react";
import { readPaste } from "@/lib/paste";
import type { Job } from "@/lib/types";
import { ExperienceFields } from "./experience-fields";
import { Icon } from "./icons";
import { Message, type FormAction } from "./ui";

export function RecommendForm({ jobs, job, action, backTo }: { jobs: Job[]; job?: string; action: FormAction; backTo: string }) {
  const [state, run, pending] = useActionState(action, {});
  const [f, setF] = useState({ name: "", phone: "", landmark: "" });
  const [picked, setPicked] = useState<string[]>(job ? [job] : []);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");

  if (state.done) {
    return (
      <div className="stack">
        <Message state={state} />
        <Link className="button" href={backTo}>تمام</Link>
      </div>
    );
  }

  const bind = (key: keyof typeof f) => ({
    name: key,
    value: f[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [key]: e.target.value }),
  });

  function fill() {
    const read = readPaste(pasted, jobs);
    setF({ name: read.name || f.name, phone: read.phone || f.phone, landmark: read.landmark || f.landmark });
    if (read.jobs.length) setPicked(read.jobs);
    setPasting(false);
  }

  const chosen = jobs.filter((j) => picked.includes(j.id));

  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
    >
      {pasting ? (
        <div className="panel stack">
          <label className="field">
            الصق الرسالة هنا
            <textarea rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} autoFocus placeholder={"الأسطى حسن - فايبر عربيات\n01001234567\nقدام المدرسة"} />
          </label>
          <div className="pair">
            <button type="button" className="button small" onClick={fill} disabled={!pasted.trim()}>املا الخانات</button>
            <button type="button" className="button small white" onClick={() => setPasting(false)}>إلغاء</button>
          </div>
        </div>
      ) : (
        <button type="button" className="button dark" onClick={() => setPasting(true)}><Icon name="paste" size={20} />الصق رسالة من الواتساب</button>
      )}

      <label className="field">اسمه<input {...bind("name")} required minLength={2} maxLength={80} placeholder="الأسطى حسن" /></label>
      <label className="field">رقمه<input {...bind("phone")} type="tel" inputMode="tel" className="ltr" required maxLength={30} /></label>

      <fieldset>
        <legend>شغلته</legend>
        <div className="chips">
          {jobs.map((j) => (
            <label key={j.id} className="chip">
              <input type="checkbox" name="jobs" value={j.id} checked={picked.includes(j.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, j.id] : picked.filter((x) => x !== j.id))} />
              <span>{j.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {chosen.some((j) => j.min_neighbours > 1) && (
        <p className="notice">علشان ده حد بيدخل البيت أو مع الأولاد، هيظهر لما جارين يكونوا جرّبوه.</p>
      )}

      <label className="field">
        مكانه بالعلامات
        <input {...bind("landmark")} maxLength={200} placeholder="قدام المدرسة، جنب محل قطع الغيار" />
      </label>
      <label className="check"><input type="checkbox" name="comes_home" />بييجي لحد البيت</label>
      <label className="field">بيفتح إمتى؟<input name="hours" maxLength={120} placeholder="على الضهر، وإجازته الجمعة" /></label>

      <ExperienceFields sensitive={chosen.some((j) => j.sensitive)} />
      <label className="check"><input type="checkbox" name="agreed" required />سألته ووافق إن اسمه ورقمه يتحطوا هنا</label>

      <Message state={state} />
      <button className="button wide" disabled={pending}>ابعت الترشيح</button>
      <p className="quiet" style={{ textAlign: "center" }}>هيظهر للجيران بعد موافقة الأدمن</p>
    </form>
  );
}
