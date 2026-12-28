import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AddServiceDialog } from "@/components/AddServiceDialog";
import { ServiceLogo } from "@/components/ServiceLogo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney } from "@/lib/charges";
import { servicesQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/services")({
  head: () => ({
    meta: [
      { title: "Services — Unexpected Charge Tracker" },
      { name: "description", content: "The services you pay for and what you expect each to cost." },
      { property: "og:title", content: "Services — Unexpected Charge Tracker" },
      { property: "og:description", content: "The services you pay for and what you expect each to cost." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(servicesQuery),
  component: Services,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-sm text-destructive">
      Your services could not load. {error instanceof Error ? error.message : ""}
    </p>
  ),
  notFoundComponent: () => <p>Page not found.</p>,
});

function Services() {
  const queryClient = useQueryClient();
  const { data: services } = useSuspenseQuery(servicesQuery);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["services"] }),
        queryClient.invalidateQueries({ queryKey: ["charges"] }),
      ]);
      toast.success("Service deleted");
    },
    onError: () => toast.error("Could not delete this service"),
  });

  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <h1 className="truncate font-display text-3xl font-semibold">Services</h1>
        <AddServiceDialog />
      </div>

      {services.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          No services yet. Add the first thing you pay for.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card px-4 shadow-sheet">
          {services.map((service) => (
            <li
              key={service.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3"
            >
              <ServiceLogo name={service.name} category={service.category} logoUrl={service.logo_url} />
              <div className="min-w-0">
                <p className="truncate font-medium">{service.name}</p>
                <p className="text-xs text-muted-foreground">{service.category}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm">
                  {formatMoney(service.expected_amount)}{" "}
                  <span className="text-muted-foreground">expected</span>
                </span>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="icon-sm" variant="ghost" aria-label={`Delete ${service.name}`}>
                      <Trash2 />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete {service.name}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This also deletes every charge logged for it.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => remove.mutate(service.id)}>
                        Delete service
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
