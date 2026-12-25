import { logoText } from "@/lib/names";

/**
 * The logo is drawn from the brand name in Admin > Settings, so renaming the shop
 * renames it everywhere: header, footer, emails and link previews.
 */
export function Wordmark({ name, size = "sm" }: { name: string; size?: "sm" | "xl" }) {
  if (size === "xl") {
    // Scales the name to the full width of its container, whatever its length.
    const width = Math.max(name.length, 3) * 92;
    return (
      <svg viewBox={`0 0 ${width} 96`} className="block h-auto w-full" role="img" aria-label={name}>
        <text x="0" y="82" textLength={width} lengthAdjust="spacing" fontSize="104" fill="currentColor" style={{ fontFamily: "var(--font-display)" }}>
          {logoText(name)}
        </text>
      </svg>
    );
  }
  // Longer names are set tighter, so they stay clear of the menu and bag on small phones.
  const tracking = name.length > 7 ? "0.2em" : "0.34em";
  return (
    <span className="font-display text-[1.35rem] leading-none whitespace-nowrap max-[359px]:text-[1.05rem] lg:text-[1.6rem]" style={{ letterSpacing: tracking, marginRight: `-${tracking}` }}>
      {logoText(name)}
    </span>
  );
}
