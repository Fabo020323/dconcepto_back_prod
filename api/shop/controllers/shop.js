'use strict';
const slugify = require('slugify');
const { sendEmail } = require('../../../services/send-email-service');
const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

const calculateEvaluationsInfo = (evaluations) => {
  let numberOfEvaluations0Star = 0;
  let numberOfEvaluations1Star = 0;
  let numberOfEvaluations2Stars = 0;
  let numberOfEvaluations3Stars = 0;
  let numberOfEvaluations4Stars = 0;
  let numberOfEvaluations5Stars = 0;
  let evaluationsAverage = 0;
  let numberOfEvaluations = 0;

  evaluations.forEach(({ generalEvaluation }) => {
    evaluationsAverage += generalEvaluation;
    numberOfEvaluations++;

    if (generalEvaluation === 5) {
      numberOfEvaluations5Stars++;
      return;
    }

    if (generalEvaluation >= 4 && generalEvaluation < 5) {
      numberOfEvaluations4Stars++;
      return;
    }

    if (generalEvaluation >= 3 && generalEvaluation < 4) {
      numberOfEvaluations3Stars++;
      return;
    }

    if (generalEvaluation >= 2 && generalEvaluation < 3) {
      numberOfEvaluations2Stars++;
      return;
    }

    if (generalEvaluation >= 1 && generalEvaluation < 2) {
      numberOfEvaluations1Star++;
      return;
    }

    if (generalEvaluation < 1) {
      numberOfEvaluations0Star++;
    }
  });

  return {
    numberOfEvaluations0Star,
    numberOfEvaluations1Star,
    numberOfEvaluations2Stars,
    numberOfEvaluations3Stars,
    numberOfEvaluations4Stars,
    numberOfEvaluations5Stars,
    evaluationsAverage: evaluationsAverage / numberOfEvaluations,
  };
};

module.exports = {
  find: async (ctx) => {
    let shops;
    if (ctx.query._q) {
      shops = await strapi.services.shop.search({ ...ctx.query }, [
        'evaluations',
        'logo',
        'waterMark',
      ]);
    } else {
      shops = await strapi.services.shop.find({ ...ctx.query }, [
        'evaluations',
        'logo',
        'waterMark',
      ]);
    }
    return ctx.send(shops);
  },
  findBySlug: async (ctx) => {
    const { slug } = ctx.params;

    return ctx.send(await strapi.services.shop.findOne({ slug }, []));
  },
  create: async (ctx) => {
    const shop = {
      ...ctx.request.body,
      published_at: null,
    };

    if (!shop.description) {
      shop.description = shop.name;
    }

    if (!shop.slug) {
      shop.slug = slugify(shop.name, { lower: true });
    }

    const createdShop = await strapi.services.shop.create(shop);

    const administrativeEmail = (await strapi.services['website-data'].find())
      .contactInfo.email;
    await sendEmail(
      administrativeEmail,
      administrativeEmail,
      'Shop Created Admin',
      'Shop Created Admin',
    );
    await sendEmail(
      administrativeEmail,
      createdShop.contactEmail,
      'Shop Created',
      'Shop Created',
    );

    return ctx.send(createdShop);
  },
  getShopProducts: async (ctx) => {
    const { shop, limit = 40, page = 0, term } = ctx.query;

    const products = await strapi.services.product.find(
      {
        ...(shop && { 'shop.id': shop }),
        ...(term && { code_contains: term }),
        _limit: limit,
        _start: page * limit,
      },
      [
        'mainImage',
        'images',
        'offers',
        'shop.logo',
        'evaluations',
        'similars',
        'similars.mainImage',
        'similars.shop.logo',
        'similars.offers',
      ],
    );

    const numberOfProducts = await strapi.services.product.count({
      ...(shop && { 'shop.id': shop }),
      ...(term && { code_contains: term }),
    });

    await applyCalculateProductsPrice(products, ctx);

    return ctx.send({
      products,
      numberOfProducts,
    });
  },
  getShopOffers: async (ctx) => {
    const { shop, limit = 40, page = 0, term } = ctx.query;

    const offers = await strapi.services.offer.find({
      ...(shop && { 'shop.id': shop }),
      ...(term && { name_contains: term }),
      _limit: limit,
      _start: page * limit,
    });

    const numberOfOffers = await strapi.services.offer.count({
      ...(shop && { 'shop.id': shop }),
      ...(term && { name_contains: term }),
    });

    return ctx.send({
      offers,
      numberOfOffers,
    });
  },
  getShopEvaluations: async (ctx) => {
    const {
      shop,
      clientName,
      evaluationRate,
      date,
      limit = 40,
      page = 0,
    } = ctx.query;

    const evaluations = await strapi.services['shop-evaluation'].find({
      ...(shop && { 'shop.id': shop }),
      ...(date && { created_at_gte: new Date(date) }),
      ...(clientName && { 'user.username_contains': clientName }),
      ...(evaluationRate && { generalEvaluation: evaluationRate }),
      _limit: limit,
      _start: page * limit,
    });

    const numberOfEvaluations = await strapi.services['shop-evaluation'].count({
      ...(shop && { 'shop.id': shop }),
      ...(date && { created_at_gte: new Date(date) }),
      ...(clientName && { 'user.username_contains': clientName }),
      ...(evaluationRate && { generalEvaluation: evaluationRate }),
    });

    const allEvaluations = await strapi.services['shop-evaluation'].find({
      ...(shop && { 'shop.id': shop }),
    });

    return ctx.send({
      evaluations,
      numberOfEvaluations,
      ...calculateEvaluationsInfo(allEvaluations),
    });
  },
  getShopOrders: async (ctx) => {
    const { shop, limit = 40, page = 0, term, filter } = ctx.query;

    const orders = await strapi.services['shop-order'].find(
      {
        ...(shop && { 'shop.id': shop }),
        ...(term && { id_contains: term }),
        ...(filter && { state: filter }),
        _limit: limit,
        _start: page * limit,
      },
      ['product.product.mainImage', 'product.prefacture.request.client'],
    );

    const numberOfOrders = await strapi.services['shop-order'].count({
      ...(shop && { 'shop.id': shop }),
      ...(term && { id_contains: term }),
      ...(filter && { state: filter }),
    });

    const products = orders.flatMap((o) => (o.product?.product ? [o.product.product] : [])).filter(Boolean);
    if (products.length) {
      await applyCalculateProductsPrice(products, ctx);
    }

    return ctx.send({
      orders,
      numberOfOrders,
    });
  },
};
