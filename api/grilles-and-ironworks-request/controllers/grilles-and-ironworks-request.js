"use strict"

const fs = require("fs")
const { sendEmail } = require("../../../services/send-email-service")
const Handlebars = require("handlebars")

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-controllers)
 * to customize this controller
 */

module.exports = {
    find: async (ctx) => {
        let requests
        if (ctx.query._q)
            requests = await strapi.services[
                "grilles-and-ironworks-request"
            ].search(ctx.query, [
                "grilles_project",
                "grilles_project.user",
                "Facturas",
            ])
        else
            requests = await strapi.services[
                "grilles-and-ironworks-request"
            ].find(ctx.query, [
                "grilles_project",
                "grilles_project.user",
                "Facturas",
            ])
        return ctx.send(requests)
    },
    findOne: async (ctx) => {
        const { id } = ctx.params
        const entity = await strapi.services[
            "grilles-and-ironworks-request"
        ].findOne({ id })
        const project = await strapi.services[
            "grilles-and-ironworks-project"
        ].findOne({ id: entity.grilles_project.id }, [
            "user",
            "grilles_project_items.dimensions",
            "grilles_project_items.grilles_component",
        ])
        entity.grilles_project = project
        return ctx.send(entity)
    },
    async create(ctx) {
        const { user } = ctx.state
        const { grilles_project } = ctx.request.body
        grilles_project.user = user.id
        const { squareMeterPrice, motorizedPrice } =
            await strapi.services["grilles-page"].find()

        const barPerfilItems =
            await strapi.services["grilles-and-ironworks-bar-perfil"].find()

        function calculatePrice(item) {
            const barPerfil = barPerfilItems.find((barPerfil) =>
                barPerfil.grilles_components?.some(
                    (component) => component.id === item.grilles_component.id,
                ),
            )
            const component = barPerfil.grilles_components.find(
                (component) => component.id === item.grilles_component.id,
            )

            const motorized = item.motorized ? motorizedPrice : 0
            return (
                item.modules *
                    item.dimensions.height *
                    item.dimensions.width *
                    squareMeterPrice +
                Number(component.price) +
                Number(barPerfil.price) +
                motorized
            )
        }

        const price =
            grilles_project.grilles_project_items?.reduce(
                (prev, curr) => prev + calculatePrice(curr),
                0,
            ) ?? 0

        try {
            const project =
                await strapi.services["grilles-and-ironworks-project"].create(
                    grilles_project,
                )

            const request = await strapi.services[
                "grilles-and-ironworks-request"
            ].create({
                grilles_project: project,
                total: price,
            })
            ctx.send(request)
        } catch (error) {
            ctx.throw(500, error)
        }
    },
    async sendFacture(ctx) {
        const { user } = ctx.state
        const { id } = ctx.params

        const requestData = await strapi.services[
            "grilles-and-ironworks-request"
        ].findOne({ id }, [
            "Facturas",
            "grilles_project",
            "grilles_project.grilles_project_items.dimensions",
            "grilles_project.grilles_project_items.grilles_component",
            "grilles_project.grilles_project_items.grilles_component.grilles_bar_perfil",
        ])
        if (!requestData) return ctx.throw(404, "Request not found")

        const fullUser = await strapi.plugins[
            "users-permissions"
        ].services.user.getUser(user.id, true)
        const { squareMeterPrice = 0, motorizedPrice = 0 } =
            (await strapi.services["grilles-page"].find()) || {}

        const { support } = await strapi.services.email.find()

        const templateSource = fs.readFileSync(
            "./extensions/users-permissions/email_templates/grillestemplate.html",
            "utf8",
        )
        const adminTemplateSource = fs.readFileSync(
            "./extensions/users-permissions/email_templates/grillestemplate_admin.html",
            "utf8",
        )

        // Compilar templates con Handlebars

        const template = Handlebars.compile(templateSource)
        const adminTemplate = Handlebars.compile(adminTemplateSource)

        const emailData = buildGrillesEmailData({
            requestData,
            user: fullUser || user,
            squareMeterPrice,
            motorizedPrice,
        })
        const templateHtml = template(emailData)
        const adminTemplateHtml = adminTemplate(emailData)

        try {
            await Promise.all([
                sendEmail(
                    process.env.EMAIL_USER,
                    user.email,
                    "Solicitud de Rejas",
                    templateHtml,
                ),
                sendEmail(
                    process.env.EMAIL_USER,
                    support,
                    "Nueva Solicitud de Rejas (Administración)",
                    adminTemplateHtml,
                ),
            ])
        } catch (error) {
            ctx.throw(500, error)
        }
        ctx.send({})
    },
}

function buildGrillesEmailData({
    requestData,
    user,
    squareMeterPrice,
    motorizedPrice,
}) {
    const projectItems =
        requestData?.grilles_project?.grilles_project_items || []
    const normalizedItems = projectItems.map((item, index) => {
        const component = item?.grilles_component || {}
        const barPerfil = component?.grilles_bar_perfil || {}
        const modules = Number(item?.modules || 0)
        const height = Number(item?.dimensions?.height || 0)
        const width = Number(item?.dimensions?.width || 0)
        const itemTotal =
            modules * height * width * Number(squareMeterPrice || 0) +
            Number(component?.price || 0) +
            Number(barPerfil?.price || 0) +
            (item?.motorized ? Number(motorizedPrice || 0) : 0)

        return {
            number: index + 1,
            itemName: component?.name || "No especificado",
            perfileria: barPerfil?.name || "No especificado",
            color: formatColor(item?.color),
            dimensions: formatDimensions(item?.dimensions),
            motorized: item?.motorized ? "Sí" : "No",
            modules,
            total: formatCurrency(itemTotal),
        }
    })

    const customerName =
        `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
        user?.fullName ||
        user?.username ||
        "No especificado"
    const customerPhone =
        user?.phones?.[0]?.value || user?.phone || "No especificado"
    const customerAddress = user?.addresses?.[0]?.value || "No especificado"

    return {
        CustomerName: customerName,
        CustomerEmail: user?.email || "No especificado",
        CustomerPhone: customerPhone,
        CustomerAddress: customerAddress,
        RequestNumber: requestData?.id || "No especificado",
        RequestDate: formatDate(requestData?.created_at),
        RequestStatus: formatRequestStatus(requestData?.status),
        TotalAmount: formatCurrency(requestData?.total),
        InvoiceUrl: requestData?.Facturas?.[0]?.url || "",
        ProjectItems: normalizedItems,
        GrilleType: joinSummary(normalizedItems.map((item) => item.itemName)),
        Dimensions: joinSummary(normalizedItems.map((item) => item.dimensions)),
        Material: joinSummary(normalizedItems.map((item) => item.perfileria)),
        Color: joinSummary(normalizedItems.map((item) => item.color)),
        Location: customerAddress,
        Observations: normalizedItems.length
            ? `Proyecto con ${normalizedItems.length} elemento(s)`
            : "No especificado",
    }
}

function formatColor(color) {
    const colorMap = {
        white: "Blanco",
        gray: "Gris",
        black: "Negro",
    }

    return colorMap[color] || "No especificado"
}

function formatDimensions(dimensions) {
    if (!dimensions) {
        return "No especificado"
    }

    const height = Number(dimensions.height)
    const width = Number(dimensions.width)

    if (!Number.isFinite(height) || !Number.isFinite(width)) {
        return "No especificado"
    }

    return `${height} x ${width} m`
}

function formatCurrency(value) {
    const numericValue = Number(value)

    if (!Number.isFinite(numericValue)) {
        return "No especificado"
    }

    return `$${numericValue.toFixed(2)}`
}

function formatDate(value) {
    if (!value) {
        return "No especificado"
    }

    return new Date(value).toLocaleDateString("es-ES")
}

function formatRequestStatus(status) {
    const statusMap = {
        received: "Recibida",
        under_review: "En revisión",
        processed: "Procesada",
        delivered: "Entregada",
        paid: "Pagada",
        awaiting_payment: "Pendiente de pago",
        assembled: "Montada",
    }

    return statusMap[status] || "No especificado"
}

function joinSummary(values) {
    const filteredValues = values.filter(
        (value) => value && value !== "No especificado",
    )

    return filteredValues.length ? filteredValues.join(", ") : "No especificado"
}
