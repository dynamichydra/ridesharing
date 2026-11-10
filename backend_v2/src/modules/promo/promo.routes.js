import { sendSuccess, sendList, sendError, parsePagination } from '../../utils/response.js';
import { authenticateRider, authenticateAdmin, authenticateSuperAdmin } from '../../middleware/authenticate.js';
import * as promoService from './promo.service.js';
import * as promoBannerService from './promo-banner.service.js';

export async function promoRoutes(app) {

  // ── Rider — Home Promotional Carousel Banners ──────────────────────────────
  // GET /api/v1/promos/banners/active?countryCode=IN|CA&countryId=<uuid>
  app.get('/banners/active', { preHandler: [authenticateRider] }, async (request, reply) => {
    const data = await promoBannerService.listActiveBannersForRider(request.user?.id, request.query || {});
    return sendSuccess(reply, data);
  });

  // ── Rider — Available Promo Codes ──────────────────────────────────────────
  // GET /api/v1/promos/available?appliesTo=ride|wallet_topup (default ride)
  app.get('/available', { preHandler: [authenticateRider] }, async (request, reply) => {
    const data = await promoService.listAvailablePromosForUser(request.user?.id, request.query || {});
    return sendSuccess(reply, data);
  });

  // ── Rider — Validate Promo Code ─────────────────────────────────────────────
  // POST /api/v1/promos/validate
  app.post('/validate', { preHandler: [authenticateRider] }, async (request, reply) => {
    const { code, fareMinor, countryId } = request.body || {};
    if (!code) return sendError(reply, 'code is required', 400);
    if (fareMinor == null) return sendError(reply, 'fareMinor is required', 400);

    const data = await promoService.validatePromoCode(code, fareMinor, request.user.id, countryId);
    return sendSuccess(reply, data);
  });

  // ── Rider — Referrals ────────────────────────────────────────────────────────
  // GET /api/v1/referrals/my-code
  app.get('/referrals/my-code', { preHandler: [authenticateRider] }, async (request, reply) => {
    const data = await promoService.getMyReferralInfo(request.user.id);
    return sendSuccess(reply, data);
  });

  // POST /api/v1/referrals/apply
  app.post('/referrals/apply', { preHandler: [authenticateRider] }, async (request, reply) => {
    const { referralCode } = request.body || {};
    if (!referralCode) return sendError(reply, 'referralCode is required', 400);

    const data = await promoService.applyReferralCode(request.user.id, referralCode);
    return sendSuccess(reply, data, 201);
  });

  // ── Admin — Promotional Carousel Banners ────────────────────────────────────
  // Registered before `/:id` and parameterized `/banners/:bannerId` routes.
  // GET /api/v1/promos/banners
  app.get('/banners', { preHandler: [authenticateAdmin] }, async (_request, reply) => {
    const data = await promoBannerService.listCountryPromotions();
    return sendSuccess(reply, data);
  });

  // GET /api/v1/promos/banners/config (Read-only catalog synced from customer app)
  app.get('/banners/config', { preHandler: [authenticateAdmin] }, async (_request, reply) => {
    const data = await promoBannerService.getBannerConfig();
    return sendSuccess(reply, data);
  });

  // GET /api/v1/promos/banners/countries/:countryId
  app.get('/banners/countries/:countryId', { preHandler: [authenticateAdmin] }, async (request, reply) => {
    const data = await promoBannerService.getCountryPromotion(request.params.countryId);
    return sendSuccess(reply, data);
  });

  // POST /api/v1/promos/banners/upload
  app.post('/banners/upload', { preHandler: [authenticateAdmin] }, async (request, reply) => {
    if (!request.isMultipart()) {
      return sendError(reply, 'Multipart form-data upload with an image file is required', 400);
    }
    const file = await request.file();
    if (!file) {
      return sendError(reply, 'No banner image file uploaded', 400);
    }
    const buffer = await file.toBuffer();
    const data = await promoBannerService.uploadBannerImageFile({
      mimetype: file.mimetype,
      buffer,
    });
    return sendSuccess(reply, data, 201);
  });

  // POST /api/v1/promos/banners/countries/:countryId
  app.post('/banners/countries/:countryId', { preHandler: [authenticateAdmin] }, async (request, reply) => {
    const data = await promoBannerService.createBanner(request.params.countryId, request.body || {});
    return sendSuccess(reply, data, 201);
  });

  // PATCH /api/v1/promos/banners/countries/:countryId/reorder
  app.patch('/banners/countries/:countryId/reorder', { preHandler: [authenticateAdmin] }, async (request, reply) => {
    const { orderedIds } = request.body || {};
    const data = await promoBannerService.reorderBanners(request.params.countryId, orderedIds);
    return sendSuccess(reply, data);
  });

  // PATCH /api/v1/promos/banners/:bannerId
  app.patch('/banners/:bannerId', { preHandler: [authenticateAdmin] }, async (request, reply) => {
    const data = await promoBannerService.updateBanner(request.params.bannerId, request.body || {});
    return sendSuccess(reply, data);
  });

  // DELETE /api/v1/promos/banners/:bannerId
  app.delete('/banners/:bannerId', { preHandler: [authenticateAdmin] }, async (request, reply) => {
    const data = await promoBannerService.deleteBanner(request.params.bannerId);
    return sendSuccess(reply, data);
  });

  // ── Admin — Promo CRUD ───────────────────────────────────────────────────────
  // POST /api/v1/promos
  app.post('/', { preHandler: [authenticateSuperAdmin] }, async (request, reply) => {
    const data = await promoService.createPromo(request.body || {});
    return sendSuccess(reply, data, 201);
  });

  // GET /api/v1/promos
  app.get('/', { preHandler: [authenticateAdmin] }, async (request, reply) => {
    const { page, limit, offset } = parsePagination(request.query);
    const filters = {
      isActive: request.query.isActive,
      countryId: request.query.countryId,
      appliesTo: request.query.appliesTo,
    };
    const { rows, pagination } = await promoService.listPromos(filters, page, limit, offset);
    return sendList(reply, rows, pagination);
  });

  // PATCH /api/v1/promos/:id
  app.patch('/:id', { preHandler: [authenticateSuperAdmin] }, async (request, reply) => {
    const data = await promoService.updatePromo(request.params.id, request.body || {});
    return sendSuccess(reply, data);
  });

  // DELETE /api/v1/promos/:id
  app.delete('/:id', { preHandler: [authenticateSuperAdmin] }, async (request, reply) => {
    const data = await promoService.deletePromo(request.params.id);
    return sendSuccess(reply, data);
  });
}
