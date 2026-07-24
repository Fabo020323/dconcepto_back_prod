"use strict"

module.exports = {
    async findProductCount() {
        const categories = await strapi.services["product-category"].find(
            { _limit: -1 },
            [
                "image",
                "parentCategory",
                "productsInClassifications",
                "childrenCategories",
            ],
        )

        function countProducts(category) {
            let count = category.productsInClassifications?.length ?? 0
            category.childrenCategories?.forEach((c) => {
                const child = categories.find((cat) => cat.id === c.id)
                count += countProducts(child)
            })
            return count
        }

        return categories.map((category) => ({
            id: category.id,
            name: category.name,
            childrenCategories: category.childrenCategories.map(({ id }) => ({
                id,
            })),
            ...(category.parentCategory && {
                parentCategory: category.parentCategory.id,
            }),
            productsCount: countProducts(category),
            ...(category.image?.url && { image: { url: category.image?.url } }),
        }))
    },
    buildHierarchyTree(categories) {
        const res = categories.filter((c) => !c.parentCategory)
        for (const category of res) {
            category.childrenCategories = buildTree(category, categories)
        }
        return res
    },
    async getClassificationAndChildrenIds(id) {
        const categories = await strapi.services["product-category"].find(
            { _limit: -1 },
            ["childrenCategories"],
        )
        const map = new Map(categories.map((c) => [c.id, c]))

        function collectIds(currentId) {
            const node = map.get(currentId)
            if (!node) return []
            let ids = [currentId]
            if (node.childrenCategories) {
                for (const child of node.childrenCategories) {
                    ids = ids.concat(collectIds(child.id))
                }
            }
            return ids
        }

        return collectIds(id)
    },
}

function buildTree(category, categories) {
    const res = []
    const children = category.childrenCategories ?? []
    for (const child of children) {
        const instanceChild = categories.find((c) => c.id === child.id)
        instanceChild.childrenCategories = buildTree(instanceChild, categories)
        res.push(instanceChild)
    }
    return res
}
