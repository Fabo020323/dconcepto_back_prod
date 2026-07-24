module.exports = {
    async sendEmail(from, to, subject, html, attachments) {
        try {
            await strapi.plugins["email"].services.email.send({
                from,
                to,
                subject,
                html,
                attachments,
            })
        } catch (error) {
            return error
        }
        return
    },
}
