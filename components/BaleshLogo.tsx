import Image from "next/image";

// The Balesh brand mark — teal badge with the Arabic "ب". Replaces the old CSS
// placeholder. Pair with the "Balesh" wordmark where a full lockup is needed.
export default function BaleshLogo({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <Image
      src="/balesh-logo.png"
      alt="Balesh"
      width={size}
      height={size}
      className={className}
      style={{ width: size, height: size }}
    />
  );
}
