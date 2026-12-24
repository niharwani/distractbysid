// Force dynamic — home blocks live in D1 and admin edits should show up
// on the next page load without a redeploy.
export const dynamic = "force-dynamic";

import { AnnouncementBar } from "@/components/announcement-bar";
import { HomeHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { getDb } from "@/lib/db/client";
import { listHomeBlocks } from "@/lib/home-blocks/queries";
import type { ParsedHomeBlock } from "@/lib/home-blocks/types";

import { HeroBlock } from "@/components/home-blocks/hero";
import { CategoryGridBlock } from "@/components/home-blocks/category-grid";
import { FreshlyPickedBlock } from "@/components/home-blocks/freshly-picked";
import { OutfitsTeaserBlock } from "@/components/home-blocks/outfits-teaser";
import { TenetsBlock } from "@/components/home-blocks/tenets";
import { TestimonialsBlock } from "@/components/home-blocks/testimonials";

export default async function HomePage() {
  const db = await getDb();
  const blocks = await listHomeBlocks(db, { onlyEnabled: true });

  return (
    <>
      <AnnouncementBar />
      <HomeHeader />
      {blocks.map((b) => (
        <BlockRenderer key={b.id} block={b} />
      ))}
      <SiteFooter variant="tall" />
    </>
  );
}

function BlockRenderer({ block }: { block: ParsedHomeBlock }) {
  switch (block.block.kind) {
    case "hero":           return <HeroBlock           data={block.block.data} />;
    case "category_grid":  return <CategoryGridBlock   data={block.block.data} />;
    case "freshly_picked": return <FreshlyPickedBlock  data={block.block.data} />;
    case "outfits_teaser": return <OutfitsTeaserBlock  data={block.block.data} />;
    case "tenets":         return <TenetsBlock         data={block.block.data} />;
    case "testimonials":   return <TestimonialsBlock   data={block.block.data} />;
  }
}
