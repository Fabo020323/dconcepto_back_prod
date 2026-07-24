const { z } = require("zod")

module.exports = {
    buySchema: z.object({
        id: z.coerce.number({
            invalid_type_error: "Param :id must be a number",
        }),
    }),
    confirmSchema: z.object({
        checkoutSession: z.any({
            required_error: "checkoutSession must be provided",
        }),
    }),
}
