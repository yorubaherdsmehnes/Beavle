import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section pt-16 md:pt-24">
      <div className="wrap">
        <h1 className="display h-xl">That page is not here.</h1>
        <p className="lede mt-5">The link may be old or mistyped. Try one of these instead.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary no-underline">Go to the home page</Link>
          <Link href="/contact" className="btn btn-quiet no-underline">Contact us</Link>
        </div>
      </div>
    </section>
  );
}
