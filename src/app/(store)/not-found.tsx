import Link from "next/link";

export default function NotFound() {
  return (
    <div className="frame min-h-[60vh] pt-16 pb-24">
      <h1 className="display-lg">We could not find that page</h1>
      <p className="mt-4 max-w-md text-charcoal">It may have moved, or the item may no longer be listed.</p>
      <Link href="/shop" className="btn btn-ink mt-8">
        Shop all
      </Link>
    </div>
  );
}
