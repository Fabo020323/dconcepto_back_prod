"use strict";

const { newCalculateProductPrice } = require("../../../services/new-calculate-product-price");

const isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);

const toNumber = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const buildCalculatedPrices = ({ product, constants }) => {
  const weight = toNumber(product?.weight);
  const externalPrice = toNumber(product?.externalPrice);

  if (!isFiniteNumber(weight) || !isFiniteNumber(externalPrice)) {
    return null;
  }

  const { airplane, ship, ...sharedConstants } = constants;

  return {
    price: newCalculateProductPrice({
      product: {
        weight,
        externalPrice,
      },
      constants: sharedConstants,
      deliveryTypePercent: ship,
    }),
    priceAirplane: newCalculateProductPrice({
      product: {
        weight,
        externalPrice,
      },
      constants: sharedConstants,
      deliveryTypePercent: airplane,
    }),
  };
};

const normalizePackage = (productPackage) => {
  if (!productPackage) {
    return productPackage;
  }

  const sourceProduct = productPackage.sourceProduct;
  const isLinkedPackage = productPackage.packageType === "product" && sourceProduct;

  if (!isLinkedPackage) {
    return {
      ...productPackage,
      quantity: toNumber(productPackage.quantity) || 1,
      packageType: productPackage.packageType || "custom",
      sourceProduct: sourceProduct || null,
    };
  }

  return {
    ...productPackage,
    code: productPackage.code,
    quantity: toNumber(productPackage.quantity) || 1,
    packageType: "product",
    sourceProduct,
    packageLength: toNumber(sourceProduct.long) || 0,
    width: toNumber(sourceProduct.width) || 0,
    depth: toNumber(sourceProduct.deep) || 0,
    weight: toNumber(sourceProduct.weight) || 0,
    volume: toNumber(sourceProduct.volume) || 0,
  };
};

const getDate = (date) => {
  const parts = date.split("-");

  return new Date(parts[0], parseInt(parts[1], 10) - 1, parts[2]).getTime();
};

const isDeprecatedOffer = (offer) => offer && offer.end && getDate(offer.end) - Date.now() > 0;

module.exports = {
  async getPriceCalculationConstants() {
    return strapi.services["product-price-constants"].find();
  },
  getCalculatedPrices({ product, constants }) {
    return buildCalculatedPrices({ product, constants });
  },
  applyCalculatedPrices(product, constants) {
    if (!product) {
      return product;
    }

    const calculatedPrices = buildCalculatedPrices({
      product,
      constants,
    });

    return {
      ...product,
      ...(calculatedPrices || {}),
      ...(Array.isArray(product.packages) && {
        packages: product.packages.map(normalizePackage),
      }),
      ...(Array.isArray(product.similars) && {
        similars: product.similars.map((similar) =>
          module.exports.applyCalculatedPrices(similar, constants),
        ),
      }),
    };
  },
  async assignCalculatedPrices(product, options = {}) {
    const { existingProduct = null, requireValidInput = false } = options;
    const mergedProduct = {
      ...(existingProduct || {}),
      ...(product || {}),
    };
    const constants = await module.exports.getPriceCalculationConstants();
    const calculatedPrices = buildCalculatedPrices({
      product: mergedProduct,
      constants,
    });

    if (calculatedPrices) {
      Object.assign(product, calculatedPrices);
      return calculatedPrices;
    }

    if (
      existingProduct &&
      existingProduct.price !== undefined &&
      existingProduct.priceAirplane !== undefined
    ) {
      product.price = existingProduct.price;
      product.priceAirplane = existingProduct.priceAirplane;

      return {
        price: existingProduct.price,
        priceAirplane: existingProduct.priceAirplane,
      };
    }

    if (requireValidInput) {
      throw new Error("Product price requires valid weight and externalPrice");
    }

    return null;
  },
  getRelatedProducts: async ({ id, classifications }) => {
    const classificationIds = classifications?.map((c) => c.id) || [];

    if (classificationIds.length === 0) return [];

    return strapi.services["product"].find(
      {
        active: true,
        "classifications.id_in": classificationIds,
        id_ne: id,
        _limit: 11,
      },
      [
        "mainImage",
        "images",
        "offers",
        "shop.logo",
        "similars",
        "similars.mainImage",
        "similars.shop.logo",
        "similars.offers",
        "classifications",
      ],
    );
  },
  getComponentProducts: async ({ composingCodes }) => {
    const ComponentProductFiles =
      composingCodes === null
        ? null
        : composingCodes.map((item) => {
            return {
              productId: item.product.id,
              productCode: item.product.code,
              InstructionsFiles: item.product.InstructionsFiles
                ? item.product.InstructionsFiles.map((item) => {
                    return item.url;
                  })
                : null,
            };
          });
    return ComponentProductFiles;
  },
  removeDeprecatedOffers: (product) => {
    return {
      ...product,
      mainImage: {
        url: product?.mainImage?.url,
      },
      images: product?.images?.map((i) => ({ url: i.url })),
      offers: product?.offers?.filter(isDeprecatedOffer),
    };
  },
  async updateMany(ids, data) {
    const updatedRecords = [];

    ids.forEach(async (id) => {
      const updatedRecord = await strapi.services.product.update({ id }, data);
      updatedRecords.push(updatedRecord);
    });
  },
  async recalculateAllPrices() {
    const knex = strapi.connections.default;
    const constants = await module.exports.getPriceCalculationConstants();

    await knex.transaction(async (trx) => {
      const products = await trx.select(["id", "weight", "externalPrice"]).from("products");

      const updates = products
        .map(({ id, ...product }) => ({
          id,
          calculatedPrices: buildCalculatedPrices({
            product,
            constants,
          }),
        }))
        .filter(({ calculatedPrices }) => Boolean(calculatedPrices))
        .map(({ id, calculatedPrices }) =>
          trx.from("products").where({ id }).update(calculatedPrices),
        );

      return Promise.all(updates);
    });
  },
  async splitByStock(products) {
    const result = {
      availableProducts: [],
      backorderProducts: [],
    };

    for (const product of products) {
      const dbProduct = await strapi.query("product").findOne({ id: product.id });

      if (dbProduct.stock >= product.quantity) {
        result.availableProducts.push(product);
      } else {
        const availableQty = dbProduct.stock;
        const backorderQty = product.quantity - availableQty;

        if (availableQty > 0) {
          result.availableProducts.push({
            ...product,
            quantity: availableQty,
          });
        }

        result.backorderProducts.push({
          ...product,
          quantity: backorderQty,
        });
      }
    }

    return result;
  },

  async updateStock(products) {
    for (const product of products) {
      await strapi.query("product").update(
        { id: product.id },
        {
          stock: strapi.connections.default.raw(`stock - ${product.quantity}`),
        },
      );
    }
  },
};
