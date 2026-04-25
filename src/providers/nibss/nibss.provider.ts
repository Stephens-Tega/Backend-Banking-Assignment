import { env } from "../../config/env";
import { MockNibssProvider } from "./mock-nibss.provider";
import { LiveNibssProvider } from "./live-nibss.provider";
import { NibssProvider } from "./nibss.types";

const mockProvider = new MockNibssProvider();
const liveProvider = new LiveNibssProvider();

export const nibssProvider: NibssProvider = env.NIBSS_PROVIDER_MODE === "live" ? liveProvider : mockProvider;

export function resetNibssProviderState() {
  if (nibssProvider.reset) {
    nibssProvider.reset();
  }
}
