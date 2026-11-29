import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db, isDatabaseConfigured } from './index.ts';
import { plugins, projects, users } from './schema.ts';
import { COMMUNITY_SEED_PLUGINS } from '../engine/systemPlugins.ts';
import type { PluginPropSchema, ProductSku, StoreDocument, StorePlugin } from '../engine/types.ts';

// In-memory fallback store used when PostgreSQL is not provisioned/connected
const memoryUsers = new Map<string, typeof users.$inferSelect>();
const memoryPlugins = new Map<string, typeof plugins.$inferSelect>();
const memoryProjects = new Map<string, typeof projects.$inferSelect>();
let memoryUserSeq = 1;
let memoryPluginsSeeded = false;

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
