import { useWifiNetworks } from "@/components/WifiNetworksPanel";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const OTHER = "__other__";

export function WifiNameSelect({
  value,
  onChange,
  id = "wifi",
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}) {
  const { data: networks = [] } = useWifiNetworks();
  const options = networks.filter((n) => n.active || n.name === value);
  const isKnown = options.some((n) => n.name === value);
  const showManual = !!value && !isKnown;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>WiFi / network name</Label>
      {options.length > 0 ? (
        <>
          <Select
            value={showManual ? OTHER : value || ""}
            onValueChange={(v) => onChange(v === OTHER ? " " : v === "__none__" ? "" : v)}
          >
            <SelectTrigger id={id}>
              <SelectValue placeholder="Select a WiFi network" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">None</SelectItem>
              {options.map((n) => (
                <SelectItem key={n.id} value={n.name}>
                  {n.name}
                </SelectItem>
              ))}
              <SelectItem value={OTHER}>Other (type manually)</SelectItem>
            </SelectContent>
          </Select>
          {showManual && (
            <Input
              value={value.trim()}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Type the WiFi name"
              maxLength={100}
              autoFocus
            />
          )}
        </>
      ) : (
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. HomeWiFi-5G"
          maxLength={100}
        />
      )}
      <p className="text-xs text-muted-foreground">
        Manage the list of WiFi names in Settings. Used on the subscriber record and in SMS
        templates with {"{wifi}"}.
      </p>
    </div>
  );
}
