import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db, isDatabaseConfigured } from './index.ts';
import { orders, plugins, projects, projectTransfers, users } from './schema.ts';
import { COMMUNITY_SEED_PLUGINS } from '../engine/systemPlugins.ts';
import type {
  OrderItemSnapshot,
  OrderStatus,
  PluginPropSchema,
  ProductSku,
  StoreDocument,
  StoreOrder,
  StorePlugin,
} from '../engine/types.ts';

// In-memory fallback store used when PostgreSQL is not provisioned/connected
const memoryUsers = new Map<string, typeof users.$inferSelect>();
const memoryPlugins = new Map<string, typeof plugins.$inferSelect>();
const memoryProjects = new Map<string, typeof projects.$inferSelect>();
const memoryOrders = new Map<string, StoreOrder>();
const memoryTransfers = new Map<
  string,
  {
    token: string;
    projectId: string;
    fromUid: string;
    toEmail: string;
    targetEmail: string;
    expiresAt: string;
    status: string;
    createdAt: string;
    snapshot?: {
      doc?: unknown;
      catalog?: unknown[];
      userPlugins?: unknown[];
      storeName?: string;
    };
  }
>();
let memoryUserSeq = 1;
let memoryPluginsSeeded = false;
let memoryOrdersSeeded = false;

function ensureMemoryOrdersSeeded() {
  if (memoryOrdersSeeded) return;
  memoryOrdersSeeded = true;
  const seedOrders: StoreOrder[] = [
    {
      id: 'ORD-1042',
      projectSlug: 'kinetic-studio',
      customerName: 'Alexey Morozov',
      phone: '+7 (999) 241-88-10',
      email: 'alexey@studio.example',
      address: 'CDEK PVZ · Moscow, Tverskaya 14',
      itemsJson: [
        {
          skuId: 'sku-01',
          sku: 'SNK-AR90-GRY',
          title: 'Aero Runner 90',
          size: '42',
          quantity: 1,
          unitPrice: 128,
        },
      ],
      totalAmount: 128,
      promoCode: null,
      status: 'paid',
      paymentGateway: 'yookassa',
      deliveryMethod: 'cdek',
      pickupPoint: 'CDEK PVZ · Moscow, Tverskaya 14',
      sourceType: 'order',
      createdAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
    },
    {
      id: 'ORD-1041',
      projectSlug: 'kinetic-studio',
      customerName: 'Maria Sokolova',
      phone: '+7 (916) 510-33-45',
      email: 'maria@design.example',
      address: 'Saint Petersburg, Nevsky 48',
      itemsJson: [
        {
          skuId: 'sku-02',
          sku: 'HDY-SAG-420',
          title: 'Heavyweight Fleece Hoodie',
          size: 'M',
          quantity: 2,
          unitPrice: 84,
        },
      ],
      totalAmount: 142.8,
      promoCode: 'KINETIC15',
      status: 'new',
      paymentGateway: 'tinkoff',
      deliveryMethod: 'free-threshold',
      sourceType: 'order',
      createdAt: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
    },
  ];
  for (const ord of seedOrders) {
    memoryOrders.set(ord.id, ord);
  }
}

function ensureMemoryPluginsSeeded() {
  if (memoryPluginsSeeded) return;
  memoryPluginsSeeded = true;
  const now = new Date();
  for (const seed of COMMUNITY_SEED_PLUGINS) {
    if (!memoryPlugins.has(seed.id)) {
      memoryPlugins.set(seed.id, {
        id: seed.id,
        authorUid: seed.authorUid || 'seed-community',
        authorName: seed.author,
        name: seed.name,
        description: seed.description || '',
        category: seed.category || 'Custom',
        version: seed.version,
        sourceCode: seed.sourceCode,
        propsSchema: seed.propsSchema,
        defaultStyles: {
          ...(seed.defaultStyles ?? {}),
          targetKind: seed.targetKind || 'section',
        },
        basePluginId: seed.basePluginId ?? null,
        downloadsCount: seed.downloadsCount ?? 100,
        isPublic: true,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
}

function rowToStorePlugin(row: typeof plugins.$inferSelect): StorePlugin {
  return {
    id: row.id,
    name: row.name,
    version: row.version,
    latestVersion: row.version,
    author: row.authorName,
    authorUid: row.authorUid,
    description: row.description,
    category: (row.category as StorePlugin['category']) || 'Custom',
    targetKind:
      (row.defaultStyles as Record<string, any> | null)?.targetKind || 'section',
    basePluginId: row.basePluginId,
    propsSchema: (Array.isArray(row.propsSchema) ? row.propsSchema : []) as PluginPropSchema[],
    sourceCode: row.sourceCode,
    defaultStyles: (row.defaultStyles as Record<string, string | number>) || {},
    isSystem: false,
    isPublic: row.isPublic,
    downloadsCount: row.downloadsCount,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString().slice(0, 10) : undefined,
  };
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  const memFallback = () => {
    const existing = memoryUsers.get(uid);
    if (existing) {
      const updated = {
        ...existing,
        email,
        displayName: displayName || existing.displayName,
      };
      memoryUsers.set(uid, updated);
      return updated;
    }
    const created: typeof users.$inferSelect = {
      id: memoryUserSeq++,
      uid,
      email,
      displayName: displayName || email.split('@')[0] || 'Creator',
      createdAt: new Date(),
    };
    memoryUsers.set(uid, created);
    return created;
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0] || 'Creator',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.warn('Database offline in getOrCreateUser, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function seedMarketplacePluginsIfEmpty() {
  if (!isDatabaseConfigured) {
    ensureMemoryPluginsSeeded();
    return;
  }

  try {
    const existing = await db.select({ id: plugins.id }).from(plugins).limit(1);
    if (existing.length > 0) return;

    for (const seed of COMMUNITY_SEED_PLUGINS) {
      await db
        .insert(plugins)
        .values({
          id: seed.id,
          authorUid: seed.authorUid || 'seed-community',
          authorName: seed.author,
          name: seed.name,
          description: seed.description || '',
          category: seed.category || 'Custom',
          version: seed.version,
          sourceCode: seed.sourceCode,
          propsSchema: seed.propsSchema,
          defaultStyles: {
            ...(seed.defaultStyles ?? {}),
            targetKind: seed.targetKind || 'section',
          },
          basePluginId: seed.basePluginId ?? null,
          downloadsCount: seed.downloadsCount ?? 100,
          isPublic: true,
        })
        .onConflictDoNothing();
    }
  } catch (error) {
    console.warn('Database offline in seedMarketplacePluginsIfEmpty, using in-memory fallback:', error);
    ensureMemoryPluginsSeeded();
  }
}

export async function listPublicPlugins(params?: {
  q?: string;
  category?: string;
  sort?: 'popular' | 'recent';
}): Promise<StorePlugin[]> {
  const memFallback = () => {
    ensureMemoryPluginsSeeded();
    const q = params?.q?.trim().toLowerCase();
    return Array.from(memoryPlugins.values())
      .filter((r) => r.isPublic)
      .filter((r) => !params?.category || params.category === 'all' || r.category === params.category)
      .filter((r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.authorName.toLowerCase().includes(q),
      )
      .sort((a, b) =>
        params?.sort === 'recent'
          ? b.updatedAt.getTime() - a.updatedAt.getTime()
          : b.downloadsCount - a.downloadsCount,
      )
      .map(rowToStorePlugin);
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    await seedMarketplacePluginsIfEmpty();

    const rows = await db
      .select()
      .from(plugins)
      .where(
        params?.q?.trim()
          ? or(
              ilike(plugins.name, `%${params.q.trim()}%`),
              ilike(plugins.description, `%${params.q.trim()}%`),
              ilike(plugins.authorName, `%${params.q.trim()}%`),
            )
          : eq(plugins.isPublic, true),
      )
      .orderBy(
        params?.sort === 'recent'
          ? desc(plugins.updatedAt)
          : desc(plugins.downloadsCount),
      );

    return rows
      .filter((r) => r.isPublic)
      .filter((r) => !params?.category || params.category === 'all' || r.category === params.category)
      .map(rowToStorePlugin);
  } catch (error) {
    console.warn('Database offline in listPublicPlugins, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function getPluginById(id: string): Promise<StorePlugin | null> {
  const memFallback = () => {
    ensureMemoryPluginsSeeded();
    const row = memoryPlugins.get(id);
    return row ? rowToStorePlugin(row) : null;
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const rows = await db.select().from(plugins).where(eq(plugins.id, id)).limit(1);
    return rows[0] ? rowToStorePlugin(rows[0]) : null;
  } catch (error) {
    console.warn('Database offline in getPluginById, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function upsertPlugin(
  plugin: StorePlugin,
  authorUid: string,
  authorName: string,
): Promise<StorePlugin> {
  const memFallback = () => {
    ensureMemoryPluginsSeeded();
    const existing = memoryPlugins.get(plugin.id);
    if (existing && existing.authorUid !== authorUid) {
      throw new Error('FORBIDDEN_PLUGIN_OWNER');
    }
    const now = new Date();
    const saved: typeof plugins.$inferSelect = {
      id: plugin.id,
      authorUid,
      authorName: authorName || plugin.author || 'Creator',
      name: plugin.name,
      description: plugin.description || '',
      category: plugin.category || 'Custom',
      version: plugin.version || '1.0.0',
      sourceCode: plugin.sourceCode,
      propsSchema: plugin.propsSchema,
      defaultStyles: {
        ...(plugin.defaultStyles ?? {}),
        targetKind: plugin.targetKind || 'section',
      },
      basePluginId: plugin.basePluginId ?? null,
      downloadsCount: existing?.downloadsCount ?? plugin.downloadsCount ?? 0,
      isPublic: true,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    memoryPlugins.set(plugin.id, saved);
    return rowToStorePlugin(saved);
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const existing = await db.select().from(plugins).where(eq(plugins.id, plugin.id)).limit(1);
    if (existing[0] && existing[0].authorUid !== authorUid) {
      throw new Error('FORBIDDEN_PLUGIN_OWNER');
    }

    const now = new Date();
    const result = await db
      .insert(plugins)
      .values({
        id: plugin.id,
        authorUid,
        authorName: authorName || plugin.author || 'Creator',
        name: plugin.name,
        description: plugin.description || '',
        category: plugin.category || 'Custom',
        version: plugin.version || '1.0.0',
        sourceCode: plugin.sourceCode,
        propsSchema: plugin.propsSchema,
        defaultStyles: {
          ...(plugin.defaultStyles ?? {}),
          targetKind: plugin.targetKind || 'section',
        },
        basePluginId: plugin.basePluginId ?? null,
        downloadsCount: existing[0]?.downloadsCount ?? plugin.downloadsCount ?? 0,
        isPublic: true,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: plugins.id,
        set: {
          name: plugin.name,
          description: plugin.description || '',
          category: plugin.category || 'Custom',
          version: plugin.version || '1.0.0',
          sourceCode: plugin.sourceCode,
          propsSchema: plugin.propsSchema,
          defaultStyles: {
            ...(plugin.defaultStyles ?? {}),
            targetKind: plugin.targetKind || 'section',
          },
          basePluginId: plugin.basePluginId ?? null,
          isPublic: true,
          updatedAt: now,
        },
      })
      .returning();

    return rowToStorePlugin(result[0]);
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN_PLUGIN_OWNER') {
      throw error;
    }
    console.warn('Database offline in upsertPlugin, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function incrementPluginDownloads(id: string): Promise<StorePlugin | null> {
  const memFallback = () => {
    ensureMemoryPluginsSeeded();
    const existing = memoryPlugins.get(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      downloadsCount: existing.downloadsCount + 1,
    };
    memoryPlugins.set(id, updated);
    return rowToStorePlugin(updated);
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    await seedMarketplacePluginsIfEmpty();
    const updated = await db
      .update(plugins)
      .set({
        downloadsCount: sql`${plugins.downloadsCount} + 1`,
      })
      .where(eq(plugins.id, id))
      .returning();
    return updated[0] ? rowToStorePlugin(updated[0]) : null;
  } catch (error) {
    console.warn('Database offline in incrementPluginDownloads, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function saveProjectRecord(params: {
  id: string;
  ownerUid: string;
  name: string;
  slug: string;
  doc: StoreDocument;
  catalog: ProductSku[];
  installedPluginIds: string[];
  publishedBundleJs?: string;
  publishedHtml?: string;
}) {
  const memFallback = () => {
    const now = new Date();
    const existingBySlug = Array.from(memoryProjects.values()).find(
      (p) => p.slug === params.slug,
    );
    let slug = params.slug;
    if (
      existingBySlug &&
      existingBySlug.ownerUid !== params.ownerUid &&
      params.ownerUid !== 'anonymous-preview'
    ) {
      slug = `${slug}-${params.ownerUid.slice(0, 5).toLowerCase()}`;
    }
    const existing = memoryProjects.get(params.id);
    const saved: typeof projects.$inferSelect = {
      id: params.id,
      ownerUid: params.ownerUid,
      name: params.name,
      slug,
      doc: params.doc,
      catalog: params.catalog,
      installedPluginIds: params.installedPluginIds,
      publishedBundleJs:
        params.publishedBundleJs !== undefined
          ? params.publishedBundleJs
          : existing?.publishedBundleJs ?? null,
      publishedHtml:
        params.publishedHtml !== undefined
          ? params.publishedHtml
          : existing?.publishedHtml ?? null,
      publishedAt:
        params.publishedHtml !== undefined ? now : existing?.publishedAt ?? null,
      updatedAt: now,
    };
    memoryProjects.set(params.id, saved);
    return saved;
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const now = new Date();
    const existingBySlug = await db
      .select()
      .from(projects)
      .where(eq(projects.slug, params.slug))
      .limit(1);

    if (
      existingBySlug[0] &&
      existingBySlug[0].ownerUid !== params.ownerUid &&
      params.ownerUid !== 'anonymous-preview'
    ) {
      // Append short suffix to avoid hijacking another user's slug
      params.slug = `${params.slug}-${params.ownerUid.slice(0, 5).toLowerCase()}`;
    }

    const result = await db
      .insert(projects)
      .values({
        id: params.id,
        ownerUid: params.ownerUid,
        name: params.name,
        slug: params.slug,
        doc: params.doc,
        catalog: params.catalog,
        installedPluginIds: params.installedPluginIds,
        publishedBundleJs: params.publishedBundleJs ?? null,
        publishedHtml: params.publishedHtml ?? null,
        publishedAt: params.publishedHtml ? now : null,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: projects.id,
        set: {
          name: params.name,
          slug: params.slug,
          doc: params.doc,
          catalog: params.catalog,
          installedPluginIds: params.installedPluginIds,
          ...(params.publishedBundleJs !== undefined
            ? { publishedBundleJs: params.publishedBundleJs }
            : {}),
          ...(params.publishedHtml !== undefined
            ? { publishedHtml: params.publishedHtml, publishedAt: now }
            : {}),
          updatedAt: now,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.warn('Database offline in saveProjectRecord, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function listUserProjects(ownerUid: string) {
  const memFallback = () =>
    Array.from(memoryProjects.values())
      .filter((p) => p.ownerUid === ownerUid)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    return await db
      .select()
      .from(projects)
      .where(eq(projects.ownerUid, ownerUid))
      .orderBy(desc(projects.updatedAt));
  } catch (error) {
    console.warn('Database offline in listUserProjects, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function getPublishedProjectBySlug(slug: string) {
  const memFallback = () =>
    Array.from(memoryProjects.values()).find((p) => p.slug === slug) ?? null;

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const rows = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.warn('Database offline in getPublishedProjectBySlug, using in-memory fallback:', error);
    return memFallback();
  }
}

function dbOrderToStoreOrder(row: typeof orders.$inferSelect): StoreOrder {
  return {
    id: row.id,
    projectSlug: row.projectSlug,
    customerName: row.customerName,
    phone: row.phone,
    email: row.email,
    address: row.address,
    itemsJson: (Array.isArray(row.itemsJson) ? row.itemsJson : []) as OrderItemSnapshot[],
    totalAmount: Number((row.totalAmount / 100).toFixed(2)),
    promoCode: row.promoCode,
    status: (row.status as OrderStatus) || 'new',
    paymentGateway: row.paymentGateway ?? undefined,
    deliveryMethod: row.deliveryMethod ?? undefined,
    pickupPoint: row.pickupPoint ?? undefined,
    sourceType: row.sourceType === 'lead' ? 'lead' : 'order',
    createdAt: row.createdAt ? row.createdAt.toISOString() : new Date().toISOString(),
  };
}

export async function listOrders(projectSlug?: string): Promise<StoreOrder[]> {
  const memFallback = () => {
    ensureMemoryOrdersSeeded();
    return Array.from(memoryOrders.values())
      .filter((o) => !projectSlug || o.projectSlug === projectSlug || projectSlug === 'all')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const rows =
      projectSlug && projectSlug !== 'all'
        ? await db
            .select()
            .from(orders)
            .where(eq(orders.projectSlug, projectSlug))
            .orderBy(desc(orders.createdAt))
        : await db.select().from(orders).orderBy(desc(orders.createdAt));

    if (rows.length === 0) {
      return memFallback();
    }
    return rows.map(dbOrderToStoreOrder);
  } catch (error) {
    console.warn('Database offline in listOrders, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function createOrderRecord(params: {
  projectSlug: string;
  customerName: string;
  phone?: string;
  email?: string;
  address?: string;
  itemsJson?: OrderItemSnapshot[];
  totalAmount?: number;
  promoCode?: string | null;
  status?: OrderStatus;
  paymentGateway?: string;
  deliveryMethod?: string;
  pickupPoint?: string;
  sourceType?: 'order' | 'lead';
}): Promise<StoreOrder> {
  const id = `ORD-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
  const createdAt = new Date();
  const order: StoreOrder = {
    id,
    projectSlug: params.projectSlug || 'kinetic-studio',
    customerName: params.customerName.trim(),
    phone: (params.phone || '').trim(),
    email: (params.email || '').trim(),
    address: (params.address || '').trim(),
    itemsJson: Array.isArray(params.itemsJson) ? params.itemsJson : [],
    totalAmount: Number(Number(params.totalAmount || 0).toFixed(2)),
    promoCode: params.promoCode ?? null,
    status: params.status || 'new',
    paymentGateway: params.paymentGateway,
    deliveryMethod: params.deliveryMethod,
    pickupPoint: params.pickupPoint,
    sourceType: params.sourceType === 'lead' ? 'lead' : 'order',
    createdAt: createdAt.toISOString(),
  };

  const memFallback = () => {
    ensureMemoryOrdersSeeded();
    memoryOrders.set(order.id, order);
    return order;
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const result = await db
      .insert(orders)
      .values({
        id: order.id,
        projectSlug: order.projectSlug,
        customerName: order.customerName,
        phone: order.phone,
        email: order.email,
        address: order.address,
        itemsJson: order.itemsJson,
        totalAmount: Math.round(order.totalAmount * 100),
        promoCode: order.promoCode ?? null,
        status: order.status,
        paymentGateway: order.paymentGateway ?? null,
        deliveryMethod: order.deliveryMethod ?? null,
        pickupPoint: order.pickupPoint ?? null,
        sourceType: order.sourceType ?? 'order',
        createdAt,
      })
      .returning();
    memoryOrders.set(order.id, order);
    return result[0] ? dbOrderToStoreOrder(result[0]) : order;
  } catch (error) {
    console.warn('Database offline in createOrderRecord, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function updateOrderStatus(id: string, status: OrderStatus): Promise<StoreOrder | null> {
  const memFallback = () => {
    ensureMemoryOrdersSeeded();
    const existing = memoryOrders.get(id);
    if (!existing) return null;
    const updated: StoreOrder = { ...existing, status };
    memoryOrders.set(id, updated);
    return updated;
  };

  if (!isDatabaseConfigured) {
    return memFallback();
  }

  try {
    const updated = await db
      .update(orders)
      .set({ status })
      .where(eq(orders.id, id))
      .returning();
    if (updated[0]) {
      const converted = dbOrderToStoreOrder(updated[0]);
      memoryOrders.set(id, converted);
      return converted;
    }
    return memFallback();
  } catch (error) {
    console.warn('Database offline in updateOrderStatus, using in-memory fallback:', error);
    return memFallback();
  }
}

export async function createProjectTransfer(params: {
  projectId: string;
  fromUid: string;
  toEmail: string;
  snapshot?: {
    doc?: unknown;
    catalog?: unknown[];
    userPlugins?: unknown[];
    storeName?: string;
  };
}) {
  const token = `tr-${randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const normalizedEmail = params.toEmail.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const record = {
    token,
    projectId: params.projectId,
    fromUid: params.fromUid,
    toEmail: normalizedEmail,
    targetEmail: normalizedEmail,
    expiresAt,
    status: 'pending',
    createdAt: new Date().toISOString(),
    snapshot: params.snapshot,
  };

  memoryTransfers.set(token, record);

  if (isDatabaseConfigured) {
    try {
      await db.insert(projectTransfers).values({
        token: record.token,
        projectId: record.projectId,
        fromUid: record.fromUid,
        toEmail: record.toEmail,
        status: 'pending',
      });
    } catch (error) {
      console.warn('Database offline in createProjectTransfer, keeping in-memory token:', error);
    }
  }

  return {
    token: record.token,
    projectId: record.projectId,
    fromUid: record.fromUid,
    toEmail: record.toEmail,
    targetEmail: record.targetEmail,
    expiresAt: record.expiresAt,
    status: record.status,
    createdAt: record.createdAt,
  };
}

export async function acceptProjectTransfer(params: {
  token: string;
  newOwnerUid: string;
  newOwnerEmail: string;
}): Promise<{
  ok: boolean;
  projectId?: string;
  toEmail?: string;
  doc?: unknown;
  catalog?: unknown[];
  userPlugins?: unknown[];
  storeName?: string;
  error?: string;
}> {
  const token = params.token.trim();
  const mem = memoryTransfers.get(token);

  let targetProjectId = mem?.projectId;
  let targetEmail = mem?.toEmail;
  let status = mem?.status;

  if (isDatabaseConfigured && !targetProjectId) {
    try {
      const rows = await db
        .select()
        .from(projectTransfers)
        .where(eq(projectTransfers.token, token))
        .limit(1);
      if (rows[0]) {
        targetProjectId = rows[0].projectId;
        targetEmail = rows[0].toEmail;
        status = rows[0].status;
      }
    } catch {
      // fall back to memory
    }
  }

  if (!targetProjectId) {
    return { ok: false, error: 'Transfer token not found or expired.' };
  }
  if (status === 'accepted') {
    return { ok: false, error: 'Transfer token was already accepted.' };
  }

  // Update project owner in memory & DB while preserving plugins & media
  const memProj = memoryProjects.get(targetProjectId);
  if (memProj) {
    memoryProjects.set(targetProjectId, {
      ...memProj,
      ownerUid: params.newOwnerUid,
      updatedAt: new Date(),
    });
  }
  if (mem) {
    memoryTransfers.set(token, { ...mem, status: 'accepted' });
  }

  let snapshotDoc: unknown = mem?.snapshot?.doc ?? memProj?.doc;
  let snapshotCatalog: unknown[] | undefined = mem?.snapshot?.catalog ?? (memProj?.catalog as unknown[] | undefined);
  let snapshotPlugins: unknown[] | undefined = mem?.snapshot?.userPlugins;
  let snapshotStoreName: string | undefined = mem?.snapshot?.storeName ?? memProj?.name;

  if (isDatabaseConfigured) {
    try {
      await db
        .update(projects)
        .set({ ownerUid: params.newOwnerUid, updatedAt: new Date() })
        .where(eq(projects.id, targetProjectId));
      await db
        .update(projectTransfers)
        .set({ status: 'accepted' })
        .where(eq(projectTransfers.token, token));
      if (!snapshotDoc) {
        const projRows = await db
          .select()
          .from(projects)
          .where(eq(projects.id, targetProjectId))
          .limit(1);
        if (projRows[0]) {
          snapshotDoc = projRows[0].doc;
          snapshotCatalog = projRows[0].catalog as unknown[];
          snapshotStoreName = projRows[0].name;
        }
      }
    } catch (error) {
      console.warn('Database offline in acceptProjectTransfer:', error);
    }
  }

  return {
    ok: true,
    projectId: targetProjectId,
    toEmail: targetEmail,
    doc: snapshotDoc,
    catalog: snapshotCatalog,
    userPlugins: snapshotPlugins ?? [],
    storeName: snapshotStoreName,
  };
}
