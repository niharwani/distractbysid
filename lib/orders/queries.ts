import { desc, eq, like, or, sql, and } from "drizzle-orm";
import type { Db } from "../db/client";
import { orders, orderItems, orderEvents, type OrderStatus } from "../db/schema";

export interface OrderListRow {
  id: number;
  number: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  totalPaise: number;
  createdAt: number;
  itemCount: number;
}

export interface ListOrdersParams {
  q?: string;
  status?: OrderStatus;
  page?: number;
  pageSize?: number;
}

export async function listOrders(db: Db, params: ListOrdersParams): Promise<{
  rows: OrderListRow[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const page     = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(5, params.pageSize ?? 25));
  const offset   = (page - 1) * pageSize;

  const filters = [];
  if (params.status) filters.push(eq(orders.status, params.status));
  if (params.q) {
    const term = `%${params.q.toLowerCase()}%`;
    filters.push(
      or(
        like(sql`lower(${orders.number})`,        term),
        like(sql`lower(${orders.customerEmail})`, term),
        like(sql`lower(${orders.customerName})`,  term)
      )
    );
  }
  const where = filters.length ? and(...filters) : undefined;

  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(orders).where(where);

  const rows = await db
    .select({
      id:            orders.id,
      number:        orders.number,
      status:        orders.status,
      customerName:  orders.customerName,
      customerEmail: orders.customerEmail,
      totalPaise:    orders.totalPaise,
      createdAt:     orders.createdAt,
      itemCount:     sql<number>`(SELECT COUNT(*) FROM order_items WHERE order_id = ${orders.id})`,
    })
    .from(orders)
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(pageSize)
    .offset(offset);

  return { rows: rows as OrderListRow[], total: Number(count), page, pageSize };
}

export async function getOrderById(db: Db, id: number) {
  return db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: {
      items:  true,
      events: { orderBy: (e, { desc: d }) => [d(e.createdAt)] },
    },
  });
}

export async function getOrderByNumber(db: Db, number: string) {
  return db.query.orders.findFirst({
    where: eq(orders.number, number),
    with: { items: true },
  });
}
