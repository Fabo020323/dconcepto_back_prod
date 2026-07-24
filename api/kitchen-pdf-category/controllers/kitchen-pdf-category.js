"use strict"

const MODEL_NAME = "kitchen-pdf-category"

function normalizeName(name) {
    return typeof name === "string" ? name.trim() : ""
}

function normalizeCategoryIds(categories) {
    if (!Array.isArray(categories)) {
        return []
    }

    return Array.from(
        new Set(
            categories
                .map((category) =>
                    typeof category === "object" && category !== null
                        ? category.id
                        : category,
                )
                .map((categoryId) => Number(categoryId))
                .filter((categoryId) => Number.isInteger(categoryId) && categoryId > 0),
        ),
    )
}

function normalizeSortOrder(sortOrder) {
    const parsedSortOrder = Number(sortOrder ?? 0)

    if (!Number.isInteger(parsedSortOrder) || parsedSortOrder < 0) {
        return 0
    }

    return parsedSortOrder
}

function serializeCategory(category) {
    return {
        id: category.id,
        name: category.name,
    }
}

function serializeKitchenPdfCategory(entry) {
    return {
        id: entry.id,
        name: entry.name,
        sortOrder: entry.sortOrder ?? 0,
        categories: Array.isArray(entry.categories)
            ? entry.categories.map(serializeCategory)
            : [],
    }
}

async function getKitchenPdfCategories(query = {}) {
    if (query._q) {
        return strapi.services[MODEL_NAME].search(query, ["categories"])
    }

    return strapi.services[MODEL_NAME].find(query, ["categories"])
}

async function getKitchenPdfCategoryById(id) {
    return strapi.query(MODEL_NAME).findOne({ id }, ["categories"])
}

async function getCategoryMap(categoryIds) {
    if (!categoryIds.length) {
        return new Map()
    }

    const categories = await strapi.query("product-category").find(
        {
            id_in: categoryIds,
            _limit: -1,
        },
        [],
    )

    return new Map(categories.map((category) => [Number(category.id), category]))
}

async function validatePayload(payload, currentId = null) {
    const name = normalizeName(payload?.name)
    const categories = normalizeCategoryIds(payload?.categories)
    const sortOrder = normalizeSortOrder(payload?.sortOrder)

    if (!name) {
        throw new Error("El nombre es requerido")
    }

    if (!categories.length) {
        throw new Error("Debes seleccionar al menos una categoría")
    }

    const categoryMap = await getCategoryMap(categories)

    if (categoryMap.size !== categories.length) {
        throw new Error("Una o varias categorías seleccionadas no existen")
    }

    const existingEntries = await getKitchenPdfCategories({ _limit: -1 })
    const overlappingEntries = existingEntries.filter((entry) => {
        if (currentId != null && String(entry.id) === String(currentId)) {
            return false
        }

        return (entry.categories ?? []).some((category) =>
            categories.includes(Number(category.id)),
        )
    })

    if (overlappingEntries.length > 0) {
        const overlappingCategories = Array.from(
            new Set(
                overlappingEntries.flatMap((entry) =>
                    (entry.categories ?? [])
                        .filter((category) => categories.includes(Number(category.id)))
                        .map((category) => category.name),
                ),
            ),
        )

        throw new Error(
            `Las categorías ${overlappingCategories.join(", ")} ya están asociadas a otra categoría de cocina.`,
        )
    }

    return {
        name,
        sortOrder,
        categories,
    }
}

module.exports = {
    async find(ctx) {
        const entries = await getKitchenPdfCategories(ctx.query)

        return ctx.send(entries.map(serializeKitchenPdfCategory))
    },

    async count(ctx) {
        const count = await strapi.query(MODEL_NAME).count(ctx.query)

        return ctx.send(count)
    },

    async findOne(ctx) {
        const entry = await getKitchenPdfCategoryById(ctx.params.id)

        if (!entry) {
            return ctx.notFound("Categoría de cocina no encontrada")
        }

        return ctx.send(serializeKitchenPdfCategory(entry))
    },

    async create(ctx) {
        try {
            const payload = await validatePayload(ctx.request.body)
            const entry = await strapi.query(MODEL_NAME).create(payload)
            const populatedEntry = await getKitchenPdfCategoryById(entry.id)

            return ctx.send(serializeKitchenPdfCategory(populatedEntry))
        } catch (error) {
            return ctx.badRequest(error.message)
        }
    },

    async update(ctx) {
        try {
            const payload = await validatePayload(ctx.request.body, ctx.params.id)
            const entry = await strapi.query(MODEL_NAME).update(
                { id: ctx.params.id },
                payload,
            )

            if (!entry) {
                return ctx.notFound("Categoría de cocina no encontrada")
            }

            const populatedEntry = await getKitchenPdfCategoryById(entry.id)

            return ctx.send(serializeKitchenPdfCategory(populatedEntry))
        } catch (error) {
            return ctx.badRequest(error.message)
        }
    },

    async delete(ctx) {
        const deletedEntry = await strapi.query(MODEL_NAME).delete({
            id: ctx.params.id,
        })

        return ctx.send(deletedEntry)
    },
}