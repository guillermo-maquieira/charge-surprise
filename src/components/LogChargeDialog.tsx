import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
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
import { formatMoney, unexpectedChargeMessage } from "@/lib/charges";
import { sendChargePush } from "@/lib/push.functions";

type Service = { id: string; name: string; expected_amount: number };

export function LogChargeDialog({ services }: { services: Service[] }) {
  const queryClient = useQueryClient();
  const sendPush = useServerFn(sendChargePush);
  const [open, setOpen] = useState(false);
  const [serviceId, setServiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));

  const save = useMutation({
    mutationFn: async () => {
      const value = Number(amount);
      if (!serviceId) throw new Error("Choose a service");
      if (!Number.isFinite(value) || value <= 0) throw new Error("Enter an amount above 0");
      if (!date) throw new Error("Choose a date");
      const { data, error } = await supabase
        .from("charges")
        .insert({ service_id: serviceId, amount: value, charged_on: date })
        .select("id, amount, expected_amount, flagged, service:services(name)")
        .single();
      if (error) throw new Error("Could not save this charge");
      return data;
    },
    onSuccess: async (charge) => {
      setOpen(false);
      setAmount("");
      await queryClient.invalidateQueries({ queryKey: ["charges"] });
      if (!charge.flagged) {
        toast.success(`Logged ${formatMoney(charge.amount)}`);
        return;
      }
      toast.warning(
        unexpectedChargeMessage(charge.service?.name ?? "a service", charge.amount, charge.expected_amount),
      );
      try {
        const result = await sendPush({ data: { chargeId: charge.id } });
        if (result.status === "sent") toast.success("Notification sent to your devices");
        else if (result.status === "failed") toast.error("The notification could not be delivered");
      } catch {
        toast.error("The notification could not be sent");
      }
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
        <Button disabled={services.length === 0}>
          <Plus /> Log charge
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Log a charge</DialogTitle>
            <DialogDescription>
              Charges more than 10% above the expected amount are flagged.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="charge-service">Service</Label>
            <Select value={serviceId} onValueChange={setServiceId}>
              <SelectTrigger id="charge-service">
                <SelectValue placeholder="Choose a service" />
              </SelectTrigger>
              <SelectContent>
                {services.map((service) => (
                  <SelectItem key={service.id} value={service.id}>
                    {service.name} — {formatMoney(service.expected_amount)} expected
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="charge-amount">Amount</Label>
              <Input
                id="charge-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="charge-date">Date</Label>
              <Input
                id="charge-date"
                type="date"
                required
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save charge"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
