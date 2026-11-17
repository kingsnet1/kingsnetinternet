import { queryOptions, useQuery } from "@tanstack/react-query";
import logoAsset from "@/assets/kingsnetwifi-logo.png.asset.json";
import { DEFAULT_BRANDING, getBranding } from "@/lib/branding.functions";

export const brandingQuery = queryOptions({
  queryKey: ["branding"],
  queryFn: () => getBranding(),
  staleTime: 60_000,
});

export function useBranding() {
  const { data } = useQuery(brandingQuery);
  const b = data ?? DEFAULT_BRANDING;
  return { ...b, logo: b.logo_url || logoAsset.url };
}
