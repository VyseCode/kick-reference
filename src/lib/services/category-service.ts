import { connectDB } from "@/lib/db";
import { Category, Channel } from "@/lib/models";
import { notFound } from "@/lib/api-error";
import { serialize } from "@/lib/serialize";
import { hydrateChannels } from "@/lib/services/channel-service";

export async function listCategories() {
  await connectDB();
  const categories = await Category.find({}).sort({ name: 1 }).limit(100).lean();
  if (categories.length === 0) return [];
  const slugs = categories.map((c) => c.slug);
  const live = await Channel.find({ categorySlug: { $in: slugs }, isLive: true })
    .select("categorySlug viewerCount")
    .lean();
  const counts = new Map<string, { channels: number; viewers: number }>();
  for (const ch of live) {
    const cur = counts.get(ch.categorySlug) ?? { channels: 0, viewers: 0 };
    cur.channels += 1;
    cur.viewers += ch.viewerCount;
    counts.set(ch.categorySlug, cur);
  }
  return categories.map((c) => ({
    ...serialize(c as never),
    liveChannelCount: counts.get(c.slug)?.channels ?? 0,
    liveViewerCount: counts.get(c.slug)?.viewers ?? 0,
  }));
}

export async function getCategory(slug: string) {
  await connectDB();
  const category = await Category.findOne({ slug: slug.toLowerCase() }).lean();
  if (!category) throw notFound("Category not found.");
  const channels = await Channel.find({ categorySlug: category.slug, isLive: true })
    .sort({ viewerCount: -1, _id: -1 })
    .limit(48)
    .lean();
  return {
    category: serialize(category as never),
    channels: await hydrateChannels(channels as never),
  };
}
