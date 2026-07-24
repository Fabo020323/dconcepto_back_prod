"use strict"

const {
    calculateProductPrice,
} = require("../../../services/calculate-offer-price")
const {
    enrichRequestWithPrices,
} = require("../../../services/calculate-request-price")
const { getCurrentDate } = require("../../../services/get-current-date")
const membershipPricing = require("../../../services/membership-pricing")
const fs = require("fs")
const Handlebars = require("handlebars")
const { sendEmail } = require("../../../services/send-email-service")

let stripe
const requestPopulateFields = [
    "products",
    "products.product",
    "client",
    "creator",
    "products.product.mainImage",
    "kitchen_project",
    "kitchen_project.mainImage",
]

module.exports = {
    getRequestProducts: async (products, user) => {
        const discount = await membershipPricing.getUserMembershipDiscount(user)
        const requestProducts = []
        for (let i = 0; i < products.length; i++) {
            const product = products[i]
            const persistedProduct = await strapi.services.product.findOne(
                {
                    id: product.product.id,
                },
                ["offers"],
            )

            const productWithMembershipPricing =
                membershipPricing.decorateProduct(persistedProduct, discount)

            const price = getProductBasePrice(
                productWithMembershipPricing,
                product.deliveryType,
            )
            const originalPrice = getProductBasePrice(
                persistedProduct,
                product.deliveryType,
            )

            if (product.withAssemble) {
                const priceWithAssembleTaxe = price + product.assembleTaxe
                const originalPriceWithAssembleTaxe =
                    originalPrice + product.assembleTaxe

                const calculatedPrice = calculateProductPrice({
                    offers: persistedProduct.offers,
                    priceWithAssembleTaxe,
                })
                const calculatedOriginalPrice = calculateProductPrice({
                    offers: persistedProduct.offers,
                    priceWithAssembleTaxe: originalPriceWithAssembleTaxe,
                })

                requestProducts.push({
                    count: product.count,
                    deliveryType: product.deliveryType,
                    price: calculatedPrice,
                    membershipDiscountUnitAmount: Math.max(
                        0,
                        calculatedOriginalPrice - calculatedPrice,
                    ),
                    product: productWithMembershipPricing,
                })
            } else {
                const calculatedPrice = calculateProductPrice({
                    offers: persistedProduct.offers,
                    price,
                })
                const calculatedOriginalPrice = calculateProductPrice({
                    offers: persistedProduct.offers,
                    price: originalPrice,
                })

                requestProducts.push({
                    count: product.count,
                    deliveryType: product.deliveryType,
                    price: calculatedPrice,
                    membershipDiscountUnitAmount: Math.max(
                        0,
                        calculatedOriginalPrice - calculatedPrice,
                    ),
                    product: productWithMembershipPricing,
                })
            }
        }
        return requestProducts
    },
    updateSalesCountOfProducts: async (id, data) =>
        strapi.services.product.update({ id }, data),
    createRequestProducts: async (products) => {
        const requestProducts = []
        for (let i = 0; i < products.length; i++) {
            const requestProduct = await strapi.services[
                "request-product"
            ].create(
                {
                    count: products[i].count,
                    deliveryType: products[i].deliveryType,
                    price: products[i].price,
                    product: products[i].product.id,
                },
                ["product"],
            )
            requestProducts.push(requestProduct)
        }
        return requestProducts
    },
    createStripeCheckout: async (originUrl, client, requestProducts) => {
        const fromDecimalToInt = (number) => {
            return parseInt(number * 100)
        }

        const getProductLineItems = () => {
            return requestProducts.map(
                ({ count, price, product: { name } }) => ({
                    price_data: {
                        currency: "usd",
                        product_data: {
                            name,
                        },
                        unit_amount: fromDecimalToInt(price),
                    },
                    quantity: count,
                }),
            )
        }

        if (!stripe) {
            stripe = require("stripe")(process.env.STRIPE_SK)
        }

        return await stripe.checkout.sessions.create({
            success_url: `${originUrl}/buy-success?sessionId={CHECKOUT_SESSION_ID}`,
            cancel_url: `${originUrl}`,
            payment_method_types: ["card"],
            line_items: getProductLineItems(),
            mode: "payment",
            customer_email: client.email,
        })
    },
    confirm: async (checkoutSession) => {
        if (!stripe) {
            stripe = require("stripe")(process.env.STRIPE_SK)
        }

        const session = await stripe.checkout.sessions.retrieve(checkoutSession)
        if (session.payment_status === "paid") {
            return await strapi.services.request.update(
                {
                    checkoutSession,
                },
                {
                    status: "paid",
                },
            )
        }
    },
    checkNotExpiderStripeSession: async (sessionId) => {
        let valid = true
        try {
            const session = await stripe.checkout.sessions.retrieve(sessionId)
            if (!session || session.status === "expired") {
                valid = false
            }
        } catch {
            valid = false
        }
        return valid
    },
    async sendSupportEmail(request) {
        enrichRequestWithPrices(request)
        const emailData = await strapi.services.email.find()
        const supportEmail = emailData.support
        if (!supportEmail) return

        const template = fs.readFileSync(
            "./extensions/users-permissions/email_templates/facture.html",
            "utf8",
        )

        const compiledTemplate = Handlebars.compile(template)

        const data = {
            ClientName:
                request.firstName && request.lastName
                    ? `${request.firstName} ${request.lastName}`
                    : "No especificado",
            OrderNumber: request.id
                ? `Pedido-${request.id}`
                : "No especificado",
            OrderCreationDate: request.created_at
                ? request.created_at.toLocaleDateString()
                : "No especificado",
            OrderTotal: request.finalPrice
                ? request.finalPrice
                : "No especificado",
            ProductTotal: request.subtotal
                ? request.subtotal
                : "No especificado",
            Transport: request.transportExtra
                ? request.transportExtra
                : "No especificado",
            Logistic: request.logisticExtra
                ? request.logisticExtra
                : "No especificado",
            Taxes: request.taxesExtra ? request.taxesExtra : "No especificado",
            ProductList:
                request.products && request.products.length
                    ? request.products.map((prod) => ({
                          count: prod.count,
                          price: prod.product.price * prod.count,
                          name: prod.product.name,
                      }))
                    : "No especificado",
        }

        const html = compiledTemplate(data)

        try {
            await sendEmail(
                process.env.EMAIL_USER,
                supportEmail,
                "Pago en Conceptos",
                html,
            )
        } catch (error) {
            return {
                message: "Error sended the email",
                statusCode: 400,
                erorr: error,
            }
        }
    },
    splitByStock(products) {
        const result = {
            availableProducts: [],
            backorderProducts: [],
        }

        for (const requestProduct of products) {
            const { product } = requestProduct
            if (product.inStoreCount < requestProduct.count) {
                result.backorderProducts.push(requestProduct)
            } else {
                result.availableProducts.push(requestProduct)
            }
        }

        return result
    },
    async createRequestsFromShopCartProducts({
        shopCartProducts,
        client,
        creator,
        paymentType,
        firstName,
        lastName,
        email,
        phone,
        address,
        originUrl,
        observations,
        kitchenProjectId = null,
    }) {
        if (!Array.isArray(shopCartProducts) || shopCartProducts.length === 0) {
            return []
        }

        const requestProducts = await this.getRequestProducts(
            shopCartProducts,
            client,
        )

        for (const requestProduct of requestProducts) {
            await strapi.services.product.update(
                { id: requestProduct.product.id },
                {
                    salesCount:
                        Number(requestProduct.product.salesCount || 0) +
                        Number(requestProduct.count || 0),
                },
            )
        }

        let checkoutSession
        if (paymentType === "card") {
            const checkout = await this.createStripeCheckout(
                originUrl || "https://dconceptos.com",
                client || { email, firstName, lastName },
                requestProducts,
            )
            checkoutSession = checkout.id
        }

        const { availableProducts, backorderProducts } =
            this.splitByStock(requestProducts)

        const requests = []
        const createSingleRequest = async (
            productsGroup,
            isBackorder = false,
        ) => {
            if (!productsGroup.length) {
                return
            }

            const createdProductsGroup = await this.createRequestProducts(
                productsGroup,
            )

            const createdRequest = await strapi.services.request.create({
                date: getCurrentDate(),
                products: createdProductsGroup.map((product) => product.id),
                client: client ? client.id : null,
                creator: creator ? creator.id : null,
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
                kitchen_project: kitchenProjectId,
            })

            const populatedRequest =
                await strapi.services.request.findOne(
                    { id: createdRequest.id },
                    requestPopulateFields,
                )
            enrichRequestWithPrices(populatedRequest)
            requests.push(populatedRequest)
        }

        await createSingleRequest(availableProducts)
        await createSingleRequest(backorderProducts, true)

        return requests
    },
}

function calculateMembershipDiscount(products) {
    return products.reduce(
        (total, product) =>
            total +
            Number(product.membershipDiscountUnitAmount || 0) *
                Number(product.count || 0),
        0,
    )
}

function getProductBasePrice(product, deliveryType) {
    const shipPrice = Number(product.price) || 0
    const airplanePrice = Number(product.priceAirplane)

    if (deliveryType === "airplane") {
        return Number.isFinite(airplanePrice) ? airplanePrice : shipPrice
    }

    return shipPrice
}
