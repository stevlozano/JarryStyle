import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/*
 * Esquema para Postgres (Supabase).
 * Todas las tablas llevan RLS activado y SIN políticas: la API pública de Supabase (anon / authenticated)
 * no puede leer ni escribir nada. La app entra con la conexión directa del servidor (rol postgres),
 * que no pasa por RLS. Así nadie puede saltarse el servidor con la anon key.
 */

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => ts("created_at").notNull().defaultNow();

/* ───────────── Usuarios y seguridad ───────────── */

export const users = pgTable(
  "users",
  {
    id: id(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text("role", { enum: ["admin", "client", "dev"] }).notNull().default("client"),
    totpSecret: text("totp_secret"),
    totpEnabled: boolean("totp_enabled").notNull().default(false),
    passwordChangedAt: ts("password_changed_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), uniqueIndex("users_phone_uq").on(t.phone)],
).enableRLS();

/** Huella / Face ID / llave de acceso (WebAuthn) */
export const passkeys = pgTable(
  "passkeys",
  {
    id: text("id").primaryKey(), // credential id (base64url)
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    publicKey: text("public_key").notNull(), // base64url
    counter: integer("counter").notNull().default(0),
    transports: text("transports"),
    deviceName: text("device_name"),
    createdAt: createdAt(),
  },
  (t) => [index("passkeys_user_idx").on(t.userId)],
).enableRLS();

/** Retos temporales de WebAuthn */
export const authChallenges = pgTable("auth_challenges", {
  id: id(),
  challenge: text("challenge").notNull(),
  userId: text("user_id"),
  expiresAt: ts("expires_at").notNull(),
}).enableRLS();

/** Dispositivos con notificaciones push activadas (Web Push: celular, PC, app instalada) */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    portal: text("portal", { enum: ["client", "admin", "dev"] }).notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("push_endpoint_uq").on(t.endpoint), index("push_user_idx").on(t.userId)],
).enableRLS();

/** Freno a intentos fallidos compartido entre instancias (Vercel no comparte memoria) */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull().default(0),
  until: ts("until").notNull(),
}).enableRLS();

/* ───────────── Catálogo ───────────── */

/** Carpetas anidables: "Cortes", "Spa" > "Promos Spa", etc. */
export const categories = pgTable(
  "categories",
  {
    id: id(),
    name: text("name").notNull(),
    parentId: text("parent_id").references((): AnyPgColumn => categories.id, {
      onDelete: "cascade",
    }),
    icon: text("icon"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("categories_parent_idx").on(t.parentId)],
).enableRLS();

export const services = pgTable(
  "services",
  {
    id: id(),
    categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    description: text("description"),
    durationMin: integer("duration_min").notNull(),
    priceCents: integer("price_cents").notNull(),
    imageUrl: text("image_url"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("services_category_idx").on(t.categoryId)],
).enableRLS();

/** Promociones y descuentos (solo para clientes con cuenta) */
export const promotions = pgTable("promotions", {
  id: id(),
  title: text("title").notNull(),
  description: text("description"),
  categoryId: text("category_id").references(() => categories.id, { onDelete: "set null" }),
  serviceId: text("service_id").references(() => services.id, { onDelete: "set null" }),
  kind: text("kind", { enum: ["percent", "fixed"] }).notNull().default("percent"),
  value: integer("value").notNull(), // % o céntimos
  startsOn: text("starts_on"), // YYYY-MM-DD
  endsOn: text("ends_on"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
}).enableRLS();

/* ───────────── Agenda ───────────── */

/** Condiciones del barbero (fila única id = "main") */
export const settings = pgTable("settings", {
  id: text("id").primaryKey().default("main"),
  shopName: text("shop_name").notNull().default("Jarry Style"),
  openMin: integer("open_min").notNull().default(9 * 60),
  closeMin: integer("close_min").notNull().default(20 * 60),
  workDays: text("work_days").notNull().default("1,2,3,4,5,6"), // 0 = domingo
  slotStepMin: integer("slot_step_min").notNull().default(15),
  bufferMin: integer("buffer_min").notNull().default(5),
  maxDaysAhead: integer("max_days_ahead").notNull().default(45),
  yapeNumber: text("yape_number"),
  address: text("address"),
  whatsapp: text("whatsapp"),
  // Datos legales (páginas de privacidad, términos y libro de reclamaciones)
  legalName: text("legal_name"),
  ruc: text("ruc"),
  contactEmail: text("contact_email"),
  /** Días que se guarda cada análisis facial antes de borrarse solo */
  faceRetentionDays: integer("face_retention_days").notNull().default(90),
}).enableRLS();

/** Libro de Reclamaciones virtual (Código de Protección y Defensa del Consumidor, Ley 29571) */
export const claims = pgTable("claims", {
  id: id(),
  code: text("code").notNull(),
  kind: text("kind", { enum: ["reclamo", "queja"] }).notNull(),
  fullName: text("full_name").notNull(),
  docType: text("doc_type").notNull(),
  docNumber: text("doc_number").notNull(),
  address: text("address").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  isMinor: boolean("is_minor").notNull().default(false),
  guardian: text("guardian"),
  item: text("item").notNull(),
  amountCents: integer("amount_cents"),
  detail: text("detail").notNull(),
  request: text("request").notNull(),
  status: text("status", { enum: ["nuevo", "respondido"] }).notNull().default("nuevo"),
  response: text("response"),
  respondedAt: ts("responded_at"),
  createdAt: createdAt(),
}).enableRLS();

/** Días bloqueados (feriados, vacaciones) */
export const timeOff = pgTable("time_off", {
  id: id(),
  date: text("date").notNull(),
  reason: text("reason"),
}).enableRLS();

export const bookingStatus = ["pending", "confirmed", "completed", "cancelled", "no_show"] as const;
export type BookingStatus = (typeof bookingStatus)[number];

export const bookings = pgTable(
  "bookings",
  {
    id: id(),
    serviceId: text("service_id")
      .notNull()
      .references(() => services.id),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    guestName: text("guest_name"),
    guestPhone: text("guest_phone"),
    date: text("date").notNull(), // YYYY-MM-DD (hora Lima)
    startMin: integer("start_min").notNull(),
    endMin: integer("end_min").notNull(),
    status: text("status", { enum: bookingStatus }).notNull().default("confirmed"),
    priceCents: integer("price_cents").notNull(),
    discountCents: integer("discount_cents").notNull().default(0),
    promotionId: text("promotion_id").references(() => promotions.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("bookings_date_idx").on(t.date, t.startMin),
    index("bookings_user_idx").on(t.userId),
  ],
).enableRLS();

export const payments = pgTable(
  "payments",
  {
    id: id(),
    bookingId: text("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    method: text("method", { enum: ["yape", "cash"] }).notNull(),
    amountCents: integer("amount_cents").notNull(),
    paidOn: text("paid_on").notNull(), // YYYY-MM-DD
    createdAt: createdAt(),
  },
  (t) => [index("payments_paid_on_idx").on(t.paidOn)],
).enableRLS();

/** Recordatorios automáticos generados al reservar */
export const reminders = pgTable(
  "reminders",
  {
    id: id(),
    bookingId: text("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    sendAt: ts("send_at").notNull(),
    message: text("message").notNull(),
    sentAt: ts("sent_at"),
    readAt: ts("read_at"),
  },
  (t) => [index("reminders_user_idx").on(t.userId), index("reminders_send_idx").on(t.sendAt)],
).enableRLS();

/** Actividad de la plataforma para la consola /dev (sin datos personales en `meta`) */
export const events = pgTable(
  "events",
  {
    id: id(),
    type: text("type", { enum: ["pageview", "heartbeat", "login_ok", "login_fail", "video", "action"] }).notNull(),
    path: text("path"),
    portal: text("portal"),
    userId: text("user_id"),
    sessionId: text("session_id"),
    meta: text("meta"),
    createdAt: createdAt(),
  },
  (t) => [index("events_type_time_idx").on(t.type, t.createdAt), index("events_session_idx").on(t.sessionId)],
).enableRLS();


/* ───────────── Planes mensuales de los admins (consola /dev) ───────────── */

/** Catálogo de planes que vende el dev (Básico, Pro…): precio, frecuencia y qué incluye */
export const planCatalog = pgTable("plan_catalog", {
  id: id(),
  /** subscription = se cobra cada N meses · one_time = compra del sistema en un solo pago (sin código fuente) */
  billing: text("billing", { enum: ["subscription", "one_time"] }).notNull().default("subscription"),
  name: text("name").notNull(),
  tagline: text("tagline"), // frase corta: «Para empezar»
  description: text("description"),
  priceCents: integer("price_cents").notNull(),
  cycleMonths: integer("cycle_months").notNull().default(1),
  /** Días de prueba gratis antes del primer cobro */
  trialDays: integer("trial_days").notNull().default(0),
  /** Lista de lo que incluye (JSON string[]) */
  features: text("features").notNull().default("[]"),
  setupCents: integer("setup_cents").notNull().default(0), // pago único de instalación
  highlight: boolean("highlight").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
}).enableRLS();

/** Suscripción mensual de cada barbero administrador: precio, próximo vencimiento y estado */
export const adminPlans = pgTable(
  "admin_plans",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Plan del catálogo del que salió (nombre y precio se copian: cambiar el catálogo no cambia lo ya pactado) */
    catalogId: text("catalog_id").references(() => planCatalog.id, { onDelete: "set null" }),
    billing: text("billing", { enum: ["subscription", "one_time"] }).notNull().default("subscription"),
    plan: text("plan").notNull(),
    /** Lo que incluye, copiado al momento de la venta (JSON string[]): cambiar el catálogo no cambia lo vendido */
    features: text("features").notNull().default("[]"),
    /** Compra única: cuándo quedó pagada por completo (null = falta saldo) */
    paidOffAt: ts("paid_off_at"),
    priceCents: integer("price_cents").notNull(), // monto de cada cobro
    /** Cada cuántos meses se cobra (1 = mensual, 2 = bimestral, 3, 6, 12) */
    cycleMonths: integer("cycle_months").notNull().default(1),
    /** Día del mes en que se cobra (se ajusta en meses cortos: 31 → 28/30) */
    billingDay: integer("billing_day").notNull().default(1),
    startedOn: text("started_on").notNull(), // YYYY-MM-DD
    nextDueOn: text("next_due_on").notNull(), // YYYY-MM-DD: hasta cuándo está pagado
    status: text("status", { enum: ["active", "suspended"] }).notNull().default("active"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("admin_plans_user_uq").on(t.userId), index("admin_plans_due_idx").on(t.nextDueOn)],
).enableRLS();

/** Pagos de los planes (historial de cobros del dev) */
export const planPayments = pgTable(
  "plan_payments",
  {
    id: id(),
    planId: text("plan_id")
      .notNull()
      .references(() => adminPlans.id, { onDelete: "cascade" }),
    amountCents: integer("amount_cents").notNull(),
    method: text("method", { enum: ["yape", "cash", "transfer"] }).notNull(),
    months: integer("months").notNull().default(1),
    paidOn: text("paid_on").notNull(),
    coversTo: text("covers_to").notNull(), // nuevo vencimiento tras este pago
    createdAt: createdAt(),
  },
  (t) => [index("plan_payments_plan_idx").on(t.planId)],
).enableRLS();

/** Avisos de cobro: uno por plan + tipo + vencimiento (no se repiten). Se ven en /dev y en el panel del admin. */
export const planNotices = pgTable(
  "plan_notices",
  {
    id: id(),
    planId: text("plan_id")
      .notNull()
      .references(() => adminPlans.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["due_soon", "due_today", "overdue", "paid", "manual"] }).notNull(),
    dueOn: text("due_on").notNull(),
    message: text("message").notNull(),
    /** planId:tipo:vencimiento para los avisos automáticos (evita duplicados); null en manuales */
    key: text("key"),
    whatsapp: text("whatsapp", { enum: ["sent", "failed", "off"] }).notNull().default("off"),
    error: text("error"),
    createdAt: createdAt(),
  },
  (t) => [index("plan_notices_time_idx").on(t.createdAt), uniqueIndex("plan_notices_key_uq").on(t.key)],
).enableRLS();

/* ───────────── Analizador facial ───────────── */

/**
 * Análisis de forma del rostro: medidas (proporciones) y la forma. La foto va a R2 privado
 * solo si el cliente lo acepta aparte (photo_key).
 * Cada fila vence en `expires_at` y el cron diario la borra.
 */
export const faceAnalyses = pgTable(
  "face_analyses",
  {
    id: id(),
    clientId: text("client_id").references(() => users.id, { onDelete: "set null" }),
    clientName: text("client_name").notNull(),
    barberId: text("barber_id").references(() => users.id, { onDelete: "set null" }),
    /** Forma que calculó el sistema */
    shape: text("shape").notNull(),
    /** Forma que confirmó el barbero (dato para entrenar el modelo propio) */
    confirmedShape: text("confirmed_shape").notNull(),
    confidence: integer("confidence").notNull(),
    scores: jsonb("scores").$type<Record<string, number>>().notNull(),
    measures: jsonb("measures").$type<Record<string, number>>().notNull(),
    traits: jsonb("traits").$type<Record<string, string | boolean>>().notNull(),
    serviceId: text("service_id").references(() => services.id, { onDelete: "set null" }),
    /** Corte que el barbero eligió entre los recomendados para la forma del rostro */
    chosenCut: text("chosen_cut"),
    notes: text("notes"),
    /** Clave de la foto en R2 privado; solo si el cliente aceptó guardarla */
    photoKey: text("photo_key"),
    consentName: text("consent_name").notNull(),
    consentAt: ts("consent_at").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("face_analyses_time_idx").on(t.createdAt), index("face_analyses_expires_idx").on(t.expiresAt)],
).enableRLS();

export type User = typeof users.$inferSelect;
export type AdminPlan = typeof adminPlans.$inferSelect;
export type CatalogPlan = typeof planCatalog.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Service = typeof services.$inferSelect;
export type Promotion = typeof promotions.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type FaceAnalysis = typeof faceAnalyses.$inferSelect;
