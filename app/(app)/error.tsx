"use client";

export default function ErrorPage() {
  return (
    <main className="page with-tabs">
      <h1 className="title">الصفحة ما فتحتش</h1>
      <p>ممكن يكون النت ضعيف. جرّب تاني.</p>
      <button className="button" onClick={() => location.reload()}>جرّب تاني</button>
    </main>
  );
}
