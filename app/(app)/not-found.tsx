import Link from "@/components/link";

export default function NotFound() {
  return (
    <main className="page with-tabs">
      <h1 className="title">مش موجود</h1>
      <p>الصفحة دي اتشالت أو اللينك غلط.</p>
      <Link className="button" href="/">ارجع للدليل</Link>
    </main>
  );
}
