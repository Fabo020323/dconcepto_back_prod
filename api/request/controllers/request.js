"use strict";
const fs = require("fs");
const Handlebars = require("handlebars");
const { sendEmail } = require("../../../services/send-email-service");
const { getCurrentDate } = require("../../../services/get-current-date");
const { enrichRequestWithPrices } = require("../../../services/calculate-request-price");
const { applyCalculateProductsPrice } = require("../../../services/new-calculate-product-price");

const requestDetailPopulateFields = [
  "products",
  "client",
  "creator",
  "products.product",
  "products.product.mainImage",
  "kitchen_project",
  "kitchen_project.mainImage",
  "Facturas",
];

module.exports = {
  findOne: async (ctx) => {
    const { id } = ctx.params;
    const entity = await strapi.services.request.findOne({ id }, requestDetailPopulateFields);

    if (!entity) {
      return ctx.notFound("request not found");
    }

    await applyCalculateProductsPrice(
      entity.products.map((p) => p.product),
      ctx,
    );

    enrichRequestWithPrices(entity);

    return ctx.send(entity);
  },

  create: async (ctx) => {
    const { paymentType, firstName, lastName, email, phone, address } = ctx.request.body;

    const client = ctx.state.user;
    if (!client) return ctx.unauthorized();

    const products = await strapi.services["shop-cart-product"].find({
      shopCart: client.shopCart,
        _limit: -1
    });

    const requestProducts = await strapi.services.request.getRequestProducts(products, client);

    await requestProducts.forEach(async (product) => {
      const actProduct = await strapi.services.product.findOne({
        id: product.id,
      });
      await strapi.services.request.updateSalesCountOfProducts(product.id, {
        salesCount: actProduct.salesCount + product.count,
      });
    });

    let checkoutSession = undefined;
    if (paymentType === "card") {
      const originUrl = ctx.request.headers.origin || "https://dconceptos.com";

      const { id } = await strapi.services.request.createStripeCheckout(
        originUrl,
        client,
        requestProducts,
      );
      checkoutSession = id;
    }

    const { availableProducts, backorderProducts } =
      strapi.services.request.splitByStock(requestProducts);

    const requests = [];
    if (availableProducts.length) {
      const createdAvailableProducts =
        await strapi.services.request.createRequestProducts(availableProducts);
      const { id } = await strapi.services.request.create({
        date: getCurrentDate(),
        products: createdAvailableProducts,
        client,
        factures: [],
        paymentType,
        firstName,
        lastName,
        email,
        phone,
        address,
        membershipDiscount: calculateMembershipDiscount(availableProducts),
        bagsExtra: 0,
        logisticExtra: 0,
        securityExtra: 0,
        transportExtra: 0,
        taxesExtra: 0,
        status: "awaiting_payment",
        checkoutSession,
      });
      const request = await strapi.services.request.findOne({ id }, [
        ...requestDetailPopulateFields,
      ]);
      requests.push(request);
    }
    if (backorderProducts.length) {
      const createdBackorderProducts =
        await strapi.services.request.createRequestProducts(backorderProducts);
      const { id } = await strapi.services.request.create({
        date: getCurrentDate(),
        products: createdBackorderProducts,
        client,
        factures: [],
        paymentType,
        firstName,
        lastName,
        email,
        phone,
        address,
        membershipDiscount: calculateMembershipDiscount(backorderProducts),
        bagsExtra: 0,
        logisticExtra: 0,
        securityExtra: 0,
        transportExtra: 0,
        taxesExtra: 0,
        status: "awaiting_payment",
        checkoutSession,
      });
      const request = await strapi.services.request.findOne({ id }, [
        ...requestDetailPopulateFields,
      ]);
      requests.push(request);
    }

    for (const req of requests) {
      const products = req.products?.map((p) => p.product).filter(Boolean);
      if (products?.length) {
        await applyCalculateProductsPrice(products, ctx);
      }
    }

    requests.forEach(enrichRequestWithPrices);

    await strapi.services["shop-cart"].cleanShopCart(ctx.state.user);

    return ctx.send(requests);
  },
  createStandalone: async (ctx) => {
    const { paymentType, firstName, lastName, email, phone, address, observations } =
      ctx.request.body;

    const client = ctx.state.user;
    if (!client) return ctx.unauthorized();

    const shopCartProducts = await strapi.services["shop-cart-product"].find(
      {
        shopCart: client.shopCart,
        _limit: -1,
      },
      ["product", "product.offers", "product.mainImage", "kitchen_project"],
    );


    const standaloneProducts = shopCartProducts.filter(
      (shopCartProduct) => !shopCartProduct.kitchen_project,
    );

    if (!standaloneProducts.length) {
      return ctx.badRequest("No standalone products found in cart");
    }

    const originUrl = ctx.request.headers.origin || "https://dconceptos.com";
    const requests = await strapi.services.request.createRequestsFromShopCartProducts({
      shopCartProducts: standaloneProducts,
      client,
      creator: client,
      paymentType,
      firstName,
      lastName,
      email,
      phone,
      address,
      originUrl,
      observations,
    });

    await Promise.all(
      standaloneProducts.map((shopCartProduct) =>
        strapi.services["shop-cart-product"].delete({
          id: shopCartProduct.id,
        }),
      ),
    );

    for (const req of requests) {
      const products = req.products?.map((p) => p.product).filter(Boolean);
      if (products?.length) {
        await applyCalculateProductsPrice(products, ctx);
      }
    }

    requests.forEach(enrichRequestWithPrices);

    return ctx.send(requests);
  },
  createManual: async (ctx) => {
    try {
      if (!ctx.request.body.products || !Array.isArray(ctx.request.body.products)) {
        return ctx.badRequest("'products' is required and must be an array");
      }

      const creator = ctx.state.user;
      if (!creator) {
        return ctx.unauthorized("You must be logged in to create a manual request");
      }

      const {
        paymentType,
        firstName,
        lastName,
        email,
        phone,
        address,
        userId,
        products: inputProducts,
        observations,
      } = ctx.request.body;

      let client = null;
      if (userId) {
        try {
          const userIdNumber = Number(userId);

          if (isNaN(userIdNumber)) {
            return ctx.badRequest("userId must be a valid number");
          }
          client = await strapi.plugins["users-permissions"].services.user.getUser(userId, true);
          if (!client) {
            return ctx.badRequest(`User with ID ${userId} not found`);
          }
        } catch (error) {
          console.error("Error fetching user:", error);
          return ctx.badRequest("Invalid user ID");
        }
      }

      const requestProductsInput = [];
      for (const item of inputProducts) {
        if (!item.id || !item.count) {
          return ctx.badRequest("Invalid product structure. Must have {id, count}");
        }

        const product = await strapi.services.product.findOne({
          id: item.id,
        });

        if (!product) {
          return ctx.badRequest(`Product with ID ${item.id} not found`);
        }

        requestProductsInput.push({
          product: { id: product.id },
          count: item.count,
          deliveryType: item.deliveryType,
          withAssemble: item.withAssemble,
          assembleTaxe: item.assembleTaxe ?? product.assembleTaxe ?? 0,
        });
      }

      const requestProducts = await strapi.services.request.getRequestProducts(
        requestProductsInput,
        client,
      );

      for (const rp of requestProducts) {
        await strapi.services.product.update(
          { id: rp.id },
          { salesCount: rp.product.salesCount + rp.count },
        );
      }

      let checkoutSession = undefined;
      if (paymentType === "card") {
        const originUrl = ctx.request.headers.origin || "https://dconceptos.com";
        const { id } = await strapi.services.request.createStripeCheckout(
          originUrl,
          client || { email, firstName, lastName },
          requestProducts,
        );
        checkoutSession = id;
      }

      const { availableProducts, backorderProducts } =
        strapi.services.request.splitByStock(requestProducts);

      const requests = [];

      const createRequest = async (productsGroup, isBackorder = false) => {
        const createdProductsGroup =
          await strapi.services.request.createRequestProducts(productsGroup);

        return await strapi.services.request.create({
          date: getCurrentDate(),
          products: createdProductsGroup.map((p) => p.id),
          client: client ? client.id : null,
          creator: creator.id,
          paymentType,
          firstName,
          lastName,
          email,
          phone,
          address,
          membershipDiscount: calculateMembershipDiscount(productsGroup),
          bagsExtra: 0,
          logisticExtra: 0,
          securityExtra: 0,
          transportExtra: 0,
          taxesExtra: 0,
          status: isBackorder ? "under_review" : "awaiting_payment",
          checkoutSession,
          observations,
        });
      };

      if (availableProducts.length > 0) {
        const request = await createRequest(availableProducts);
        const populatedRequest = await strapi.services.request.findOne(
          { id: request.id },
          requestDetailPopulateFields,
        );
        requests.push(populatedRequest);
      }

      if (backorderProducts.length > 0) {
        const request = await createRequest(backorderProducts, true);
        const populatedRequest = await strapi.services.request.findOne(
          { id: request.id },
          requestDetailPopulateFields,
        );
        requests.push(populatedRequest);
      }

      for (const req of requests) {
        const products = req.products?.map((p) => p.product).filter(Boolean);
        if (products?.length) {
          await applyCalculateProductsPrice(products, ctx);
        }
      }

      requests.forEach(enrichRequestWithPrices);

      return ctx.send(requests);
    } catch (error) {
      console.error("Error in createManual:", error);
      return ctx.internalServerError(error.message);
    }
  },
  confirm: async (ctx) => {
    const { checkoutSession } = ctx.request.body;

    const request = await strapi.services.request.findOne({ checkoutSession }, [
      "Facture",
      "products",
      "products.product",
    ]);
    enrichRequestWithPrices(request);
    await ctx.send(await strapi.services.request.confirm(checkoutSession));

    const requestAfter = await strapi.services.request.findOne({ checkoutSession }, [
      "Facture",
      "products",
      "products.product",
    ]);
    enrichRequestWithPrices(requestAfter);

    // comienza el proceso de enviar email
    const templateSource = fs.readFileSync(
      "./extensions/users-permissions/email_templates/OrderPaidTemplate.html",
      "utf8",
    );

    if (request.status === "awaiting_payment" && requestAfter.status === "paid") {
      const template = Handlebars.compile(templateSource);
      const data = {
        ClientName:
          request.firstName && request.lastName
            ? `${request.firstName} ${request.lastName}`
            : "No especificado",
        OrderNumber: request.id ? `Pedido-${request.id}` : "No especificado",

        OrderCreationDate: request.created_at
          ? request.created_at.toLocaleDateString()
          : "No especificado",
        OrderTotal: request.finalPrice ? request.finalPrice : "No especificado",
        FactureUrl:
          request.Facture && request.Facture.url ? request.Facture.url : "No especificado",
      };

      const htmlContent = template(data);
      try {
        await sendEmail(
          process.env.EMAIL_USER,
          request.email,
          "Confirmación de pago en Conceptos",
          htmlContent,
        );
      } catch (error) {
        return {
          message: "Error sended the email",
          statusCode: 400,
          erorr: error,
        };
      }
      // termina el proceso de enviar email
    }

    return ctx.send(true);
  },
  getCheckoutSession: async (ctx) => {
    const { id } = ctx.params;
    const request = await strapi.services.request.findOne({ id }, [
      "products",
      "products.product",
      "cards",
      "creator",
      "client",
    ]);
    if (request === null) {
      throw Error("request not found", 404);
    }
    if (request.paymentType !== "card") {
      throw Error("payment type is not card", 404);
    }
    if (request.client.id !== ctx.state.user.id) {
      throw Error("Unauthorized access to request", 403);
    }

    let checkoutSession = request.checkoutSession;
    const valid = await strapi.services.request.checkNotExpiderStripeSession(checkoutSession);

    if (!valid) {
      const extra =
        request.bagsExtra +
        request.logisticExtra +
        request.securityExtra +
        request.transportExtra +
        request.taxesExtra;
      const originUrl = ctx.request.headers.origin || "https://dconceptos.com";

      const products = request.products.map((product) => ({
        count: product.count,
        price: product.price,
        product: product.product,
      }));
      const cards =
        request.cards.map((card) => ({
          count: card.count,
          card: card,
        })) || [];
      const { id } = await strapi.services.request.createStripeCheckout(
        originUrl,
        request.client,
        products,
        cards,
        extra,
      );
      checkoutSession = id;
    }
    await strapi.services.request.update({ id }, { checkoutSession });

    return checkoutSession;
  },
  sendRequestFacture: async (ctx) => {
    const { prefactureId, requestId, factureId } = ctx.request.body;

    const existingRequest = await strapi.services.request.findOne({
      id: requestId,
    });

    if (existingRequest.Facture || existingRequest.PrefactureFile) {
      return ctx.send({
        status: 200,
        message: "La factura ya fue enviada anteriormente",
        alreadySent: true,
      });
    }

    const templateSource = fs.readFileSync(
      "./extensions/users-permissions/email_templates/OrderCreatedTemplatePdf.html",
      "utf8",
    );
    const request = await strapi.services.request.findOne({ id: requestId }, [
      "products",
      "products.product",
      "Facturas",
    ]);
    enrichRequestWithPrices(request);

    const template = Handlebars.compile(templateSource);
    const data = {
      ClientName:
        request.firstName && request.lastName
          ? `${request.firstName} ${request.lastName}`
          : "No especificado",
      OrderNumber: request.id ? `Pedido-${request.id}` : "No especificado",
      OrderCreationDate: request.created_at
        ? request.created_at.toLocaleDateString()
        : "No especificado",
      OrderTotal: request.finalPrice ? request.finalPrice : "No especificado",
      ProductTotal: request.subtotal ? request.subtotal : "No especificado",
      ProductList: request.products
        ? request.products.map((prod) => ({
            count: prod.count,
            price: prod.price * prod.count,
            unitPrice: prod.price,
            name: prod.product.name,
          }))
        : [],
      FactureUrl: request.Facturas[0].url,
    };

    const htmlContent = template(data);
    try {
      await strapi.services.request.update(
        { id: requestId },
        {
          Facture: factureId,
          PrefactureFile: prefactureId,
          emailSent: true,
          emailSentAt: new Date(),
        },
      );

      await sendEmail(
        process.env.EMAIL_USER,
        request.email,
        "Confirmación de pedido en Conceptos",
        htmlContent,
      );
      return ctx.send({ status: 200, message: "Email sent successfully" });
    } catch (error) {
      await strapi.services.request.update(
        { id: requestId },
        {
          Facture: null,
          PrefactureFile: null,
          emailSent: false,
        },
      );

      return {
        message: "Error sended the email",
        statusCode: 400,
        erorr: error.message,
      };
    }
  },
};

function calculateMembershipDiscount(products) {
  return products.reduce(
    (total, product) =>
      total + Number(product.membershipDiscountUnitAmount || 0) * Number(product.count || 0),
    0,
  );
}
