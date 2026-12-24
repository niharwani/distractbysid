import { and, desc, eq, gte, inArray, notInArray, or, sql } from "drizzle-orm";
import type { Db } from "../db/client";
import { blogPosts, checkoutLeads, mediaAssets, orderItems, orders, productMedia, products, stockEvents } from "../db/schema";
import { resolveMediaUrlSync } from "../media/url";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Orders that count toward revenue — exclude cancelled/refunded/still-pending.
const REVENUE_STATUSES = ["paid", "processing", "shipped", "delivered"] as const;

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return Math.floor(d.getTime() / 1000);
}
function unixDaysAgo(days: number): number {
  return Math.floor(Date.now() / 1000) - days * 86400;
}

export interface DashboardStats {
  revenue: { today: number; week: number; month: number; lifetime: number };
  orders:  { today: number; week: number; month: number; lifetime: number };
  aov:     number;  // all-time average order value in paise
  catalogue: { active: number; draft: number; archived: number };
  pending:   { pendingPayment: number; processing: number; shipped: number };
  alerts:    { outOfStock: number; lowStock: number; abandonedLeads: number; draftPosts: number };
}

export async function getDashboardStats(db: Db): Promise<DashboardStats> {
  const t0 = startOfToday();
  const d7 = unixDaysAgo(7);
  const d30 = unixDaysAgo(30);

  // Revenue + orders counts by time window. One pass each, SQL-side filtered.
  const revenueBase = and(inArray(orders.status, [...REVENUE_STATUSES]));

  const [rev] = await db
    .select({
      today:    sql<number>`COALESCE(SUM(CASE WHEN ${orders.createdAt} >= ${t0}  THEN ${orders.totalPaise} ELSE 0 END), 0)`,
      week:     sql<number>`COALESCE(SUM(CASE WHEN ${orders.createdAt} >= ${d7}  THEN ${orders.totalPaise} ELSE 0 END), 0)`,
      month:    sql<number>`COALESCE(SUM(CASE WHEN ${orders.createdAt} >= ${d30} THEN ${orders.totalPaise} ELSE 0 END), 0)`,
      lifetime: sql<number>`COALESCE(SUM(${orders.totalPaise}), 0)`,
    })
    .from(orders)
    .where(revenueBase);

  const [ordersCount] = await db
    .select({
      today:    sql<number>`SUM(CASE WHEN ${orders.createdAt} >= ${t0}  THEN 1 ELSE 0 END)`,
      week:     sql<number>`SUM(CASE WHEN ${orders.createdAt} >= ${d7}  THEN 1 ELSE 0 END)`,
      month:    sql<number>`SUM(CASE WHEN ${orders.createdAt} >= ${d30} THEN 1 ELSE 0 END)`,
      lifetime: sql<number>`COUNT(*)`,
    })
    .from(orders);

  const aov = Number(ordersCount.lifetime) > 0
    ? Math.round(Number(rev.lifetime) / Number(ordersCount.lifetime))
    : 0;

  // Fulfilment pipeline counts
  const [pending] = await db
    .select({
      pendingPayment: sql<number>`SUM(CASE WHEN ${orders.status} = 'pending_payment' THEN 1 ELSE 0 END)`,
      processing:     sql<number>`SUM(CASE WHEN ${orders.status} IN ('paid','processing') THEN 1 ELSE 0 END)`,
      shipped:        sql<number>`SUM(CASE WHEN ${orders.status} = 'shipped' THEN 1 ELSE 0 END)`,
    })
    .from(orders);

  // Catalogue state
  const [cat] = await db
    .select({
      active:   sql<number>`SUM(CASE WHEN ${products.status} = 'active'   THEN 1 ELSE 0 END)`,
      draft:    sql<number>`SUM(CASE WHEN ${products.status} = 'draft'    THEN 1 ELSE 0 END)`,
      archived: sql<number>`SUM(CASE WHEN ${products.status} = 'archived' THEN 1 ELSE 0 END)`,
    })
    .from(products);

  // Stock alerts
  const [stockAlerts] = await db
    .select({
      out: sql<number>`SUM(CASE WHEN ${products.stock} = 0 THEN 1 ELSE 0 END)`,
      low: sql<number>`SUM(CASE WHEN ${products.stock} > 0 AND ${products.stock} <= ${products.lowStockThreshold} THEN 1 ELSE 0 END)`,
    })
    .from(products);

  // Abandoned leads = leads without a converted order
  const [{ cnt: abandonedLeads }] = await db
    .select({ cnt: sql<number>`COUNT(*)` })
    .from(checkoutLeads)
    .where(sql`${checkoutLeads.convertedOrderId} IS NULL`);

  const [{ cnt: draftPosts }] = await db
    .select({ cnt: sql<number>`COUNT(*)` })
    .from(blogPosts)
    .where(eq(blogPosts.status, "draft"));

  return {
    revenue: {
      today:    Number(rev.today),
      week:     Number(rev.week),
      month:    Number(rev.month),
      lifetime: Number(rev.lifetime),
    },
    orders: {
      today:    Number(ordersCount.today),
      week:     Number(ordersCount.week),
      month:    Number(ordersCount.month),
      lifetime: Number(ordersCount.lifetime),
    },
    aov,
    catalogue: {
      active:   Number(cat.active),
      draft:    Number(cat.draft),
      archived: Number(cat.archived),
    },
    pending: {
      pendingPayment: Number(pending.pendingPayment),
      processing:     Number(pending.processing),
      shipped:        Number(pending.shipped),
    },
    alerts: {
      outOfStock:     Number(stockAlerts.out),
      lowStock:       Number(stockAlerts.low),
      abandonedLeads: Number(abandonedLeads),
      draftPosts:     Number(draftPosts),
    },
  };
}

export interface OrdersPerDay {
  dateIso: string;      // "2026-11-28"
  dateLabel: string;    // "Nov 28"
  count: number;
  revenuePaise: number;
}

// Orders per day over the last N days (zero-filled so the chart is continuous).
export async function getOrdersPerDay(db: Db, days = 14): Promise<OrdersPerDay[]> {
  const since = unixDaysAgo(days - 1);  // include today
  const rows = await db
    .select({
      dateIso: sql<string>`date(${orders.createdAt}, 'unixepoch')`,
      count:   sql<number>`COUNT(*)`,
      revenuePaise: sql<number>`COALESCE(SUM(CASE WHEN ${orders.status} IN ('paid','processing','shipped','delivered') THEN ${orders.totalPaise} ELSE 0 END), 0)`,
    })
    .from(orders)
    .where(gte(orders.createdAt, since))
    .groupBy(sql`date(${orders.createdAt}, 'unixepoch')`);

  const byDate = new Map(rows.map((r) => [r.dateIso, r]));

  // Zero-fill days
  const out: OrdersPerDay[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
    const hit = byDate.get(iso);
    out.push({
      dateIso:      iso,
      dateLabel:    label,
      count:        hit ? Number(hit.count) : 0,
      revenuePaise: hit ? Number(hit.revenuePaise) : 0,
    });
  }
  return out;
}

export interface CategoryBucket {
  category: string;
  orders: number;
  revenuePaise: number;
}

export async function getTopCategories(db: Db, limit = 6): Promise<CategoryBucket[]> {
  const rows = await db
    .select({
      category:     orderItems.categorySnapshot,
      orders:       sql<number>`COUNT(DISTINCT ${orderItems.orderId})`,
      revenuePaise: sql<number>`COALESCE(SUM(${orderItems.subtotalPaise}), 0)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(inArray(orders.status, [...REVENUE_STATUSES]))
    .groupBy(orderItems.categorySnapshot);

  return rows
    .filter((r): r is { category: string; orders: number; revenuePaise: number } => !!r.category)
    .map((r) => ({
      category: r.category!,
      orders: Number(r.orders),
      revenuePaise: Number(r.revenuePaise),
    }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
    .slice(0, limit);
}

export interface TopProduct {
  productId: number | null;
  name: string;
  slug: string;
  unitsSold: number;
  revenuePaise: number;
  img: string | null;
}

export async function getTopProducts(db: Db, limit = 6): Promise<TopProduct[]> {
  const { env } = await getCloudflareContext({ async: true });

  const rows = await db
    .select({
      productId:    orderItems.productId,
      name:         orderItems.nameSnapshot,
      slug:         orderItems.slugSnapshot,
      unitsSold:    sql<number>`COALESCE(SUM(${orderItems.qty}), 0)`,
      revenuePaise: sql<number>`COALESCE(SUM(${orderItems.subtotalPaise}), 0)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(inArray(orders.status, [...REVENUE_STATUSES]))
    .groupBy(orderItems.productId, orderItems.slugSnapshot, orderItems.nameSnapshot);

  const top = rows
    .map((r) => ({
      productId: r.productId,
      name: r.name,
      slug: r.slug,
      unitsSold: Number(r.unitsSold),
      revenuePaise: Number(r.revenuePaise),
    }))
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
    .slice(0, limit);

  if (top.length === 0) return [];

  const pids = top.map((t) => t.productId).filter((x): x is number => x != null);
  const imageRows = pids.length
    ? await db
        .select({ productId: productMedia.productId, storageKey: mediaAssets.storageKey })
        .from(productMedia)
        .innerJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
        .where(and(eq(productMedia.isPrimary, 1), inArray(productMedia.productId, pids)))
    : [];
  const imgByPid = new Map(imageRows.map((r) => [r.productId, r.storageKey]));

  return top.map((t) => ({
    ...t,
    img: t.productId != null && imgByPid.has(t.productId)
      ? resolveMediaUrlSync(imgByPid.get(t.productId)!, env.R2_PUBLIC_URL)
      : null,
  }));
}

export interface RecentOrderRow {
  id: number;
  number: string;
  status: string;
  customerName: string;
  totalPaise: number;
  createdAt: number;
}

export async function getRecentOrders(db: Db, limit = 8): Promise<RecentOrderRow[]> {
  return db
    .select({
      id: orders.id,
      number: orders.number,
      status: orders.status,
      customerName: orders.customerName,
      totalPaise: orders.totalPaise,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .orderBy(desc(orders.createdAt))
    .limit(limit);
}

export interface LowStockRow {
  id: number;
  name: string;
  slug: string;
  category: string;
  stock: number;
  threshold: number;
  img: string | null;
}

export async function getLowStockProducts(db: Db, limit = 8): Promise<LowStockRow[]> {
  const { env } = await getCloudflareContext({ async: true });
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      category: products.category,
      stock: products.stock,
      threshold: products.lowStockThreshold,
      storageKey: mediaAssets.storageKey,
    })
    .from(products)
    .leftJoin(productMedia, and(eq(productMedia.productId, products.id), eq(productMedia.isPrimary, 1)))
    .leftJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
    .where(sql`${products.stock} <= ${products.lowStockThreshold} AND ${products.status} != 'archived'`)
    .orderBy(products.stock, products.name)
    .limit(limit);

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    category: r.category,
    stock: r.stock,
    threshold: r.threshold,
    img: r.storageKey ? resolveMediaUrlSync(r.storageKey, env.R2_PUBLIC_URL) : null,
  }));
}
