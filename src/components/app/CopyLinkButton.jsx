import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inviteUrl } from "@/lib/invite";

export default function CopyLinkButton({ code, size = "sm", label = "Copy link", variant = "outline" }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl(code));
      setCopied(true);
      toast.success("Invite link copied");
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy the link");
    }
  };

  return (
    <Button type="button" size={size} variant={variant} onClick={copy} className="gap-1.5">
      {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
      {label ? <span>{copied ? "Copied" : label}</span> : null}
    </Button>
  );
}