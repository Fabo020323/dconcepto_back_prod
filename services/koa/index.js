module.exports = {
    handleError({ ctx, error }) {
        ctx.body = {
            messages: error.issues.map((issue) => issue.message),
        }
        ctx.status = 400
    },
}
