"use strict"

/**
 * Read the documentation (https://strapi.io/documentation/developer-docs/latest/development/backend-customization.html#core-services)
 * to customize this service
 */

const MEMBERSHIP_CARD_CODE_REGEX = /^\d{6}$/
const MAX_CODE_GENERATION_ATTEMPTS = 10

function buildMembershipCardCode() {
    return Math.floor(Math.random() * 1000000)
        .toString()
        .padStart(6, "0")
}

async function findMembershipCardByCode(code) {
    return strapi.query("membership-card").findOne({ code })
}

async function resolveMembershipCardCode(inputCode) {
    const normalizedInputCode =
        typeof inputCode === "string" ? inputCode.trim() : ""

    if (MEMBERSHIP_CARD_CODE_REGEX.test(normalizedInputCode)) {
        const existingMembershipCard = await findMembershipCardByCode(
            normalizedInputCode,
        )

        if (!existingMembershipCard) {
            return normalizedInputCode
        }

        throw new Error("Membership card code already exists")
    }

    for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt++) {
        const generatedCode = buildMembershipCardCode()
        const existingMembershipCard = await findMembershipCardByCode(
            generatedCode,
        )

        if (!existingMembershipCard) {
            return generatedCode
        }
    }

    throw new Error("Unable to generate a unique membership card code")
}

module.exports = {
    resolveCode: resolveMembershipCardCode,
}
