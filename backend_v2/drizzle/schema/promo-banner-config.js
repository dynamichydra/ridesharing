import { pgTable, uuid, varchar, integer, boolean, timestamp, index } from 'drizzle-orm/pg-core';

export const promoBannerActions = pgTable(
  'promo_banner_actions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    key: varchar('key', { length: 64 }).notNull().unique(),
    label: varchar('label', { length: 100 }).notNull(),
    description: varchar('description', { length: 240 }).default('').notNull(),
    category: varchar('category', { length: 32 }).default('navigation').notNull(), // coupon | navigation | external | none
    targetMode: varchar('target_mode', { length: 32 }).default('none').notNull(), // ride_coupon | wallet_coupon | navigation | external_url | none
    appRoute: varchar('app_route', { length: 255 }),
    navigationMode: varchar('navigation_mode', { length: 16 }), // push | go | null
    iconKey: varchar('icon_key', { length: 48 }).default('compass').notNull(),
    sortOrder: integer('sort_order').default(1).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ([
    index('promo_banner_actions_sort_idx').on(t.isActive, t.sortOrder),
  ]),
);

