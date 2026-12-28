import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";

/** Mark a flagged charge reviewed, or delete a charge. */
export function useChargeActions(onDeleted?: () => void) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["charges"] });

  const review = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("charges").update({ reviewed: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Marked as reviewed");
    },
    onError: () => toast.error("Could not mark this charge as reviewed"),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("charges").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      onDeleted?.();
      await refresh();
      toast.success("Charge deleted");
    },
    onError: () => toast.error("Could not delete this charge"),
  });

  return { review, remove };
}
