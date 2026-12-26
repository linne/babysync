import { MutationCache, QueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/use-toast";

const taskKeys = new Set([
  "tasks",
  "tasks-week",
  "logs",
  "allTasks",
  "notifications",
  "unread-count",
]);
export const queryClientInstance = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _data, _context, mutation) => {
      if (!mutation.options.onError)
        toast({
          title: "Change could not be saved",
          description: error.message,
          variant: "destructive",
        });
    },
    onSuccess: () => {
      queryClientInstance.invalidateQueries({
        predicate: (q) => taskKeys.has(q.queryKey[0]),
      });
    },
  }),
  defaultOptions: { queries: { refetchOnWindowFocus: true, retry: 1 } },
});
