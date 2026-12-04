import Image from "next/image";

/** Brand mark (transparent teal/amber PNG, light backgrounds only). */
export function Logo({ height = 40 }: { height?: number }) {
  return (
    <Image
      src="/brand/logo-mark.png"
      alt="TumpangParcel"
      width={1024}
      height={1024}
      priority
      style={{ height, width: "auto" }}
    />
  );
}

/** Full brand lockup (transparent teal/amber PNG, light backgrounds only). */
export function LogoFull({ height = 64 }: { height?: number }) {
  return (
    <Image
      src="/brand/logo-full.png"
      alt="TumpangParcel"
      width={2054}
      height={857}
      priority
      style={{ height, width: "auto", maxWidth: "100%" }}
    />
  );
}
