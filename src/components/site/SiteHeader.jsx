import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="font-display text-[22px] font-extrabold tracking-[-0.03em] text-foreground">
          Relay
        </Link>
        <Button asChild size="sm" variant="outline">
          <Link to="/login">Admin sign in</Link>
        </Button>
      </div>
    </header>
  );
}
