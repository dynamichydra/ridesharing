import { pgTable, uuid, varchar, text, integer, boolean, timestamp, index } from 'drizzle-orm/pg-core';
import { countries } from './countries.js';
import { promoBannerActions } from './promo-banner-config.js';

export const promoBanners = pgTable(
  'promo_banners',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    countryId: uuid('country_id')
      .references(() => countries.id, { onDelete: 'cascade' })
      .notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    description: varchar('description', { length: 200 }).notNull(),
    imageKey: text('image_key'),
    imageUrl: text('image_url').notNull(),
    actionType: varchar('action_type', { length: 64 })
      .references(() => promoBannerActions.key, { onUpdate: 'cascade', onDelete: 'restrict' })
      .notNull()
      .default('none'),
    promoCode: varchar('promo_code', { length: 50 }),
    externalUrl: text('external_url'),
    isEnabled: boolean('is_enabled').default(true).notNull(),
    position: integer('position').default(1).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ([
    index('promo_banners_country_position_idx').on(t.countryId, t.position),
    index('promo_banners_country_enabled_position_idx').on(t.countryId, t.isEnabled, t.position),
  ]),
);

