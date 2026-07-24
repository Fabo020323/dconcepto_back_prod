"use strict"

const { applyCalculateProductsPrice } = require("../../../services/new-calculate-product-price")

module.exports = {
    async findOne(ctx) {
        const { id } = ctx.params
        const entity = await strapi.services["product-evaluation"].findOne({ id })

        if (!entity) {
            return ctx.notFound("product-evaluation not found")
        }

        if (entity.product) {
            await applyCalculateProductsPrice([entity.product], ctx)
        }

        return ctx.send(entity)
    },
    findEvaluationsOfProduct: async (ctx) => {
        const { id } = ctx.params
        const { user } = ctx.state
        const evaluations = await strapi.services["product-evaluation"].find({
            product: id,
            _sort: "updated_at:desc",
        })

        if (!user) {
            return ctx.send({ evaluations })
        }
        return ctx.send({
            evaluations: evaluations.filter(
                (evaluation) => evaluation.user.id !== user.id,
            ),
            userEvaluation: evaluations.find(
                (evaluation) => evaluation.user.id === user.id,
            ),
        })
    },

    create: async (ctx) => {
        const { user } = ctx.state
        const evaluation = ctx.request.body
        const generalEvaluation =
            (evaluation.qualityPriceEvaluation +
                evaluation.utilityEvaluation +
                evaluation.durabilityEvaluation +
                evaluation.qualityEvaluation +
                evaluation.designEvaluation) /
            5

        const createdEvaluation = await strapi.services[
            "product-evaluation"
        ].create({
            ...evaluation,
            user: user.id,
            generalEvaluation: generalEvaluation,
        })

        // Prepare the response
        const response = {
            id: createdEvaluation.id,
            generalEvaluation: createdEvaluation.generalEvaluation,
            qualityPriceEvaluation: createdEvaluation.qualityPriceEvaluation,
            utilityEvaluation: createdEvaluation.utilityEvaluation,
            durabilityEvaluation: createdEvaluation.durabilityEvaluation,
            qualityEvaluation: createdEvaluation.qualityEvaluation,
            designEvaluation: createdEvaluation.designEvaluation,
            generalOpinion: createdEvaluation.generalOpinion,
            comment: createdEvaluation.comment,
            isRecommended: createdEvaluation.isRecommended,
            user: {
                id: createdEvaluation.user.id,
                username: createdEvaluation.user.username,
            },
            product: {
                id: createdEvaluation.product.id,
                name: createdEvaluation.product.name,
            },
        }

        return ctx.send(response)
        // return ctx.send(
        //   await strapi.services["product-evaluation"].find({
        //     id: evaluation.product.id,
        //   })
        // );
    },
}
