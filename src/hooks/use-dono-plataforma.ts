import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** true somente para admins da empresa dona da plataforma. */
export function useDonoPlataforma() {
  return useQuery({
    queryKey: ["dono-plataforma"],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.rpc("eh_dono_plataforma");
      if (error) return false;
      return data === true;
    },
    staleTime: 30_000,
  });
}
