module.exports = ({ env }) => ({
    defaultConnection: "default",
    connections: {
        default: {
            connector: "bookshelf",
            settings: {
                client: "postgres",
                host: env("DATABASE_HOST"),
                port: env.int("DATABASE_PORT"),
                database: env("DATABASE_NAME"),
                username: env("DATABASE_USERNAME"),
                password: env("DATABASE_PASSWORD"),
                ssl: env.bool("DATABASE_SSL", false),
                schema: "public",
            },
            options: {
                useNullAsDefault: true,
                pool: {
                    min: 2,
                    max: 10, // Aumenta el número máximo de conexiones
                    acquireTimeoutMillis: 60000, // Ajusta el tiempo de espera
                },
            },
        },
    },
})
