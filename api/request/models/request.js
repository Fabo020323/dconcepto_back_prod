"use strict"
const { sendEmail } = require("../../../services/send-email-service")
const {
    enrichRequestWithPrices,
} = require("../../../services/calculate-request-price")
const fs = require("fs")
const Handlebars = require("handlebars")

module.exports = {
    lifecycles: {
        async beforeUpdate(params, data) {
            if (params.id !== null && params.id !== undefined) {
                const request = await strapi.services.request.findOne(
                    {
                        id: params.id,
                    },
                    ["Facture", "products", "products.product"],
                )
                enrichRequestWithPrices(request)

                if (request.status === "unpaid" && data.status === "paid") {
                    // comienza el proceso de enviar email
                    const templateSource = fs.readFileSync(
                        "./extensions/users-permissions/email_templates/OrderPaidTemplate.html",
                        "utf8",
                    )

                    const template = Handlebars.compile(templateSource)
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
                        FactureUrl:
                            request.Facture && request.Facture.url
                                ? request.Facture.url
                                : "No especificado",
                    }

                    const htmlContent = template(data)
                    try {
                        await sendEmail(
                            process.env.EMAIL_USER,
                            request.email,
                            "Confirmación de pago en Conceptos",
                            htmlContent,
                        )
                    } catch (error) {
                        return {
                            message: "Error sended the email",
                            statusCode: 400,
                            erorr: error,
                        }
                    }
                    // termina el proceso de enviar email
                }
            }
        },
    },
}
