"use strict";
const { sanitizeEntity } = require("strapi-utils");
const {
  removeDeprecatedOffers,
  getRelatedProducts,
  getComponentProducts,
  applyCalculatedPrices,
  getPriceCalculationConstants,
} = require("../services/product");
const membershipPricing = require("../../../services/membership-pricing");
const { ensureProductsVolume } = require("../../../services/new-calculate-product-price");

const PRODUCT_POPULATE = [
  "mainImage",
  "images",
  "InstructionsFiles",
  "classifications",
  "classifications.parentCategory",
  "classifications.parentCategory.parentCategory",
  "classifications.parentCategory.parentCategory.parentCategory",
  "colors",
  "materials",
  "stances",
  "stances.parentCategory",
  "stances.parentCategory.parentCategory",
  "similars",
  "similars.mainImage",
  "packages",
  "packages.sourceProduct",
  "warranty",
  "brand",
  "shop",
  "other_product_dimensions",
  "other_general_product_informations",
];

const sanitize = (products, hasOffer) => {
  const productsWithDeprecatedOffersRemoved = products.map(removeDeprecatedOffers);

  return hasOffer
    ? productsWithDeprecatedOffersRemoved.filter(({ offers }) => offers && offers.length > 0)
    : productsWithDeprecatedOffersRemoved;
};

const decorateProductWithMembershipPricing = (product, discount) => {
  if (!product) {
    return product;
  }

  return {
    ...membershipPricing.decorateProduct(product, discount),
    ...(Array.isArray(product.similars) && {
      similars: product.similars.map((similar) =>
        membershipPricing.decorateProduct(similar, discount),
      ),
    }),
  };
};

const normalizeProductPackages = (product) => {
  if (!product || !Array.isArray(product.packages)) {
    return product;
  }

  return {
    ...product,
    packages: product.packages.map((productPackage, index) => {
      if (
        !productPackage ||
        productPackage.packageType !== "product" ||
        !productPackage.sourceProduct
      ) {
        return productPackage;
      }

      return {
        ...productPackage,
        quantity: Number(productPackage.quantity || 1),
        code: productPackage.code || (product.code ? `${product.code} (${index + 1})` : ""),
        packageLength: Number(
          productPackage.sourceProduct.long ?? productPackage.packageLength ?? 0,
        ),
        width: Number(productPackage.sourceProduct.width ?? productPackage.width ?? 0),
        depth: Number(productPackage.sourceProduct.deep ?? productPackage.depth ?? 0),
        weight: Number(productPackage.sourceProduct.weight ?? productPackage.weight ?? 0),
        volume: Number(productPackage.sourceProduct.volume ?? productPackage.volume ?? 0),
      };
    }),
  };
};

const applyDerivedProductState = (product, constants) => {
  const products = [applyCalculatedPrices(normalizeProductPackages(product), constants)];
  ensureProductsVolume(products);
  return products[0];
};

const sanitizeProduct = (product, constants) =>
  applyDerivedProductState(
    sanitizeEntity(product, {
      model: strapi.models.product,
    }),
    constants,
  );

const withActiveProducts = (filters = {}) => ({
  ...filters,
  active: true,
});

async function getKitchenCategoryIds(kitchen) {
  if (kitchen !== "true") return null;

  const kitchenCategory = await strapi.services.constants.getKitchenCategory();
  const classificationIds = await strapi.services[
    "product-category"
  ].getClassificationAndChildrenIds(kitchenCategory.id);

  return classificationIds;
}

async function getClassificationsFilter(classification) {
  if (!classification) return;
  const id = Number(classification);
  const classificationIds =
    await strapi.services["product-category"].getClassificationAndChildrenIds(id);

  return {
    classifications_in: classificationIds,
  };
}

async function getCategoryFilter(classification) {
  if (!classification) return;
  const id = Number(classification);
  const classificationIds =
    await strapi.services["product-category"].getClassificationAndChildrenIds(id);

  return classificationIds;
}

async function syncProductCollection({
  serviceName,
  productId,
  entries = [],
  allowedFields,
  primaryField = "name",
}) {
  const service = strapi.services[serviceName];
  const normalizedProductId = Number(productId);
  const relationProductId = Number.isInteger(normalizedProductId) ? normalizedProductId : productId;
  const existingEntries = await service.find({ product: relationProductId, _limit: -1 });
  const nextIds = [];

  for (const rawEntry of entries) {
    const primaryValue = rawEntry?.[primaryField];
    const hasPrimaryValue =
      typeof primaryValue === "string"
        ? primaryValue.trim().length > 0
        : primaryValue !== undefined && primaryValue !== null;

    if (!rawEntry || !hasPrimaryValue) {
      continue;
    }

    const entry = allowedFields.reduce(
      (acc, field) =>
        rawEntry[field] !== undefined
          ? {
              ...acc,
              [field]: rawEntry[field],
            }
          : acc,
      { product: relationProductId },
    );

    const entryId = Number(rawEntry.id);

    if (Number.isInteger(entryId) && entryId > 0) {
      const updatedEntry = await service.update({ id: entryId }, entry);
      nextIds.push(updatedEntry.id);
      continue;
    }

    const createdEntry = await service.create(entry);
    nextIds.push(createdEntry.id);
  }

  await Promise.all(
    existingEntries
      .filter(({ id }) => !nextIds.includes(id))
      .map(({ id }) => service.delete({ id })),
  );
}

async function syncProductPackages({ productId, productCode, packages = [] }) {
  const service = strapi.services.package;
  const normalizedProductId = Number(productId);
  const relationProductId = Number.isInteger(normalizedProductId) ? normalizedProductId : productId;
  const existingEntries = await service.find({
    product: relationProductId,
    _limit: -1,
  });
  const nextIds = [];

  for (const [index, rawEntry] of packages.entries()) {
    if (!rawEntry) {
      continue;
    }

    const sourceProductId = Number(rawEntry.sourceProduct);
    const isLinkedPackage =
      rawEntry.packageType === "product" &&
      Number.isInteger(sourceProductId) &&
      sourceProductId > 0;
    const sourceProduct = isLinkedPackage
      ? await strapi.services.product.findOne({ id: sourceProductId })
      : null;

    const entry = {
      product: relationProductId,
      code: isLinkedPackage
        ? rawEntry.code || `${productCode} (${index + 1})`
        : `${productCode} (${index + 1})`,
      quantity: Math.max(1, Number(rawEntry.quantity) || 1),
      packageType: isLinkedPackage ? "product" : "custom",
      sourceProduct: isLinkedPackage ? sourceProductId : null,
      packageLength: isLinkedPackage ? Number(sourceProduct?.long || 0) : rawEntry.packageLength,
      width: isLinkedPackage ? Number(sourceProduct?.width || 0) : rawEntry.width,
      depth: isLinkedPackage ? Number(sourceProduct?.deep || 0) : rawEntry.depth,
      weight: isLinkedPackage ? Number(sourceProduct?.weight || 0) : rawEntry.weight,
      volume: isLinkedPackage ? Number(sourceProduct?.volume || 0) : rawEntry.volume,
    };

    const entryId = Number(rawEntry.id);

    if (Number.isInteger(entryId) && entryId > 0) {
      const updatedEntry = await service.update({ id: entryId }, entry);
      nextIds.push(updatedEntry.id);
      continue;
    }

    const createdEntry = await service.create(entry);
    nextIds.push(createdEntry.id);
  }

  await Promise.all(
    existingEntries
      .filter(({ id }) => !nextIds.includes(id))
      .map(({ id }) => service.delete({ id })),
  );
}

module.exports = {
  async find(ctx) {
    const { classification, ...query } = ctx.query;
    const constants = await getPriceCalculationConstants();

    const filter = {
      ...query,
      ...(await getClassificationsFilter(classification)),
    };

    let entities;
    if (ctx.query._q) {
      entities = await strapi.services.product.search(filter);
    } else {
      entities = await strapi.services.product.find(filter, [
        "similars",
        "mainImage",
        "colors",
        "materials",
        "classifications",
        "images",
      ]);
    }

    return entities.map((entity) => sanitizeProduct(entity, constants));
  },
  async findOne(ctx) {
    const { id } = ctx.params;
    const constants = await getPriceCalculationConstants();

    const product = await strapi.services.product.findOne({ id }, PRODUCT_POPULATE);

    if (!product) {
      return ctx.notFound("Product not found");
    }

    return ctx.send(sanitizeProduct(product, constants));
  },
  async count(ctx) {
    const { classification, ...query } = ctx.query;
    const filter = {
      ...query,
      ...(await getClassificationsFilter(classification)),
    };
    if (ctx.query._q) {
      return strapi.services.product.countSearch(filter);
    }
    return strapi.services.product.count(filter);
  },
  filter: async (ctx) => {
    const {
      subcategories,
      kitchen,
      frontType,
      dimensions,
      material,
      color,
      shop,
      minPrice,
      maxPrice,
      inStore,
      isRecent,
      isPopular,
      hasOffer,
      includeOffersSection,
      lastChance,
      limit = 40,
      page = 0,
    } = ctx.query;

    const [discount, constants] = await Promise.all([
      membershipPricing.getUserMembershipDiscount(ctx.state.user),
      getPriceCalculationConstants(),
    ]);

    const kitchenCategoryIds = await getKitchenCategoryIds(kitchen);

    const classificationFilter = subcategories ? await getCategoryFilter(subcategories) : null;

    const frontTypeFilter = (() => {
      if (!frontType) return null;

      const values = Array.isArray(frontType)
        ? frontType
        : String(frontType)
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean);

      if (!values.length) return null;

      return values.length === 1 ? { frontType: values[0] } : { frontType_in: values };
    })();

    const normalizedDimensions = Array.isArray(dimensions)
      ? dimensions
      : dimensions
        ? [dimensions]
        : [];

    const dimensionFilter = normalizedDimensions.length > 0 ? {} : {};

    const categoryIds =
      kitchenCategoryIds && classificationFilter
        ? classificationFilter.filter((id) => kitchenCategoryIds.includes(id))
        : classificationFilter || kitchenCategoryIds;

    const buildSharedFilter = (extraFilters = {}) =>
      withActiveProducts({
        ...(categoryIds && { "classifications.id": categoryIds }),
        ...(frontTypeFilter ?? {}),
        ...dimensionFilter,
        ...(material && { "materials.id": material }),
        ...(color && { "colors.id": color }),
        ...(shop && { "shop.id": shop }),
        ...(minPrice && { price_gt: minPrice }),
        ...(maxPrice && { price_lt: maxPrice }),
        ...(inStore === "true" && { inStoreCount_gt: 0 }),
        ...(isRecent === "true" && { isRecent: true }),
        ...(isPopular && { isPopular: true }),
        ...(hasOffer && { offers_null: false }),
        ...(lastChance && { lastChanceProduct_null: false }),
        ...extraFilters,
      });

    const foundProducts = await strapi.services.product.find(
      buildSharedFilter({
        _limit: limit,
        _start: page * limit,
      }),
      [
        "mainImage",
        "classifications",
        "images",
        "offers",
        "evaluations",
        "similars",
        "similars.mainImage",
        "similars.offers",
        "similars.evaluations",
        "packages",
        "packages.sourceProduct",
        "materials",
        "other_product_dimensions",
        "warranty",
        "other_general_product_informations",
      ],
    );

    const products = foundProducts.map((product) =>
      decorateProductWithMembershipPricing(applyDerivedProductState(product, constants), discount),
    );

    const numberOfProducts = await strapi.services.product.count(buildSharedFilter(), [
      "mainImage",
      "classifications",
      "images",
      "offers",
      "evaluations",
      "similars",
      "similars.mainImage",
      "similars.offers",
      "similars.evaluations",
      "packages",
      "packages.sourceProduct",
      "materials",
      "other_product_dimensions",
      "warranty",
      "other_general_product_informations",
    ]);

    /*const numberOfProducts = await strapi.services.product.count({
            ...(subcategories && { "classification.name_in": subcategories }),
            ...(material && { "materials.name_contains": material }),
            ...(color && { "colors.name_contains": color }),
            ...(shop && { "shop.id": shop }),
            ...(minPrice && { price_gt: minPrice }),
            ...(maxPrice && { price_lt: maxPrice }),
            ...(inStore === "true" && { inStoreCount_gt: 0 }),
            ...(isRecent === "true" && { isRecent: true }),
            ...(isPopular && { isPopular: true }),
            ...(hasOffer && { offers_null: false }),
        })*/

    if (includeOffersSection) {
      const productsWithOffers = await strapi.services.product.find(
        withActiveProducts({
          ...(subcategories && {
            "classifications.name_in": subcategories,
          }),
          ...(material && { "materials.name_contains": material }),
          ...(color && { "colors.name_contains": color }),
          ...(shop && { "shop.id": shop }),
          ...(minPrice && { price_gt: minPrice }),
          ...(maxPrice && { price_lt: maxPrice }),
          ...(inStore === "true" && { inStoreCount_gt: 0 }),
          ...(isRecent === "true" && { isRecent: true }),
          ...(isPopular && { isPopular: true }),
          offers_null: false,
          _limit: limit,
          _start: page * limit,
        }),
        [
          "mainImage",
          "images",
          "offers",
          "evaluations",
          "similars",
          "similars.mainImage",
          "similars.offers",
          "similars.evaluations",
        ],
      );

      ensureProductsVolume(productsWithOffers);

      return ctx.send({
        products: sanitize(products, hasOffer),
        productsWithOffers: sanitize(productsWithOffers, true),
        numberOfProducts,
      });
    }

    return ctx.send({
      products: sanitize(products, hasOffer),
      numberOfProducts,
    });
  },
  getAll: async (ctx) => {
    const constants = await getPriceCalculationConstants();
    const products = await strapi.services.product.find(
      withActiveProducts({
        _limit: -1,
      }),
      ["mainImage", "images"],
    );

    return ctx.send(
      products.map((product) =>
        removeDeprecatedOffers(applyDerivedProductState(product, constants)),
      ),
    );
  },
  findBySlug: async (ctx) => {
    const { slug } = ctx.params;

    const [discount, constants] = await Promise.all([
      membershipPricing.getUserMembershipDiscount(ctx.state.user),
      getPriceCalculationConstants(),
    ]);

    const foundProduct = await strapi.services.product.findOne(
      {
        slug,
        active: true,
      },
      PRODUCT_POPULATE,
    );

    if (!foundProduct) {
      return ctx.notFound("Product not found");
    }

    const product = removeDeprecatedOffers(applyDerivedProductState(foundProduct, constants));
    const sortedEvaluations = product.evaluations?.sort(
      (a, b) => new Date(b.updated_at) - new Date(a.updated_at),
    );
    product.evaluations = sortedEvaluations;
    const relatedProducts = (await getRelatedProducts(product)).map((relatedProduct) =>
      removeDeprecatedOffers(applyDerivedProductState(relatedProduct, constants)),
    );
    const ComponentsProduct = await getComponentProducts(product);

    return ctx.send({
      ...decorateProductWithMembershipPricing(product, discount),
      relatedProducts: relatedProducts.map((relatedProduct) =>
        decorateProductWithMembershipPricing(relatedProduct, discount),
      ),
      ComponentsProduct: ComponentsProduct.map((componentProduct) =>
        decorateProductWithMembershipPricing(componentProduct, discount),
      ),
    });
  },
  moreSales: async (ctx) => {
    try {
      const constants = await getPriceCalculationConstants();
      const kitchenCategoryIds = await getKitchenCategoryIds(ctx.query.kitchen);
      const products = await strapi.query("product").find({
        active: true,
        ...(kitchenCategoryIds && {
          "classifications.id": kitchenCategoryIds,
        }),
        _sort: "salesCount:desc",
        _limit: 3,
      });

      ensureProductsVolume(products);
      ctx.send(products.map((product) => applyDerivedProductState(product, constants)));
    } catch (err) {
      ctx.badRequest("Error getting more sale products", {
        err,
      });
    }
  },
  async create(ctx) {
    const {
      code,
      packages = [],
      other_general_product_informations = [],
      other_product_dimensions = [],
      ...body
    } = ctx.request.body;

    if (!code) {
      return ctx.badRequest(null, 'The field "code" is required');
    }

    const slug = code.replace(/\./g, "-");

    try {
      const product = await strapi.services.product.create({
        ...body,
        code,
        slug,
      });

      await syncProductCollection({
        serviceName: "other-general-product-information",
        productId: product.id,
        entries: other_general_product_informations,
        allowedFields: ["name", "description"],
      });

      await syncProductCollection({
        serviceName: "other-product-dimension",
        productId: product.id,
        entries: other_product_dimensions,
        allowedFields: ["name", "description", "value"],
      });

      await syncProductPackages({
        productId: product.id,
        productCode: code,
        packages,
      });

      const syncedProduct = await strapi.services.product.findOne(
        { id: product.id },
        PRODUCT_POPULATE,
      );
      const constants = await getPriceCalculationConstants();

      return ctx.send(sanitizeProduct(syncedProduct, constants));
    } catch (err) {
      if (err.message.includes("Duplicate Entry"))
        return ctx.conflict("The generated slug already exist");

      return ctx.badRequest(null, err.message);
    }
  },
  async update(ctx) {
    const { id } = ctx.params;
    const {
      code,
      packages = [],
      removedPackageIds = [],
      other_general_product_informations = [],
      other_product_dimensions = [],
      ...body
    } = ctx.request.body;

    try {
      const currentProduct = await strapi.services.product.findOne({ id });

      await strapi.services.product.update(
        { id },
        {
          ...body,
          ...(code
            ? {
                code,
                slug: code.replace(/\./g, "-"),
              }
            : {}),
        },
      );

      await syncProductCollection({
        serviceName: "other-general-product-information",
        productId: id,
        entries: other_general_product_informations,
        allowedFields: ["name", "description"],
      });

      await syncProductCollection({
        serviceName: "other-product-dimension",
        productId: id,
        entries: other_product_dimensions,
        allowedFields: ["name", "description", "value"],
      });

      if (Array.isArray(removedPackageIds) && removedPackageIds.length > 0) {
        await Promise.all(
          removedPackageIds.map((packageId) =>
            Number(packageId) > 0
              ? strapi.services.package.delete({ id: Number(packageId) })
              : Promise.resolve(),
          ),
        );
      }

      await syncProductPackages({
        productId: id,
        productCode: code || currentProduct.code,
        packages,
      });

      const product = await strapi.services.product.findOne({ id }, PRODUCT_POPULATE);
      const constants = await getPriceCalculationConstants();

      return ctx.send(sanitizeProduct(product, constants));
    } catch (error) {
      return ctx.badRequest("Error updating product", {
        error: error.message,
      });
    }
  },
  async updateActive(ctx) {
    const { id } = ctx.params;
    const { active } = ctx.request.body;

    if (typeof active !== "boolean") {
      return ctx.badRequest(null, 'The field "active" must be a boolean');
    }

    try {
      const product = await strapi.services.product.update({ id }, { active });
      const constants = await getPriceCalculationConstants();

      return ctx.send(sanitizeProduct(product, constants));
    } catch (error) {
      return ctx.badRequest("Error updating product active state", {
        error: error.message,
      });
    }
  },
  async recalculateAllPrices(ctx) {
    await strapi.services.product.recalculateAllPrices();
    return ctx.send({ ok: true });
  },
  async query(ctx) {
    const { query = "", page = 0 } = ctx.query;
    const [discount, constants] = await Promise.all([
      membershipPricing.getUserMembershipDiscount(ctx.state.user),
      getPriceCalculationConstants(),
    ]);
    const products = await strapi.query("product").search(
      withActiveProducts({
        _q: query,
        _limit: 20,
        _start: Number(page) * 20,
      }),
    );

    const cleanedProducts = products.map((product) =>
      membershipPricing.decorateProduct(
        {
          id: product.id,
          name: product.name,
          price: applyCalculatedPrices(product, constants)?.price ?? product.price,
          item: product.item,
          slug: product.slug,
          ...(product.mainImage && {
            image: product.mainImage.url,
          }),
        },
        discount,
      ),
    );
    return ctx.send(cleanedProducts);
  },

  /**
   * Obtener productos por tipo (ofertas, nuevos, membresías)
   */
  async findByType(ctx) {
    const { type } = ctx.params;
    const { _limit = 100, _start = 0, _sort = "created_at:DESC" } = ctx.query;

    const validTypes = ["offer", "new", "membership", "regular"];
    if (!validTypes.includes(type)) {
      return ctx.badRequest(`Invalid product type. Must be one of: ${validTypes.join(", ")}`);
    }

    try {
      const constants = await getPriceCalculationConstants();
      const products = await strapi.services.product.find(
        withActiveProducts({
          productType: type,
          _limit: Number(_limit),
          _start: Number(_start),
          _sort,
        }),
        ["mainImage", "images", "offers", "brand", "classifications", "evaluations"],
      );

      const count = await strapi.services.product.count(
        withActiveProducts({
          productType: type,
        }),
      );

      const sanitizedProducts = products.map((product) => sanitizeProduct(product, constants));

      return ctx.send({
        productType: type,
        products: sanitizedProducts.map(removeDeprecatedOffers),
        total: count,
        limit: Number(_limit),
        start: Number(_start),
      });
    } catch (error) {
      return ctx.badRequest("Error fetching products by type", {
        error: error.message,
      });
    }
  },
};
