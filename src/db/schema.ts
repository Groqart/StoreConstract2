import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const plugins = pgTable('plugins', {
  id: text('id').primaryKey(),
  authorUid: text('author_uid').notNull(),
  authorName: text('author_name').notNull(),
  name: text('name').notNull(),
  description: text('description').default('').notNull(),
  category: text('category').default('Custom').notNull(),
  version: text('version').default('1.0.0').notNull(),
  sourceCode: text('source_code').notNull(),
  propsSchema: jsonb('props_schema').notNull(),
  defaultStyles: jsonb('default_styles').default({}).notNull(),
  basePluginId: text('base_plugin_id'),
  downloadsCount: integer('downloads_count').default(0).notNull(),
  isPublic: boolean('is_public').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: text('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  doc: jsonb('doc').notNull(),
  catalog: jsonb('catalog').notNull(),
  installedPluginIds: jsonb('installed_plugin_ids').default([]).notNull(),
  publishedBundleJs: text('published_bundle_js'),
  publishedHtml: text('published_html'),
  publishedAt: timestamp('published_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  plugins: many(plugins),
  projects: many(projects),
}));

export const pluginsRelations = relations(plugins, ({ one }) => ({
  author: one(users, {
    fields: [plugins.authorUid],
    references: [users.uid],
  }),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
  owner: one(users, {
    fields: [projects.ownerUid],
    references: [users.uid],
  }),
}));
