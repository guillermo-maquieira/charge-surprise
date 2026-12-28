import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES } from "@/lib/charges";

export function AddServiceDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [expected, setExpected] = useState("");
  const [category, setCategory] = useState<string>("Software");
  const [logoUrl, setLogoUrl] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      const amount = Number(expected);
      const trimmedName = name.trim();
      const trimmedLogo = logoUrl.trim();
      if (!trimmedName) throw new Error("Enter a name");
      if (!Number.isFinite(amount) || amount < 0) throw new Error("Enter an expected amount");
      if (trimmedLogo && !/^https:\/\//i.test(trimmedLogo)) {
        throw new Error("The logo link must start with https://");
      }
      const { error } = await supabase.from("services").insert({
        name: trimmedName,
        expected_amount: amount,
        category,
        logo_url: trimmedLogo || null,
      });
      if (error) throw new Error("Could not save this service");
    },
    onSuccess: async () => {
      setOpen(false);
      setName("");
      setExpected("");
      setLogoUrl("");
      await queryClient.invalidateQueries({ queryKey: ["services"] });
      toast.success("Service added");
    },
    onError: (error) => toast.error(error.message),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus /> Add service
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Add a service</DialogTitle>
            <DialogDescription>What you pay for, and how much you expect each charge to be.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="service-name">Name</Label>
            <Input
              id="service-name"
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Lovable"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="service-expected">Expected amount</Label>
              <Input
                id="service-expected"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                required
                value={expected}
                onChange={(event) => setExpected(event.target.value)}
                placeholder="20.00"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="service-category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="service-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="service-logo">Logo link (optional)</Label>
            <Input
              id="service-logo"
              type="url"
              value={logoUrl}
              onChange={(event) => setLogoUrl(event.target.value)}
              placeholder="https://…/logo.png"
            />
            <p className="text-xs text-muted-foreground">
              Leave empty to show an icon for the category.
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
