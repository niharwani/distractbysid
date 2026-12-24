import { and, asc, eq, isNull } from "drizzle-orm";
import type { Db } from "../client";
import { testimonials, type Testimonial } from "../schema";

export async function listActiveStoreTestimonials(db: Db, limit = 6): Promise<Testimonial[]> {
  return db
    .select()
    .from(testimonials)
    .where(and(eq(testimonials.status, "active"), isNull(testimonials.productId)))
    .orderBy(asc(testimonials.sort), asc(testimonials.createdAt))
    .limit(limit);
}

export async function listActiveProductTestimonials(db: Db, productId: number, limit = 6): Promise<Testimonial[]> {
  return db
    .select()
    .from(testimonials)
    .where(and(eq(testimonials.status, "active"), eq(testimonials.productId, productId)))
    .orderBy(asc(testimonials.sort), asc(testimonials.createdAt))
    .limit(limit);
}
