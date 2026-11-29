import { desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { plugins, projects, users } from './schema.ts';
import { COMMUNITY_SEED_PLUGINS } from '../engine/systemPlugins.ts';
import type { PluginPropSchema, ProductSku, StoreDocument, StorePlugin } from '../engine/types.ts';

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
    console.error('Database query failed in getOrCreateUser:', error);
    throw new Error('Failed to sync user account.', { cause: error });
  }
}

export async function seedMarketplacePluginsIfEmpty() {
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
    console.error('Database seed failed in seedMarketplacePluginsIfEmpty:', error);
    throw new Error('Failed to initialize plugin marketplace.', { cause: error });
  }
}

export async function listPublicPlugins(params?: {
  q?: string;
  category?: string;
  sort?: 'popular' | 'recent';
}): Promise<StorePlugin[]> {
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
    console.error('Database query failed in listPublicPlugins:', error);
    throw new Error('Unable to load marketplace plugins.', { cause: error });
  }
}

export async function getPluginById(id: string): Promise<StorePlugin | null> {
  try {
    const rows = await db.select().from(plugins).where(eq(plugins.id, id)).limit(1);
    return rows[0] ? rowToStorePlugin(rows[0]) : null;
  } catch (error) {
    console.error('Database query failed in getPluginById:', error);
    throw new Error('Unable to fetch plugin details.', { cause: error });
  }
}

export async function upsertPlugin(
  plugin: StorePlugin,
  authorUid: string,
  authorName: string,
): Promise<StorePlugin> {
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
    console.error('Database query failed in upsertPlugin:', error);
    throw new Error('Failed to publish plugin to marketplace.', { cause: error });
  }
}

export async function incrementPluginDownloads(id: string): Promise<StorePlugin | null> {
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
    console.error('Database query failed in incrementPluginDownloads:', error);
    throw new Error('Failed to install plugin.', { cause: error });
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
    console.error('Database query failed in saveProjectRecord:', error);
    throw new Error('Failed to save storefront project.', { cause: error });
  }
}

export async function listUserProjects(ownerUid: string) {
  try {
    return await db
      .select()
      .from(projects)
      .where(eq(projects.ownerUid, ownerUid))
      .orderBy(desc(projects.updatedAt));
  } catch (error) {
    console.error('Database query failed in listUserProjects:', error);
    throw new Error('Failed to load user projects.', { cause: error });
  }
}

export async function getPublishedProjectBySlug(slug: string) {
  try {
    const rows = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getPublishedProjectBySlug:', error);
    throw new Error('Failed to load published storefront.', { cause: error });
  }
}
