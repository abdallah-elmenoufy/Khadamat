"use client";

import { useState } from "react";
import { times as timesWords } from "@/lib/arabic";
import { Icon } from "./icons";

type Initial = { times: number; again: boolean | null; comment: string; relative: boolean };

/** How often, would you call them again, and a few words. Shared by both forms. */
export function ExperienceFields({ initial, sensitive }: { initial?: Initial; sensitive: boolean }) {
  const [n, setN] = useState(initial?.times ?? 1);
  const words = n === 0 ? "أعرفه بس" : n === 5 ? "٥ مرات أو أكتر" : timesWords(n);
  return (
    <>
      <div className="row">
        <strong id="times-label">جرّبته كام مرة؟</strong>
        <div className="row" role="group" aria-labelledby="times-label">
          <button type="button" className="button small white" aria-label="أقل" onClick={() => setN(Math.max(0, n - 1))} disabled={n === 0}><Icon name="minus" size={20} /></button>
          <strong aria-live="polite" style={{ minWidth: "6.5rem", textAlign: "center" }}>{words}</strong>
          <button type="button" className="button small white" aria-label="أكتر" onClick={() => setN(Math.min(5, n + 1))} disabled={n === 5}><Icon name="plus" size={20} /></button>
        </div>
        <input type="hidden" name="times" value={n} />
      </div>
      {n > 0 && (
        <fieldset>
          <legend>هتكلّمه تاني؟</legend>
          <div className="pair">
            <label className="chip"><input type="radio" name="again" value="yes" required defaultChecked={initial?.again === true} /><span>أيوه، أكيد</span></label>
            <label className="chip"><input type="radio" name="again" value="no" required defaultChecked={initial?.again === false} /><span>لأ</span></label>
          </div>
        </fieldset>
      )}
      <label className="field">
        احكي للجيران
        <textarea name="comment" rows={3} maxLength={600} defaultValue={initial?.comment} placeholder="الشغل، السعر، المواعيد" />
        <small>{sensitive ? "من غير تفاصيل عن مرض أو قضية، ليك أو لغيرك." : "اوصف الشغل نفسه، من غير عناوين أو أسماء حد تاني."}</small>
      </label>
      <label className="check"><input type="checkbox" name="relative" defaultChecked={initial?.relative} />ده قريبي أو شغلي أنا</label>
    </>
  );
}
