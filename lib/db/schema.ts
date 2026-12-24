import { sql, relations } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";

// Mirrors migrations/0001_core.sql. Update both when schema changes.

export const mediaAssets = sqliteTable("media_assets", {
  id:         integer("id").primaryKey({ autoIncrement: true }),
  storageKey: text("storage_key").notNull().unique(),
  mime:       text("mime").notNull().default("image/jpeg"),
  width:      integer("width"),
  height:     integer("height"),
  bytes:      integer("bytes"),
  alt:        text("alt"),
  createdAt:  integer("created_at").notNull().default(sql`(unixepoch())`),
});

export const products = sqliteTable(
  "products",
  {
    id:              integer("id").primaryKey({ autoIncrement: true }),
    slug:            text("slug").notNull().unique(),
    name:            text("name").notNull(),
    category:        text("category").notNull(),
    categoryKind:    text("category_kind", { enum: ["jewellery", "outfits"] }).notNull().default("jewellery"),
    kind:            text("kind"),
    description:     text("description"),
    status:          text("status", { enum: ["draft", "active", "archived"] }).notNull().default("draft"),
    pricePaise:      integer("price_paise").notNull().default(0),
    compareAtPaise:  integer("compare_at_paise"),
    stock:           integer("stock").notNull().default(0),
    note:            text("note"),
    seoTitle:        text("seo_title"),
    seoDesc:         text("seo_desc"),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(1),
    isRecommended:   integer("is_recommended").notNull().default(0),
    recommendedRank: integer("recommended_rank").notNull().default(0),
    createdAt:       integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt:       integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_products_category").on(t.category),
    index("idx_products_status").on(t.status),
    index("idx_products_updated").on(t.updatedAt),
    index("idx_products_recommended").on(t.isRecommended, t.recommendedRank),
  ]
);

export const categories = sqliteTable(
  "categories",
  {
    id:        integer("id").primaryKey({ autoIncrement: true }),
    slug:      text("slug").notNull().unique(),
    name:      text("name").notNull(),
    kind:      text("kind", { enum: ["jewellery", "outfits"] }).notNull().default("jewellery"),
    sort:      integer("sort").notNull().default(0),
    createdAt: integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt: integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [index("idx_categories_kind").on(t.kind, t.sort)]
);

export const productMedia = sqliteTable(
  "product_media",
  {
    id:        integer("id").primaryKey({ autoIncrement: true }),
    productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    mediaId:   integer("media_id").notNull().references(() => mediaAssets.id, { onDelete: "restrict" }),
    sort:      integer("sort").notNull().default(0),
    isPrimary: integer("is_primary").notNull().default(0),
  },
  (t) => [
    uniqueIndex("uq_product_media").on(t.productId, t.mediaId),
    index("idx_product_media_product").on(t.productId, t.sort),
  ]
);

export const productVariants = sqliteTable(
  "product_variants",
  {
    id:          integer("id").primaryKey({ autoIncrement: true }),
    productId:   integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    sku:         text("sku").unique(),
    // Pre-existing (unused) 1D option columns — kept for schema stability.
    optionName:  text("option_name"),
    optionValue: text("option_value"),
    // New 2D axes added in migration 0011. Either can be null — a "Size-only"
    // product leaves colour null, a "Colour-only" leaves size null.
    colour:      text("colour"),
    size:        text("size"),
    pricePaise:  integer("price_paise"),
    stock:       integer("stock").notNull().default(0),
    sort:        integer("sort").notNull().default(0),
  },
  (t) => [index("idx_variants_product").on(t.productId)]
);

export const collections = sqliteTable("collections", {
  id:           integer("id").primaryKey({ autoIncrement: true }),
  slug:         text("slug").notNull().unique(),
  name:         text("name").notNull(),
  description:  text("description"),
  coverMediaId: integer("cover_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
  status:       text("status", { enum: ["draft", "active", "archived"] }).notNull().default("draft"),
  createdAt:    integer("created_at").notNull().default(sql`(unixepoch())`),
  updatedAt:    integer("updated_at").notNull().default(sql`(unixepoch())`),
});

export const collectionProducts = sqliteTable("collection_products", {
  collectionId: integer("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
  productId:    integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sort:         integer("sort").notNull().default(0),
});

export const bulkImports = sqliteTable(
  "bulk_imports",
  {
    id:           integer("id").primaryKey({ autoIncrement: true }),
    kind:         text("kind").notNull().default("products"),
    status:       text("status", { enum: ["pending", "committing", "committed", "cancelled", "errored"] }).notNull().default("pending"),
    filename:     text("filename"),
    createdBy:    text("created_by").notNull(),
    rowsTotal:    integer("rows_total").notNull().default(0),
    rowsNew:      integer("rows_new").notNull().default(0),
    rowsUpdated:  integer("rows_updated").notNull().default(0),
    rowsErrored:  integer("rows_errored").notNull().default(0),
    payload:      text("payload").notNull().default("[]"),
    error:        text("error"),
    committedOffset: integer("committed_offset").notNull().default(0),
    createdAt:    integer("created_at").notNull().default(sql`(unixepoch())`),
    committedAt:  integer("committed_at"),
  },
  (t) => [index("idx_bulk_imports_created").on(t.createdAt)]
);

export const homeBlocks = sqliteTable(
  "home_blocks",
  {
    id:        integer("id").primaryKey({ autoIncrement: true }),
    kind:      text("kind").notNull(),
    position:  integer("position").notNull(),
    enabled:   integer("enabled").notNull().default(1),
    content:   text("content").notNull().default("{}"),
    createdAt: integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt: integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [index("idx_home_blocks_position").on(t.position)]
);

export const orders = sqliteTable(
  "orders",
  {
    id:              integer("id").primaryKey({ autoIncrement: true }),
    number:          text("number").notNull().unique(),
    status:          text("status", {
      enum: ["pending_payment", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"],
    }).notNull().default("pending_payment"),

    customerEmail:   text("customer_email").notNull(),
    customerName:    text("customer_name").notNull(),
    customerPhone:   text("customer_phone"),

    shipLine1:       text("ship_line1").notNull(),
    shipLine2:       text("ship_line2"),
    shipCity:        text("ship_city").notNull(),
    shipState:       text("ship_state"),
    shipPincode:     text("ship_pincode").notNull(),
    shipCountry:     text("ship_country").notNull().default("IN"),

    subtotalPaise:   integer("subtotal_paise").notNull(),
    shippingPaise:   integer("shipping_paise").notNull().default(0),
    discountPaise:   integer("discount_paise").notNull().default(0),
    taxPaise:        integer("tax_paise").notNull().default(0),
    totalPaise:      integer("total_paise").notNull(),

    paymentProvider: text("payment_provider"),
    paymentRef:      text("payment_ref"),
    paidAt:          integer("paid_at"),

    trackingNumber:  text("tracking_number"),
    trackingCourier: text("tracking_courier"),
    trackingUrl:     text("tracking_url"),
    shippedAt:       integer("shipped_at"),
    deliveredAt:     integer("delivered_at"),

    notes:           text("notes"),

    createdAt:       integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt:       integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_orders_status").on(t.status),
    index("idx_orders_created").on(t.createdAt),
    index("idx_orders_email").on(t.customerEmail),
  ]
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id:               integer("id").primaryKey({ autoIncrement: true }),
    orderId:          integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    productId:        integer("product_id").references(() => products.id, { onDelete: "set null" }),
    variantId:        integer("variant_id"),  // soft ref — variants can be deleted
    slugSnapshot:     text("slug_snapshot").notNull(),
    nameSnapshot:     text("name_snapshot").notNull(),
    kindSnapshot:     text("kind_snapshot"),
    imageSnapshot:    text("image_snapshot"),
    categorySnapshot: text("category_snapshot"),
    colourSnapshot:   text("colour_snapshot"),
    sizeSnapshot:     text("size_snapshot"),
    qty:              integer("qty").notNull(),
    unitPricePaise:   integer("unit_price_paise").notNull(),
    subtotalPaise:    integer("subtotal_paise").notNull(),
  },
  (t) => [index("idx_order_items_order").on(t.orderId)]
);

export const orderEvents = sqliteTable(
  "order_events",
  {
    id:        integer("id").primaryKey({ autoIncrement: true }),
    orderId:   integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    kind:      text("kind").notNull(),
    message:   text("message").notNull(),
    createdBy: text("created_by"),
    createdAt: integer("created_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [index("idx_order_events_order").on(t.orderId, t.createdAt)]
);

export const stockEvents = sqliteTable(
  "stock_events",
  {
    id:          integer("id").primaryKey({ autoIncrement: true }),
    productId:   integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
    variantId:   integer("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    kind:        text("kind", {
      enum: ["order_reserve", "order_release", "admin_adjust", "bulk_update", "initial", "product_edit"],
    }).notNull(),
    change:      integer("change").notNull(),
    stockAfter:  integer("stock_after").notNull(),
    orderId:     integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    reason:      text("reason"),
    createdBy:   text("created_by"),
    createdAt:   integer("created_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_stock_events_product").on(t.productId, t.createdAt),
    index("idx_stock_events_kind").on(t.kind),
    index("idx_stock_events_order").on(t.orderId),
  ]
);

export const invoices = sqliteTable(
  "invoices",
  {
    id:                integer("id").primaryKey({ autoIncrement: true }),
    orderId:           integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    invoiceNumber:     text("invoice_number").notNull().unique(),
    kind:              text("kind", { enum: ["domestic_gst", "international"] }).notNull(),

    issuedAt:          integer("issued_at").notNull().default(sql`(unixepoch())`),
    customerName:      text("customer_name").notNull(),
    customerEmail:     text("customer_email").notNull(),
    customerPhone:     text("customer_phone"),
    shipAddressJson:   text("ship_address_json").notNull(),
    itemsJson:         text("items_json").notNull(),

    subtotalPaise:     integer("subtotal_paise").notNull(),
    shippingPaise:     integer("shipping_paise").notNull().default(0),
    discountPaise:     integer("discount_paise").notNull().default(0),
    gstRateBps:        integer("gst_rate_bps").notNull().default(0),
    isInterstate:      integer("is_interstate").notNull().default(0),
    cgstPaise:         integer("cgst_paise").notNull().default(0),
    sgstPaise:         integer("sgst_paise").notNull().default(0),
    igstPaise:         integer("igst_paise").notNull().default(0),
    totalPaise:        integer("total_paise").notNull(),
    currency:          text("currency").notNull().default("INR"),

    externalPdfKey:    text("external_pdf_key"),

    lastSentAt:        integer("last_sent_at"),
    lastSentTo:        text("last_sent_to"),
    sendCount:         integer("send_count").notNull().default(0),
    lastSendError:     text("last_send_error"),

    notes:             text("notes"),
    createdAt:         integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt:         integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_invoices_order").on(t.orderId),
    index("idx_invoices_issued").on(t.issuedAt),
    index("idx_invoices_kind").on(t.kind),
  ]
);

export const invoicesRelations = relations(invoices, ({ one }) => ({
  order: one(orders, { fields: [invoices.orderId], references: [orders.id] }),
}));

export const discounts = sqliteTable(
  "discounts",
  {
    id:                     integer("id").primaryKey({ autoIncrement: true }),

    name:                   text("name").notNull(),
    description:            text("description"),
    code:                   text("code"),
    codeNormalized:         text("code_normalized"),

    trigger:                text("trigger", { enum: ["code", "automatic"] }).notNull(),
    type:                   text("type", {
      enum: ["percent", "flat", "free_shipping", "bxgy", "tiered", "freebie"],
    }).notNull(),

    valueBps:               integer("value_bps"),
    valuePaise:             integer("value_paise"),
    bxgyBuyQty:             integer("bxgy_buy_qty"),
    bxgyGetQty:             integer("bxgy_get_qty"),
    bxgyGetDiscountBps:     integer("bxgy_get_discount_bps"),
    tiersJson:              text("tiers_json"),
    freebieProductId:       integer("freebie_product_id").references(() => products.id, { onDelete: "set null" }),
    freebieQty:             integer("freebie_qty").notNull().default(1),

    scope:                  text("scope", { enum: ["order", "products", "categories", "customers"] }).notNull().default("order"),
    scopeJson:              text("scope_json"),

    minCartPaise:           integer("min_cart_paise").notNull().default(0),
    usageLimitTotal:        integer("usage_limit_total"),
    usageLimitPerCustomer:  integer("usage_limit_per_customer"),
    startsAt:               integer("starts_at"),
    endsAt:                 integer("ends_at"),
    firstOrderOnly:         integer("first_order_only").notNull().default(0),
    stackable:              integer("stackable").notNull().default(0),

    status:                 text("status", { enum: ["active", "paused", "archived"] }).notNull().default("active"),
    usageCount:             integer("usage_count").notNull().default(0),

    createdAt:              integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt:              integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_discounts_code").on(t.codeNormalized),
    index("idx_discounts_trigger").on(t.trigger),
    index("idx_discounts_status").on(t.status),
    index("idx_discounts_dates").on(t.startsAt, t.endsAt),
  ]
);

export const discountUsages = sqliteTable(
  "discount_usages",
  {
    id:                    integer("id").primaryKey({ autoIncrement: true }),
    discountId:            integer("discount_id").notNull().references(() => discounts.id, { onDelete: "cascade" }),
    orderId:               integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    customerEmail:         text("customer_email"),
    discountAppliedPaise:  integer("discount_applied_paise").notNull(),
    snapshotType:          text("snapshot_type").notNull(),
    snapshotCode:          text("snapshot_code"),
    snapshotName:          text("snapshot_name").notNull(),
    createdAt:             integer("created_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_discount_usages_discount").on(t.discountId),
    index("idx_discount_usages_email").on(t.customerEmail),
    index("idx_discount_usages_order").on(t.orderId),
  ]
);

export const blogPosts = sqliteTable(
  "blog_posts",
  {
    id:              integer("id").primaryKey({ autoIncrement: true }),
    slug:            text("slug").notNull().unique(),
    title:           text("title").notNull(),
    excerpt:         text("excerpt"),
    bodyHtml:        text("body_html").notNull().default(""),
    bodyJson:        text("body_json"),
    coverUrl:        text("cover_url"),
    coverAlt:        text("cover_alt"),
    authorName:      text("author_name"),
    readingMinutes:  integer("reading_minutes"),
    status:          text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
    publishedAt:     integer("published_at"),
    seoTitle:        text("seo_title"),
    seoDesc:         text("seo_desc"),
    createdAt:       integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt:       integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_blog_posts_status").on(t.status),
    index("idx_blog_posts_published").on(t.publishedAt),
  ]
);

export const blogTags = sqliteTable("blog_tags", {
  id:         integer("id").primaryKey({ autoIncrement: true }),
  slug:       text("slug").notNull().unique(),
  name:       text("name").notNull(),
  createdAt:  integer("created_at").notNull().default(sql`(unixepoch())`),
});

export const blogPostTags = sqliteTable(
  "blog_post_tags",
  {
    postId: integer("post_id").notNull().references(() => blogPosts.id, { onDelete: "cascade" }),
    tagId:  integer("tag_id").notNull().references(() => blogTags.id, { onDelete: "cascade" }),
  },
  (t) => [index("idx_blog_post_tags_tag").on(t.tagId)]
);

export const blogPostsRelations = relations(blogPosts, ({ many }) => ({
  tags: many(blogPostTags),
}));

export const blogTagsRelations = relations(blogTags, ({ many }) => ({
  posts: many(blogPostTags),
}));

export const blogPostTagsRelations = relations(blogPostTags, ({ one }) => ({
  post: one(blogPosts, { fields: [blogPostTags.postId], references: [blogPosts.id] }),
  tag:  one(blogTags,  { fields: [blogPostTags.tagId],  references: [blogTags.id] }),
}));

export const checkoutLeads = sqliteTable(
  "checkout_leads",
  {
    id:                integer("id").primaryKey({ autoIncrement: true }),
    email:             text("email").notNull(),
    name:              text("name"),
    phone:             text("phone"),
    cartItems:         text("cart_items"),
    cartSubtotalPaise: integer("cart_subtotal_paise").notNull().default(0),
    convertedOrderId:  integer("converted_order_id").references(() => orders.id, { onDelete: "set null" }),
    createdAt:         integer("created_at").notNull().default(sql`(unixepoch())`),
    lastSeenAt:        integer("last_seen_at").notNull().default(sql`(unixepoch())`),
    recoverySentAt:    integer("recovery_sent_at"),
  },
  (t) => [
    index("idx_leads_email").on(t.email),
    index("idx_leads_created").on(t.createdAt),
  ]
);

export const ordersRelations = relations(orders, ({ many }) => ({
  items:    many(orderItems),
  events:   many(orderEvents),
  invoices: many(invoices),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order:   one(orders,   { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));

export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));

export const adminUsers = sqliteTable("admin_users", {
  id:           integer("id").primaryKey({ autoIncrement: true }),
  firebaseUid:  text("firebase_uid").notNull().unique(),
  email:        text("email").notNull(),
  displayName:  text("display_name"),
  role:         text("role", { enum: ["super-admin", "admin", "editor"] }).notNull().default("editor"),
  disabled:     integer("disabled").notNull().default(0),
  createdAt:    integer("created_at").notNull().default(sql`(unixepoch())`),
  updatedAt:    integer("updated_at").notNull().default(sql`(unixepoch())`),
});

export const storeSettings = sqliteTable("store_settings", {
  key:        text("key").primaryKey(),
  value:      text("value").notNull().default(""),
  updatedAt:  integer("updated_at").notNull().default(sql`(unixepoch())`),
  updatedBy:  text("updated_by"),
});

export const testimonials = sqliteTable(
  "testimonials",
  {
    id:           integer("id").primaryKey({ autoIncrement: true }),
    authorName:   text("author_name").notNull(),
    authorHandle: text("author_handle"),
    authorImage:  text("author_image"),
    body:         text("body").notNull(),
    rating:       integer("rating"),
    productId:    integer("product_id").references(() => products.id, { onDelete: "set null" }),
    status:       text("status", { enum: ["draft", "active", "archived"] }).notNull().default("active"),
    sort:         integer("sort").notNull().default(0),
    createdAt:    integer("created_at").notNull().default(sql`(unixepoch())`),
    updatedAt:    integer("updated_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_testimonials_status").on(t.status, t.sort),
    index("idx_testimonials_product").on(t.productId),
  ]
);

export const adminAuditLog = sqliteTable(
  "admin_audit_log",
  {
    id:            integer("id").primaryKey({ autoIncrement: true }),
    actorEmail:    text("actor_email").notNull(),
    action:        text("action").notNull(),
    resourceKind:  text("resource_kind"),
    resourceId:    text("resource_id"),
    summary:       text("summary").notNull(),
    detailsJson:   text("details_json"),
    createdAt:     integer("created_at").notNull().default(sql`(unixepoch())`),
  },
  (t) => [
    index("idx_audit_log_created").on(t.createdAt),
    index("idx_audit_log_actor").on(t.actorEmail),
    index("idx_audit_log_action").on(t.action),
  ]
);

// Relations — enables drizzle's query builder nested reads (db.query.products.findMany({ with: { media: true } }))
export const productsRelations = relations(products, ({ many }) => ({
  media:    many(productMedia),
  variants: many(productVariants),
}));

export const productMediaRelations = relations(productMedia, ({ one }) => ({
  product: one(products, { fields: [productMedia.productId], references: [products.id] }),
  asset:   one(mediaAssets, { fields: [productMedia.mediaId], references: [mediaAssets.id] }),
}));

// Public types
export type BulkImport     = typeof bulkImports.$inferSelect;
export type Order          = typeof orders.$inferSelect;
export type NewOrder       = typeof orders.$inferInsert;
export type OrderItem      = typeof orderItems.$inferSelect;
export type OrderEvent     = typeof orderEvents.$inferSelect;
export type CheckoutLead   = typeof checkoutLeads.$inferSelect;
export type Invoice        = typeof invoices.$inferSelect;
export type NewInvoice     = typeof invoices.$inferInsert;
export type InvoiceKind    = Invoice["kind"];
export type Discount       = typeof discounts.$inferSelect;
export type NewDiscount    = typeof discounts.$inferInsert;
export type DiscountUsage  = typeof discountUsages.$inferSelect;
export type DiscountType   = Discount["type"];
export type StockEvent     = typeof stockEvents.$inferSelect;
export type StockEventKind = StockEvent["kind"];
export type BlogPost       = typeof blogPosts.$inferSelect;
export type NewBlogPost    = typeof blogPosts.$inferInsert;
export type BlogTag        = typeof blogTags.$inferSelect;
export type BlogStatus     = BlogPost["status"];
export type StoreSetting   = typeof storeSettings.$inferSelect;
export type AdminAuditRow  = typeof adminAuditLog.$inferSelect;
export type AdminUser      = typeof adminUsers.$inferSelect;
export type AdminRole      = AdminUser["role"];
export type OrderStatus    = Order["status"];
export type HomeBlock      = typeof homeBlocks.$inferSelect;
export type NewHomeBlock   = typeof homeBlocks.$inferInsert;
export type Product        = typeof products.$inferSelect;
export type NewProduct     = typeof products.$inferInsert;
export type MediaAsset     = typeof mediaAssets.$inferSelect;
export type ProductMedia   = typeof productMedia.$inferSelect;
export type ProductStatus  = Product["status"];
export type ProductCategory =
  | "bangles" | "cuffs" | "necklaces" | "earrings" | "bags" | "bundles" | "outfits";
export type Category        = typeof categories.$inferSelect;
export type NewCategory     = typeof categories.$inferInsert;
export type CategoryKind    = Category["kind"];
export type ProductVariant  = typeof productVariants.$inferSelect;
export type NewProductVariant = typeof productVariants.$inferInsert;
export type Testimonial     = typeof testimonials.$inferSelect;
export type NewTestimonial  = typeof testimonials.$inferInsert;
export type TestimonialStatus = Testimonial["status"];
