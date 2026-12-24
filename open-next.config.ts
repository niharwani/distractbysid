import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // No incremental cache / tag cache / queue bindings yet.
  // When D1 / R2 / KV are added, declare them here.
});
