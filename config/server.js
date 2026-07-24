module.exports = ({ env }) => ({
    host: env("HOST", "0.0.0.0"),
    port: env.int("PORT", 1337),
    admin: {
        auth: {
            secret: env("ADMIN_JWT_SECRET", "08ff3ad37eeb70894e3fc262bc8a78b3"),
        },
        watchIgnoreFiles: ["**.d.ts"],
    },
})
