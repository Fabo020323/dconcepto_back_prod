"use strict";

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-services)
 * to customize this service
 */

const { z } = require("zod");
const {
    newCalculateProductPrice,
    applyCalculateProductsPrice,
} = require("../../../services/new-calculate-product-price");
const { getPriceCalculationConstants } = require("../../product/services/product");

const KITCHEN_PROJECT_CODE_PREFIX = "PCO-";
const KITCHEN_PROJECT_CODE_REGEX = /^PCO-\d{6}$/;
const MAX_KITCHEN_PROJECT_CODE_GENERATION_ATTEMPTS = 10;

const sectionEnum = z.enum([
  "wall_cabinets",
  "base_cabinets",
  "tower_cabinets",
  "appliances",
  "countertops",
  "sinks",
]);

const catalogOptionSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  label: z.string().min(1, "label is required"),
  code: z.string().optional().nullable(),
  series: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  group: z.string().optional().nullable(),
});

const imageSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  url: z.string().min(1, "heroImage.url is required"),
  alt: z.string().optional().nullable(),
});

const extraSelectionSchema = catalogOptionSchema.extend({
  slot: z.string().min(1, "extraSelections.slot is required"),
});

const kitchenFurnitureItemSchema = z.object({
  clientKey: z.string().min(1, "clientKey is required"),
  category: z.string().min(1, "category is required"),
  heroImage: imageSchema,
  units: z.coerce.number().positive("units must be greater than 0"),
  depthInches: z.coerce.number().positive().optional().nullable(),
  layoutOption: catalogOptionSchema,
  frontOption: catalogOptionSchema,
  lightingOption: catalogOptionSchema.optional().nullable(),
  extraSelections: z.array(extraSelectionSchema).default([]),
  summaryLine: z.string().min(1, "summaryLine is required"),
  sortOrder: z.coerce.number().int().nonnegative().default(0),
});

const applianceFamilySchema = z.object({
  enabled: z.boolean().default(false),
  option: catalogOptionSchema.nullable().optional(),
});

const countertopItemSchema = z.object({
  clientKey: z.string().min(1, "clientKey is required"),
  material: catalogOptionSchema,
  option: catalogOptionSchema,
  summaryLine: z.string().min(1, "summaryLine is required"),
  sortOrder: z.coerce.number().int().nonnegative().default(0),
});

const sinkSelectionSchema = z.object({
  sinkOption: catalogOptionSchema.nullable(),
  faucetOption: catalogOptionSchema.nullable(),
  summaryLine: z.string().default(""),
});

const layoutConfigurationSchema = z.object({
  shape: catalogOptionSchema.nullable().default(null),
  withIsland: z.boolean().default(false),
  withPeninsula: z.boolean().default(false),
  withBridge: z.boolean().default(false),
});

const summarySnapshotSchema = z.object({
  sections: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1),
        bullets: z.array(z.string()).default([]),
        editSection: z.string().optional(),
        meta: z.array(z.string()).default([]),
        metadata: z.record(z.any()).optional(),
      }),
    )
    .default([]),
  totals: z.record(z.any()).default({}),
  exportMeta: z.object({
    generatedAt: z.string().min(1),
    catalogVersion: z.string().min(1),
    locale: z.string().min(1),
  }),
});

const backofficeQuickCreateSchema = z.union([
  z.object({
    clientId: z.coerce.number().int().positive("clientId is required"),
    projectName: z.string().trim().optional().nullable(),
  }),
  z.object({
    clientName: z.string().trim().min(1, "clientName is required"),
    clientEmail: z.string().trim().email("clientEmail must be a valid email"),
    clientPhone: z.string().trim().min(1, "clientPhone is required"),
    projectName: z.string().trim().optional().nullable(),
  }),
]);

const kitchenProjectSubmissionSchema = z
  .object({
    formVersion: z.string().min(1, "formVersion is required"),
    origin: z.enum(["frontend_wizard", "backoffice", "legacy"]).default("frontend_wizard"),
    projectName: z.string().min(1, "projectName is required"),
    client: z.object({
      name: z.string().min(1, "client.name is required"),
      email: z.string().email("client.email must be a valid email"),
      phone: z.string().min(1, "client.phone is required"),
    }),
    spaceDimensions: z.object({
      lengthM: z.coerce.number().positive("lengthM must be greater than 0"),
      widthM: z.coerce.number().positive("widthM must be greater than 0"),
      heightM: z.coerce.number().positive("heightM must be greater than 0"),
    }),
    budget: z.coerce.number().min(0).default(0),
    layoutConfiguration: layoutConfigurationSchema.default({
      shape: null,
      withIsland: false,
      withPeninsula: false,
      withBridge: false,
    }),
    selectedSections: z.array(sectionEnum).default([]),
    wallCabinets: z.array(kitchenFurnitureItemSchema).default([]),
    baseCabinets: z.array(kitchenFurnitureItemSchema).default([]),
    towerCabinets: z.array(kitchenFurnitureItemSchema).default([]),
    appliances: z
      .object({
        kitchenWithOven: z.boolean().default(false),
        includeHood: z.boolean().default(false),
        stove: applianceFamilySchema.default({ enabled: false }),
        hood: applianceFamilySchema.default({ enabled: false }),
        oven: applianceFamilySchema.default({ enabled: false }),
        microwave: applianceFamilySchema.default({ enabled: false }),
      })
      .default({
        kitchenWithOven: false,
        includeHood: false,
        stove: { enabled: false },
        hood: { enabled: false },
        oven: { enabled: false },
        microwave: { enabled: false },
      }),
    countertops: z.array(countertopItemSchema).default([]),
    sinks: sinkSelectionSchema.default({
      sinkOption: null,
      faucetOption: null,
      summaryLine: "",
    }),
    summarySnapshot: summarySnapshotSchema,
    projectName: z.string().trim().optional().nullable(),
    notes: z.string().optional().nullable(),
  })
  .superRefine((payload, ctx) => {
    const sectionRequirements = {
      wall_cabinets: payload.wallCabinets.length > 0,
      base_cabinets: payload.baseCabinets.length > 0,
      tower_cabinets: payload.towerCabinets.length > 0,
      appliances:
        payload.appliances.stove.enabled ||
        payload.appliances.hood.enabled ||
        payload.appliances.oven.enabled ||
        payload.appliances.microwave.enabled ||
        payload.appliances.kitchenWithOven ||
        payload.appliances.includeHood,
      countertops: payload.countertops.length > 0,
      sinks: Boolean(payload.sinks.sinkOption || payload.sinks.faucetOption),
    };

    payload.selectedSections.forEach((section) => {
      if (!sectionRequirements[section]) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [section],
          message: `Selected section ${section} must contain data`,
        });
      }
    });
  });

const populateFields = [
  "products",
  "products.mainImage",
  "products.offers",
  "Facturas",
  "shop_cart_products",
  "shop_cart_products.product",
  "shop_cart_products.product.mainImage",
  "shop_cart_products.product.offers",
  "shop_cart_products.product.classifications",
  "shop_cart_products.product.classifications.parentCategory",
  "shop_cart_products.product.classifications.parentCategory.parentCategory",
  "shop_cart_products.product.classifications.parentCategory.parentCategory.parentCategory",
  "shop_cart_products.product.stances",
  "shop_cart_products.product.stances.parentCategory",
  "shop_cart_products.product.stances.parentCategory.parentCategory",
  "shop_cart_products.product.stances.parentCategory.parentCategory.parentCategory",
  "requests",
  "requests.products",
  "requests.products.product",
  "request",
  "request.Facturas",
  "mainImage",
  "images",
  "planos",
  "user",
];

const publicGalleryPopulateFields = ["mainImage", "images"];

const publicKitchenSectionLabels = {
  wall_cabinets: "Mueble de pared elevado",
  base_cabinets: "Muebles bajos",
  tower_cabinets: "Muebles en torre",
  appliances: "Electrodomésticos",
  countertops: "Encimeras",
  sinks: "Fregaderos",
};

function normalizePublicGalleryImage(image) {
  if (!image?.url) {
    return null;
  }

  return {
    id: image.id,
    url: image.url,
    name: image.name || null,
    alternativeText: image.alternativeText || null,
  };
}

function normalizeKitchenLayoutFlags(layoutConfiguration) {
  const layout = layoutConfiguration || {};

  return {
    withIsland: Boolean(layout.withIsland),
    withPeninsula: Boolean(layout.withPeninsula),
    withBridge: Boolean(layout.withBridge),
  };
}

function buildKitchenLayoutLabel(layoutConfiguration) {
  const layout = layoutConfiguration || {};
  const accents = [];

  if (layout.withIsland) {
    accents.push("isla");
  }

  if (layout.withPeninsula) {
    accents.push("península");
  }

  if (layout.withBridge) {
    accents.push("puente");
  }

  if (layout.shape?.label && accents.length > 0) {
    return `${layout.shape.label} con ${accents.join(", ")}`;
  }

  if (layout.shape?.label) {
    return layout.shape.label;
  }

  if (accents.length > 0) {
    return `Configuración con ${accents.join(", ")}`;
  }

  return "Diseño personalizado";
}

function buildPublicKitchenProjectExcerpt(entity) {
  if (typeof entity.description === "string" && entity.description.trim()) {
    return entity.description.trim();
  }

  const sectionTitles = (entity.selected_sections || [])
    .map((section) => publicKitchenSectionLabels[section] || null)
    .filter(Boolean)
    .slice(0, 3);

  if (sectionTitles.length > 0) {
    return `Proyecto de cocina con ${sectionTitles.join(", ")}`;
  }

  return "Proyecto de cocina diseñado por Conceptos.";
}

function buildPublicKitchenProjectSummary(entity) {
  return (entity.summary_snapshot?.sections || [])
    .map((section) => ({
      id: section.id,
      title: section.title,
      bullets: Array.isArray(section.bullets) ? section.bullets.filter(Boolean).slice(0, 4) : [],
    }))
    .filter((section) => section.title)
    .slice(0, 4);
}

function formatPublicKitchenProject(entity) {
  if (!entity) {
    return entity;
  }

  const selectedSections = (entity.selected_sections || [])
    .map((section) => ({
      id: section,
      label: publicKitchenSectionLabels[section] || section,
    }))
    .slice(0, 6);

  const gallery = [entity.mainImage, ...(entity.images || [])]
    .map(normalizePublicGalleryImage)
    .filter(Boolean);

  return {
    id: entity.id,
    name: entity.name,
    projectName: entity.name,
    excerpt: buildPublicKitchenProjectExcerpt(entity),
    description: entity.description || "",
    mainImage: normalizePublicGalleryImage(entity.mainImage),
    gallery,
    created_at: entity.created_at,
    updated_at: entity.updated_at,
    layoutLabel: buildKitchenLayoutLabel(entity.layout_configuration),
    layoutFlags: normalizeKitchenLayoutFlags(entity.layout_configuration),
    selectedSections,
    summary: buildPublicKitchenProjectSummary(entity),
    spaceDimensions: entity.space_dimensions
      ? {
          lengthM: Number(entity.space_dimensions.lengthM || 0),
          widthM: Number(entity.space_dimensions.widthM || 0),
          heightM: Number(entity.space_dimensions.heightM || 0),
        }
      : null,
  };
}

async function findPublishedKitchenProjectById(id) {
  const entity = await strapi.query("kitchen-project").findOne(
    {
      id,
      published_at_null: false,
    },
    publicGalleryPopulateFields,
  );

  return formatPublicKitchenProject(entity);
}

async function findPublishedKitchenProjects(query = {}) {
  const entities = await strapi.query("kitchen-project").find(
    {
      ...query,
      _sort: query._sort || "created_at:DESC",
      published_at_null: false,
    },
    publicGalleryPopulateFields,
  );

  return entities.map(formatPublicKitchenProject);
}

function buildQuickProjectName(projectName, client) {
  const trimmedProjectName = projectName?.trim();

  if (trimmedProjectName) {
    return trimmedProjectName;
  }

  const clientName =
    [client?.firstName, client?.lastName].filter(Boolean).join(" ").trim() ||
    client?.name?.trim() ||
    client?.username ||
    client?.email ||
    "";

  return clientName ? `Proyecto de cocina - ${clientName}` : "Proyecto de cocina";
}

function getUserPhone(user) {
  const phone = Array.isArray(user?.phones) ? user.phones[0] : null;

  if (!phone || typeof phone !== "object") {
    return "";
  }

  return phone.number || phone.phone || phone.value || "";
}

function buildKitchenProjectCode() {
  return `${KITCHEN_PROJECT_CODE_PREFIX}${Math.floor(Math.random() * 1000000)
    .toString()
    .padStart(6, "0")}`;
}

async function findKitchenProjectByCode(code) {
  return strapi.query("kitchen-project").findOne({ code });
}

async function resolveKitchenProjectCode(inputCode) {
  const normalizedInputCode = typeof inputCode === "string" ? inputCode.trim() : "";

  if (KITCHEN_PROJECT_CODE_REGEX.test(normalizedInputCode)) {
    const existingKitchenProject = await findKitchenProjectByCode(normalizedInputCode);

    if (!existingKitchenProject) {
      return normalizedInputCode;
    }

    throw new Error("Kitchen project code already exists");
  }

  for (let attempt = 0; attempt < MAX_KITCHEN_PROJECT_CODE_GENERATION_ATTEMPTS; attempt++) {
    const generatedCode = buildKitchenProjectCode();
    const existingKitchenProject = await findKitchenProjectByCode(generatedCode);

    if (!existingKitchenProject) {
      return generatedCode;
    }
  }

  throw new Error("Unable to generate a unique kitchen project code");
}

async function backfillKitchenProjectCodes() {
  const projects = await strapi.query("kitchen-project").find({}, ["id", "code"]);

  let updatedCount = 0;

  for (const project of projects) {
    if (project?.code) {
      continue;
    }

    const code = await resolveKitchenProjectCode();

    await strapi.services["kitchen-project"].update({ id: project.id }, { code });

    updatedCount++;
  }

  return { updatedCount };
}

async function getClientUserById(userId) {
  return strapi.query("user", "users-permissions").findOne({ id: userId });
}

async function getRoleClaims(user) {
  const roleId = typeof user?.role === "object" ? user?.role?.id || null : user?.role || null;

  if (!roleId) {
    return [];
  }

  const role = await strapi.query("role", "users-permissions").findOne({ id: roleId }, ["claims"]);

  return Array.isArray(role?.claims) ? role.claims : [];
}

async function hasKitchenProjectAction(user, allowedActions) {
  if (!user) {
    return false;
  }

  const claims = await getRoleClaims(user);

  return claims.some(
    (claim) =>
      claim?.module === "kitchen-projects" &&
      Array.isArray(claim?.actions) &&
      claim.actions.some((action) => allowedActions.includes(action?.name)),
  );
}

async function canCreateProjectFromAppointment(appointment, user) {
  if (!user) {
    return false;
  }

  if (Number(appointment?.requested_by_id || 0) === Number(user.id)) {
    return true;
  }

  return hasKitchenProjectAction(user, ["create", "update"]);
}

async function canManageKitchenProject(project, user) {
  if (!project || !user) {
    return false;
  }

  const projectUserId = Number(project?.user?.id || project?.user || 0);

  if (projectUserId && projectUserId === Number(user.id)) {
    return true;
  }

  return hasKitchenProjectAction(user, ["create", "update"]);
}

async function validateQuickCreatePayload(payload) {
  const parsedPayload = backofficeQuickCreateSchema.parse(payload);

  if (Object.prototype.hasOwnProperty.call(parsedPayload, "clientId")) {
    const client = await getClientUserById(parsedPayload.clientId);

    if (!client) {
      throw new Error("Selected client was not found");
    }

    return {
      mode: "registered",
      client,
      projectName: buildQuickProjectName(parsedPayload.projectName, client),
    };
  }

  const externalClient = {
    name: parsedPayload.clientName.trim(),
    email: parsedPayload.clientEmail.trim(),
    phone: parsedPayload.clientPhone.trim(),
  };

  return {
    mode: "external",
    client: externalClient,
    projectName: buildQuickProjectName(parsedPayload.projectName, externalClient),
  };
}

function sortByOrder(items = []) {
  return [...items].sort(
    (left, right) => Number(left?.sortOrder || 0) - Number(right?.sortOrder || 0),
  );
}

function getPdf(entity) {
  return entity?.Facturas?.[0] || entity?.request?.Facturas?.[0] || null;
}

function normalizeProductTypeBucket(productType) {
  if (productType === "offer" || productType === "offers") {
    return "offers";
  }

  if (productType === "new" || productType === "membership" || productType === "regular") {
    return productType;
  }

  return "regular";
}

function normalizeProductType(productType) {
  return normalizeProductTypeBucket(productType) === "offers"
    ? "offer"
    : normalizeProductTypeBucket(productType);
}

function extractProductIdFromShopCartProduct(shopCartProduct) {
  const product = shopCartProduct?.product;

  if (product && typeof product === "object") {
    return Number(product.id || 0);
  }

  return Number(product || 0);
}

function formatProjectProduct(product, constants) {
  if (!product || typeof product !== "object") {
    return null;
  }

  const { ship, airplane, ...sharedConstants } = constants;

  return {
    ...product,
    code: product.code || null,
    price: newCalculateProductPrice({
      product,
      constants: sharedConstants,
      deliveryTypePercent: ship,
    }),
    priceAirplane: newCalculateProductPrice({
      product,
      constants: sharedConstants,
      deliveryTypePercent: airplane,
    }),
    productType: normalizeProductType(product.productType),
  };
}

function formatProjectProductItem(shopCartProduct, constants) {
  const normalizedProduct = formatProjectProduct(shopCartProduct?.product, constants);

  if (!normalizedProduct) {
    return null;
  }

  return {
    id: Number(shopCartProduct.id),
    count: Number(shopCartProduct.count || 0),
    deliveryType: shopCartProduct.deliveryType || "ship",
    withAssemble: Boolean(shopCartProduct.withAssemble),
    product: normalizedProduct,
  };
}

function compareProjectProductItems(left, right) {
  const leftName = String(left?.product?.name || "");
  const rightName = String(right?.product?.name || "");
  const nameDiff = leftName.localeCompare(rightName, "es", {
    sensitivity: "base",
  });

  if (nameDiff !== 0) {
    return nameDiff;
  }

  const leftCode = String(left?.product?.code || "");
  const rightCode = String(right?.product?.code || "");
  const codeDiff = leftCode.localeCompare(rightCode, "es", {
    sensitivity: "base",
  });

  if (codeDiff !== 0) {
    return codeDiff;
  }

  return Number(left?.product?.id || 0) - Number(right?.product?.id || 0);
}

async function buildProjectProductItems(entity, constants) {
  return (entity?.shop_cart_products || [])
    .map((shopCartProduct) => formatProjectProductItem(shopCartProduct, constants))
    .filter(Boolean)
    .sort(compareProjectProductItems);
}

async function formatResponse(entity) {
  if (!entity) {
    return entity;
  }

  const constants = await getPriceCalculationConstants();

  const productItems = await buildProjectProductItems(entity, constants);

  return {
    ...entity,
    projectName: entity.name,
    client: {
      name: entity.client_name || "",
      email: entity.client_email || "",
      phone: entity.client_phone || "",
    },
    manualLaborPrice: Number(entity.manual_labor_price || 0),
    formVersion: entity.form_version || null,
    budget: Number(entity.budget || 0),
    spaceDimensions: entity.space_dimensions || null,
    layoutConfiguration: entity.layout_configuration || {
      shape: null,
      withIsland: false,
      withPeninsula: false,
      withBridge: false,
    },
    selectedSections: entity.selected_sections || [],
    wallCabinets: sortByOrder(entity.wall_cabinets || []),
    baseCabinets: sortByOrder(entity.base_cabinets || []),
    towerCabinets: sortByOrder(entity.tower_cabinets || []),
    appliances: entity.appliances || null,
    countertops: sortByOrder(entity.countertops || []),
    sinks: entity.sinks || null,
    summarySnapshot: entity.summary_snapshot || null,
    mainImage: entity.mainImage || null,
    planos: entity.planos || [],
    pdf: getPdf(entity),
    request: entity.request || null,
    Facturas: entity.Facturas || [],
    products: (entity.products || [])
      .map((product) => formatProjectProduct(product, constants))
      .filter(Boolean),
    productItems,
    appointment: null,
    requests: entity.requests || [],
  };
}

async function prepareCreateData(payload, userId) {
  return {
    code: await resolveKitchenProjectCode(payload.code),
    name: buildQuickProjectName(payload.projectName, payload.client),
    description:
      payload.summarySnapshot?.sections?.map((section) => section.title).join(" | ") ||
      payload.notes ||
      "",
    user: userId,
    client_name: payload.client.name,
    client_email: payload.client.email,
    client_phone: payload.client.phone,
    notes: payload.notes || "",
    manual_labor_price: Number(payload.manualLaborPrice || 0),
    form_version: payload.formVersion,
    origin: payload.origin,
    status: "pending_approval",
    budget: payload.budget,
    space_dimensions: payload.spaceDimensions,
    layout_configuration: payload.layoutConfiguration,
    selected_sections: payload.selectedSections,
    wall_cabinets: payload.wallCabinets,
    base_cabinets: payload.baseCabinets,
    tower_cabinets: payload.towerCabinets,
    appliances: payload.appliances,
    countertops: payload.countertops,
    sinks: payload.sinks,
    summary_snapshot: payload.summarySnapshot,
    total_price: Number(payload.summarySnapshot?.totals?.estimatedPrice || 0),
  };
}

async function prepareQuickCreateData(payload) {
  const isRegisteredClient = payload.mode === "registered";
  const clientName = isRegisteredClient
    ? [payload.client.firstName, payload.client.lastName].filter(Boolean).join(" ").trim()
    : payload.client.name.trim();

  return {
    code: await resolveKitchenProjectCode(payload.code),
    name: buildQuickProjectName(payload.projectName, payload.client),
    description: "",
    ...(isRegisteredClient ? { user: payload.client.id } : {}),
    client_name:
      clientName || payload.client.username || payload.client.email || "Cliente Conceptos",
    client_email: payload.client.email || "",
    client_phone: isRegisteredClient ? getUserPhone(payload.client) : payload.client.phone,
    notes: "",
    manual_labor_price: 0,
    form_version: "backoffice-quick-create",
    origin: "backoffice",
    status: "draft",
    budget: 0,
    space_dimensions: null,
    layout_configuration: {
      shape: null,
      withIsland: false,
      withPeninsula: false,
      withBridge: false,
    },
    selected_sections: [],
    wall_cabinets: [],
    base_cabinets: [],
    tower_cabinets: [],
    appliances: {
      kitchenWithOven: false,
      includeHood: false,
      stove: { enabled: false },
      hood: { enabled: false },
      oven: { enabled: false },
      microwave: { enabled: false },
    },
    countertops: [],
    sinks: {
      sinkOption: null,
      faucetOption: null,
      summaryLine: "",
    },
    summary_snapshot: {
      sections: [],
      totals: {
        selectedSections: 0,
        budget: 0,
        wallCabinets: 0,
        baseCabinets: 0,
        towerCabinets: 0,
        applianceFamilies: 0,
        countertops: 0,
        frontUnits: 0,
        frontsTotalPrice: 0,
        frontsOriginalTotalPrice: 0,
        sinks: 0,
        estimatedPrice: 0,
      },
      exportMeta: {
        generatedAt: new Date().toISOString(),
        catalogVersion: "backoffice-quick-create",
        locale: "es-CU",
      },
    },
    total_price: 0,
  };
}

async function prepareCreateFromAppointmentData(appointment, ownerUser) {
  const ownerName = [ownerUser?.firstName, ownerUser?.lastName].filter(Boolean).join(" ").trim();

  const projectName = appointment?.project_name?.trim() || "Proyecto de cocina";
  const clientName =
    appointment?.external_client_name?.trim() ||
    ownerName ||
    ownerUser?.username ||
    appointment?.external_client_email ||
    "Cliente Conceptos";

  return {
    code: await resolveKitchenProjectCode(appointment?.code),
    name: projectName,
    description: "",
    ...(ownerUser?.id ? { user: ownerUser.id } : {}),
    client_name: clientName,
    client_email: appointment?.external_client_email?.trim() || ownerUser?.email || "",
    client_phone: appointment?.external_client_phone?.trim() || getUserPhone(ownerUser),
    notes: "",
    manual_labor_price: 0,
    form_version: "backoffice-from-appointment",
    origin: "backoffice",
    status: "draft",
    budget: 0,
    space_dimensions: null,
    layout_configuration: {
      shape: null,
      withIsland: false,
      withPeninsula: false,
      withBridge: false,
    },
    selected_sections: [],
    wall_cabinets: [],
    base_cabinets: [],
    tower_cabinets: [],
    appliances: {
      kitchenWithOven: false,
      includeHood: false,
      stove: { enabled: false },
      hood: { enabled: false },
      oven: { enabled: false },
      microwave: { enabled: false },
    },
    countertops: [],
    sinks: {
      sinkOption: null,
      faucetOption: null,
      summaryLine: "",
    },
    summary_snapshot: {
      sections: [],
      totals: {
        selectedSections: 0,
        budget: 0,
        wallCabinets: 0,
        baseCabinets: 0,
        towerCabinets: 0,
        applianceFamilies: 0,
        countertops: 0,
        frontUnits: 0,
        frontsTotalPrice: 0,
        frontsOriginalTotalPrice: 0,
        sinks: 0,
        estimatedPrice: 0,
      },
      exportMeta: {
        generatedAt: new Date().toISOString(),
        catalogVersion: "backoffice-from-appointment",
        locale: "es-CU",
      },
    },
    total_price: 0,
  };
}

async function buildEmailData(entity) {
  const normalized = await formatResponse(entity);
  const summarySections = normalized.summarySnapshot?.sections || [];

  return {
    CustomerName: normalized.client?.name || "No especificado",
    CustomerEmail: normalized.client?.email || "No especificado",
    CustomerPhone: normalized.client?.phone || "No especificado",
    ProjectName: normalized.projectName || "Proyecto de cocina",
    ProjectId: normalized.id,
    ProjectStatus: normalized.status || "pending_approval",
    ProjectDate: normalized.created_at
      ? new Date(normalized.created_at).toLocaleDateString("es-ES")
      : "No especificado",
    SpaceDimensions: normalized.spaceDimensions
      ? `${normalized.spaceDimensions.lengthM}m x ${normalized.spaceDimensions.widthM}m x ${normalized.spaceDimensions.heightM}m`
      : "No especificado",
    Budget:
      normalized.budget != null ? `$${Number(normalized.budget).toFixed(2)}` : "No especificado",
    KitchenShape: normalized.layoutConfiguration?.shape?.label || "No especificado",
    LayoutFeatures: [
      normalized.layoutConfiguration?.withIsland ? "Con isla" : null,
      normalized.layoutConfiguration?.withPeninsula ? "Con península" : null,
      normalized.layoutConfiguration?.withBridge ? "Con puente" : null,
    ].filter(Boolean),
    SelectedSections: (normalized.selectedSections || []).join(", "),
    Notes: normalized.notes || "No especificado",
    SummarySections: summarySections.map((section) => ({
      title: section.title,
      bullets: section.bullets || [],
    })),
    Totals: Object.entries(normalized.summarySnapshot?.totals || {}).map(([label, value]) => ({
      label,
      value,
    })),
    InvoiceUrl: normalized.pdf?.url || "",
    TotalPrice:
      normalized.total_price != null
        ? `$${Number(normalized.total_price).toFixed(2)}`
        : "No especificado",
  };
}

module.exports = {
  getPopulateFields() {
    return populateFields;
  },

  getPublicGalleryPopulateFields() {
    return publicGalleryPopulateFields;
  },

  validateSubmission(payload) {
    return kitchenProjectSubmissionSchema.parse(payload);
  },

  async validateQuickCreatePayload(payload) {
    return validateQuickCreatePayload(payload);
  },

  prepareCreateData,

  prepareQuickCreateData,

  resolveKitchenProjectCode,

  backfillKitchenProjectCodes,

  formatResponse,

  async formatResponseWithAppointment(entity) {
    if (!entity) {
      return entity;
    }

    const normalized = await formatResponse(entity);
    normalized.appointment = await strapi.services["kitchen-appointment"].findByProjectId(
      entity.id,
    );

    return normalized;
  },

  async formatManyWithAppointments(entities = []) {
    return Promise.all(entities.map((entity) => this.formatResponseWithAppointment(entity)));
  },

  buildEmailData,

  async findPublicGallery(query = {}) {
    return findPublishedKitchenProjects(query);
  },

  async findPublicGalleryById(id) {
    return findPublishedKitchenProjectById(id);
  },

  async getOwnedProject(projectId, userId, populate = populateFields) {
    return await strapi.services["kitchen-project"].findOne(
      { id: projectId, user: userId },
      populate,
    );
  },

  async getManageableProject(projectId, user, populate = populateFields) {
    const project = await strapi.services["kitchen-project"].findOne({ id: projectId }, populate);

    if (!(await canManageKitchenProject(project, user))) {
      return null;
    }

    return project;
  },

  async ensureProjectProduct(projectId, productId) {
    const project = await strapi.services["kitchen-project"].findOne({ id: projectId }, [
      "products",
    ]);

    if (!project) {
      throw new Error("Kitchen project not found");
    }

    const currentProductIds = project.products?.map((product) => product.id) || [];
    const normalizedProductId = Number(productId);

    if (!currentProductIds.includes(normalizedProductId)) {
      await strapi.services["kitchen-project"].update(
        { id: projectId },
        { products: [...currentProductIds, normalizedProductId] },
      );
    }
  },

  async addProductToProject({
    projectId,
    productId,
    user,
    count = 1,
    deliveryType = "ship",
    withAssemble = false,
  }) {
    const project = await this.getManageableProject(projectId, user, [
      "products",
      "shop_cart_products",
    ]);

    if (!project) {
      throw new Error("Kitchen project not found");
    }

    const product = await strapi.services.product.findOne({ id: productId });
    if (!product) {
      throw new Error("Product not found");
    }

    await this.ensureProjectProduct(projectId, productId);

    const shopCart = await strapi.services["shop-cart"].getShopCartFromUser(user);

    await strapi.services["shop-cart-product"].updateShopCartProduct(
      shopCart,
      productId,
      count,
      false,
      deliveryType,
      withAssemble,
      projectId,
    );

    await this.calculateTotal(projectId);

    return await this.getManageableProject(projectId, user);
  },

  async assignRequests(projectId, requestIds = []) {
    const project = await strapi.services["kitchen-project"].findOne({ id: projectId }, [
      "requests",
      "request",
    ]);

    if (!project) {
      throw new Error("Kitchen project not found");
    }

    const currentIds = project.requests?.map((request) => request.id) || [];
    const mergedRequestIds = [...new Set([...currentIds, ...requestIds])];

    await strapi.services["kitchen-project"].update(
      { id: projectId },
      {
        requests: mergedRequestIds,
        request: mergedRequestIds[0] || null,
      },
    );
  },

  async createRequestFromProject(projectId, user, payload, originUrl) {
    const project = await this.getOwnedProject(projectId, user.id, [
      "shop_cart_products",
      "shop_cart_products.product",
      "shop_cart_products.product.offers",
      "shop_cart_products.product.mainImage",
    ]);

    if (!project) {
      throw new Error("Kitchen project not found");
    }

    const projectCartProducts = project.shop_cart_products || [];

    if (!projectCartProducts.length) {
      throw new Error("Kitchen project has no products in cart");
    }

    const requests = await strapi.services.request.createRequestsFromShopCartProducts({
      shopCartProducts: projectCartProducts,
      client: user,
      creator: user,
      paymentType: payload.paymentType,
      firstName: payload.firstName,
      lastName: payload.lastName,
      email: payload.email,
      phone: payload.phone,
      address: payload.address,
      originUrl,
      observations: payload.observations,
      kitchenProjectId: Number(projectId),
    });

    await this.assignRequests(
      projectId,
      requests.map((request) => request.id),
    );

    await Promise.all(
      projectCartProducts.map((shopCartProduct) =>
        strapi.services["shop-cart-product"].delete({
          id: shopCartProduct.id,
        }),
      ),
    );

    return requests;
  },

  async createFromAppointment(appointmentId, user) {
    const normalizedAppointmentId = Number(appointmentId);

    if (!normalizedAppointmentId) {
      throw new Error("Kitchen appointment not found");
    }

    const appointment = await strapi
      .query("kitchen-appointment")
      .findOne({ id: normalizedAppointmentId }, ["kitchen_project"]);

    if (!appointment) {
      throw new Error("Kitchen appointment not found");
    }

    if (appointment.kitchen_project) {
      throw new Error("This appointment already has a kitchen project");
    }

    if (!(await canCreateProjectFromAppointment(appointment, user))) {
      throw new Error("You cannot create a project from this appointment");
    }

    const ownerUser = appointment.requested_by_id
      ? await getClientUserById(appointment.requested_by_id)
      : null;

    const createdProject = await strapi.services["kitchen-project"].create(
      prepareCreateFromAppointmentData(appointment, ownerUser),
    );

    await strapi
      .query("kitchen-appointment")
      .update({ id: appointment.id }, { kitchen_project: createdProject.id });

    const populatedProject = await strapi.services["kitchen-project"].findOne(
      { id: createdProject.id },
      populateFields,
    );

    return this.formatResponseWithAppointment(populatedProject);
  },

  /**
   * Calcular el precio total del proyecto basándose en los productos
   * @param {number} projectId - ID del proyecto de cocina
   * @returns {Promise<number>} - Precio total calculado
   */
  async calculateTotal(projectId) {
    const project = await strapi.services["kitchen-project"].findOne({ id: projectId }, [
      "shop_cart_products",
      "shop_cart_products.product",
      "shop_cart_products.product.offers",
    ]);

    if (!project) {
      throw new Error("Kitchen project not found");
    }

    const projectCartProducts = project.shop_cart_products || [];
    const productIds = [
      ...new Set(
        projectCartProducts
          .map((shopCartProduct) => extractProductIdFromShopCartProduct(shopCartProduct))
          .filter(Boolean),
      ),
    ];

    if (!projectCartProducts.length) {
      await strapi.services["kitchen-project"].update(
        { id: projectId },
        { total_price: 0, products: [] },
      );
      return 0;
    }

    const totalPrice = projectCartProducts.reduce((total, shopCartProduct) => {
      const productPrice = Number(shopCartProduct?.product?.price || 0);
      const count = Number(shopCartProduct?.count || 0);

      return total + productPrice * count;
    }, 0);

    await strapi.services["kitchen-project"].update(
      { id: projectId },
      { total_price: totalPrice, products: productIds },
    );

    return totalPrice;
  },

  /**
   * Obtener proyectos de un usuario específico
   * @param {number} userId - ID del usuario
   * @returns {Promise<Array>} - Lista de proyectos del usuario
   */
  async findUserProjects(userId) {
    return await strapi.services["kitchen-project"].find({ user: userId }, [
      "products",
      "products.mainImage",
      "images",
      "planos",
    ]);
  },

  /**
   * Obtener estadísticas del proyecto
   * @param {number} projectId - ID del proyecto
   * @returns {Promise<Object>} - Estadísticas del proyecto
   */
  async getProjectStatistics(projectId) {
    const project = await strapi.services["kitchen-project"].findOne({ id: projectId }, [
      "products",
    ]);

    if (!project) {
      throw new Error("Project not found");
    }

    return {
      totalProducts: project.products?.length || 0,
      totalPrice: project.total_price || 0,
      averageProductPrice:
        project.products?.length > 0 ? project.total_price / project.products.length : 0,
      status: project.status,
    };
  },

  /**
   * Obtener productos del proyecto clasificados por tipo
   * @param {number} projectId - ID del proyecto
   * @returns {Promise<Object>} - Productos agrupados por tipo
   */
  async getProductsByType(projectId) {
    const project = await strapi.services["kitchen-project"].findOne({ id: projectId }, [
      "products",
      "products.mainImage",
      "products.offers",
    ]);

    if (!project || !project.products) {
      return {
        offers: [],
        new: [],
        membership: [],
        regular: [],
      };
    }

    const grouped = {
      offers: [],
      new: [],
      membership: [],
      regular: [],
    };

    if (project.products?.length) {
      await applyCalculateProductsPrice(project.products, ctx);
    }

    project.products.forEach((product) => {
      const type = normalizeProductTypeBucket(product.productType);
      grouped[type].push(product);
    });

    return grouped;
  },

  /**
   * Filtrar productos del proyecto por tipo específico
   * @param {number} projectId - ID del proyecto
   * @param {string} productType - Tipo de producto ('offer'/'offers', 'new', 'membership', 'regular')
   * @returns {Promise<Array>} - Lista de productos del tipo especificado
   */
  async getProductsBySpecificType(projectId, productType) {
    const grouped = await this.getProductsByType(projectId);
    return grouped[normalizeProductTypeBucket(productType)] || [];
  },
};
