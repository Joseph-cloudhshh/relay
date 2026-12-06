import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Link2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ownerCreateLink } from "@/lib/server-fns";
import { ownerCode } from "@/lib/ownerAuth";
import CopyLinkButton from "@/components/app/CopyLinkButton";
import { inviteUrl } from "@/lib/invite";

export default function LinkGenerator({ onCreated, inputRef }) {
  const create = useServerFn(ownerCreateLink);
  const [label, setLabel] = useState("");
  const [expiry, setExpiry] = useState("7");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    if (!label.trim()) {
      setError("Give this link a name so you can tell it apart later.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const link = await create({
        data: { code: ownerCode(), label: label.trim(), expiresInDays: Number(expiry) },
      });
      setCreated(link);
      setLabel("");
      toast.success("Invite link created");
      onCreated?.();
    } catch {
      setError("Could not create the link. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="status-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="label-mono">new invite link</p>
          <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.01em] text-foreground">
            Generate a link for your team
          </h2>
        </div>
        <Sparkles className="h-5 w-5 shrink-0 text-primary" />
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="link-label" className="label-mono">
            label
          </Label>
          <Input
            id="link-label"
            ref={inputRef}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Field team"
            maxLength={80}
            className="text-base sm:text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="link-expiry" className="label-mono">
            expires
          </Label>
          <Select value={expiry} onValueChange={setExpiry}>
            <SelectTrigger id="link-expiry" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">in 24 hours</SelectItem>
              <SelectItem value="7">in 7 days</SelectItem>
              <SelectItem value="30">in 30 days</SelectItem>
              <SelectItem value="90">in 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <Button type="submit" disabled={saving} className="w-full gap-2 font-semibold">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
          Generate invite link
        </Button>
      </form>

      {created ? (
        <div className="mt-5 rounded-lg border border-primary/25 bg-primary/5 p-3">
          <p className="label-mono">share this link</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-foreground">
              {inviteUrl(created.code)}
            </span>
            <CopyLinkButton code={created.code} label="" variant="secondary" />
          </div>
        </div>
      ) : null}
    </section>
  );
}