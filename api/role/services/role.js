"use strict"

module.exports = {
    async getPermissionsObject() {
        const lang = "en"
        const plugins =
            await strapi.plugins[
                "users-permissions"
            ].services.userspermissions.getPlugins(lang)

        const permissions =
            await strapi.plugins[
                "users-permissions"
            ].services.userspermissions.getActions(plugins)

        for (const { controllers } of Object.values(permissions)) {
            for (const funcs of Object.values(controllers)) {
                for (const config of Object.values(funcs)) {
                    config.enabled = true
                }
            }
        }
        return permissions
    },
    async enableAllPermissions() {
        const model = strapi.query("permission", "users-permissions")
        const permissions = await model.find({
            enabled: false
        })
        for (const { id } of permissions) {
            await model.update({ id }, { enabled: true })
        }
    }
}
