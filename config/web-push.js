const { existsSync, readFileSync, writeFileSync } = require("fs")
const { join } = require("path")
const webPush = require("web-push")

const pathToVapidKey = join(__dirname, "vapidKeys.json")
if (!existsSync(pathToVapidKey)) {
    const keys = webPush.generateVAPIDKeys()
    writeFileSync(pathToVapidKey, JSON.stringify(keys))
}

const vapidKeys = JSON.parse(
    readFileSync(join(__dirname, "vapidKeys.json")).toString(),
)

webPush.setVapidDetails(
    "mailto:example@yourdomain.org",
    vapidKeys.publicKey,
    vapidKeys.privateKey,
)

const notify = async (strapi, data) => {
    const users = await strapi.entityService.findMany(
        "api::user-notification-key.user-notification-key",
        {
            filters: {
                subscription: {
                    $notNull: true,
                },
            },
        },
    )

    users.forEach((user) => {
        setTimeout(() => {
            webPush
                .sendNotification(user.subscription, JSON.stringify(data))
                .catch(console.error)
        }, 6000)
    })
}

module.exports = {
    webPush,
    notify,
}
