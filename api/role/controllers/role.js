"use strict"

const ALLOWED_ROLE_SORT_FIELDS = ["id", "name", "description", "type"]

const getSafeRoleQuery = (query = {}, { includeSort = true } = {}) => {
    const safeQuery = {
        ...query,
    }

    if (!includeSort) {
        delete safeQuery._sort
        return safeQuery
    }

    const safeSort = String(query._sort || "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
        .filter((entry) => {
            const [field] = entry.split(":")
            return ALLOWED_ROLE_SORT_FIELDS.includes(field)
        })

    if (safeSort.length) {
        safeQuery._sort = safeSort.join(",")
    } else {
        delete safeQuery._sort
    }

    return safeQuery
}

module.exports = {
    async find(ctx) {
        const model = strapi.query("role", "users-permissions")
        const safeQuery = getSafeRoleQuery(ctx.query)
        let roles = []
        if (safeQuery._q) {
            roles = await model.search(safeQuery)
        } else {
            roles = await model.find(safeQuery)
        }

        const mappedRoles = roles.map((role) => ({
            id: role.id,
            roleName: role.name,
            claims: role.claims,
            active: true,
        }))

        ctx.send(mappedRoles)
    },
    async select(ctx) {
        const model = strapi.query("role", "users-permissions")
        const safeQuery = getSafeRoleQuery(ctx.query)
        let roles = []
        if (safeQuery._q) {
            roles = await model.search(safeQuery)
        } else {
            roles = await model.find(safeQuery)
        }

        const mappedRoles = roles.map((role) => ({
            id: role.id,
            roleName: role.name,
            statusBaseEntity: true,
        }))

        ctx.send(mappedRoles)
    },
    async count(ctx) {
        const model = strapi.query("role", "users-permissions")
        const safeQuery = getSafeRoleQuery(ctx.query, { includeSort: false })
        let count = []
        if (safeQuery._q) {
            count = await model.countSearch(safeQuery)
        } else {
            count = await model.count(safeQuery)
        }
        ctx.send(count)
    },
    async create(ctx) {
        const { roleName, claims = [] } = ctx.request.body
        const permissions = await strapi.services.role.getPermissionsObject()

        const role = {
            name: roleName,
            description: roleName,
            permissions,
            users: [],
            claims,
        }

        const res =
            await strapi.plugins[
                "users-permissions"
            ].services.userspermissions.createRole(role)

        ctx.send(res)
    },
    async update(ctx) {
        const { id } = ctx.params
        const { roleName, claims = [] } = ctx.request.body
        const model = strapi.query("role", "users-permissions")
        const role = await model.update(
            { id },
            {
                name: roleName,
                claims,
            },
        )
        ctx.send(role)
    },
    async verify(ctx) {
        const { user } = ctx.state
        if (!user) return ctx.unauthorized()
        const role = await strapi
            .query("role", "users-permissions")
            .findOne({ id: user.role.id }, ["claims"])
        return ctx.send({
            jwt: strapi.plugins["users-permissions"].services.jwt.issue({
                id: user.id,
            }),
            user: {
                role: {
                    claims: role.claims || []
                }
            },
        })
    },
}
