"use strict";

const { applyCalculateProductsPrice } = require('../../../services/new-calculate-product-price');

module.exports = {
  find: async (ctx) => {
    let articles;
    if (ctx.query._q) {
      articles = await strapi.services.article.search({ ...ctx.query }, [
        "image.url",
        "category",
      ]);
    } else {
      articles = await strapi.services.article.find({ ...ctx.query }, [
        "image.url",
        "category",
      ]);
    }

    return ctx.send(
      articles.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        image: {
          url: a.image?.url,
        },
        summary: a.summary,
        category: a.category?.name || null,
      }))
    );
  },
  filter: async (ctx) => {
    const { category, limit = 5, page = 0 } = ctx.query;

    const articles = await strapi.services.article.find(
      {
        ...(category && { "category.id": category }),
        _limit: limit,
        _start: page * limit,
        _sort: "created_at:desc",
      },
      ["image", "category.name"]
    );

    const numberOfArticles = await strapi.services.article.count({
      ...(category && { "category.id": category }),
      _limit: limit,
      _start: page * limit,
    });

    return ctx.send({
      articles,
      numberOfArticles,
    });
  },
  findBySlug: async (ctx) => {
    const { slug } = ctx.params;

    const article = await strapi.services.article.findOne({ slug }, [
      "image",
      "category.name",
      "products.mainImage",
      "products.images",
      "products.offers",
      "products.shop.logo",
      "products.similars",
      "products.similars.mainImage",
      "products.similars.shop.logo",
      "products.similars.offers",
    ]);

    if (article?.products?.length) {
      await applyCalculateProductsPrice(article.products, ctx);
    }

    return ctx.send(article);
  },
};
