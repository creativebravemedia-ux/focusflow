import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="space-y-3 py-10">
      <h1 className="text-xl font-semibold">There is nothing here</h1>
      <p className="text-muted-foreground">The page may have moved, or the link is wrong.</p>
      <Link href="/" className={buttonVariants()}>
        Go to Home
      </Link>
    </div>
  );
}
