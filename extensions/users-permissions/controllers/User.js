"use strict"

const _ = require("lodash")

const formatError = (error) => [
    {
        messages: [
            { id: error.id, message: error.message, field: error.field },
        ],
    },
]

module.exports = {
    async update(ctx) {
        const { id } = ctx.params
        const { username } = ctx.request.body

        if (_.has(ctx.request.body, "username") && !username) {
            return ctx.badRequest("username.notNull")
        }

        if (_.has(ctx.request.body, "username")) {
            const userWithSameUsername = await strapi
                .query("user", "users-permissions")
                .findOne({ username })

            if (userWithSameUsername && userWithSameUsername.id !== id) {
                return ctx.badRequest(
                    null,
                    formatError({
                        id: "Auth.form.error.username.taken",
                        message: "username.alreadyTaken.",
                        field: ["username"],
                    }),
                )
            }
        }

        let updateData = {
            ...ctx.request.body,
        }

        /*if (updateData.phones) {
            updateData.phones = JSON.parse(ctx.request.body.phones)
        } else {
            updateData.phones = []
        }

        if (updateData.addresses) {
            updateData.addresses = JSON.parse(ctx.request.body.addresses)
        } else {
            updateData.addresses = []
        }*/

        if (
            updateData.creditCards &&
            typeof updateData.creditCards === "string"
        ) {
            updateData.creditCards = JSON.parse(ctx.request.body.creditCards)
        } else {
            updateData.creditCards = []
        }

        await strapi.plugins["users-permissions"].services.user.edit(
            { id },
            updateData,
        )

        return ctx.send(
            await strapi.plugins["users-permissions"].services.user.getUser(id),
        )
    },
    findByEmail: async (ctx) => {
        const { email } = ctx.params
        if (!email) {
            return ctx.badRequest("Email is required")
        }

        const user = await strapi
            .query("user", "users-permissions")
            .findOne({ email })
        if (!user) {
            return ctx.notFound("User not found")
        }

        // const fullUser = await strapi.plugins[
        //     "users-permissions"
        // ].services.user.getUser(user.id, true)
        // if (!fullUser) {
        //     return ctx.notFound("User data not found")
        // }
        return ctx.send(
            await strapi.plugins["users-permissions"].services.user.getUser(
                user.id,
                true,
            ),
        )
    },
    async me(ctx) {
        const user = ctx.state.user
        const { soft } = ctx.query

        if (!user) {
            return ctx.badRequest(null, [
                { messages: [{ id: "No authorization header was found" }] },
            ])
        }

        return ctx.send(
            await strapi.plugins["users-permissions"].services.user.getUser(
                user.id,
                soft,
            ),
        )
    },
}
