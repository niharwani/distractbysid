import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/settings/queries";

// Server Component — reads the latest announcement text from settings so
// admins can change it from /admin/settings without a redeploy.
export async function AnnouncementBar() {
  const db = await getDb();
  const settings = await getSettings(db);
  const text = settings.announcement_text?.trim();
  if (!text) return null;
  return <div className="announcement">{text}</div>;
}
