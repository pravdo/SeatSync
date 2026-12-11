import { InjectionToken } from "@angular/core";

/** Runtime settings, served by the deployment as /config.json so one build runs anywhere. */
export interface AppConfig {
  apiUrl: string;
  userPoolId: string;
  clientId: string;
  authUrl: string;
}

export const APP_CONFIG = new InjectionToken<AppConfig>("APP_CONFIG");

export async function loadAppConfig(): Promise<AppConfig> {
  const response = await fetch("/config.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not load /config.json (HTTP ${response.status})`);
  const config = (await response.json()) as Partial<AppConfig>;
  const keys = ["apiUrl", "userPoolId", "clientId", "authUrl"] as const;
  const missing = keys.filter((key) => typeof config[key] !== "string");
  if (missing.length) throw new Error(`config.json is missing ${missing.join(", ")}`);
  return config as AppConfig;
}
