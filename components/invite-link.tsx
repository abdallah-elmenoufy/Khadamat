"use client";

import { useState } from "react";
import { Icon } from "./icons";

export function InviteLink({ link, group }: { link: string; group: string }) {
  const [copied, setCopied] = useState(false);
  const share = `https://wa.me/?text=${encodeURIComponent(`دليل ${group} للناس اللي جرّبناها:\n${link}`)}`;
  return (
    <>
      <label className="field">لينك الدعوة<input className="ltr" readOnly value={link} onFocus={(e) => e.target.select()} /></label>
      <div className="pair">
        <a className="button small dark" href={share} target="_blank" rel="noreferrer"><Icon name="chat" size={20} />واتساب</a>
        <button type="button" className="button small white" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>{copied ? "اتنسخ" : "انسخ"}</button>
      </div>
    </>
  );
}
