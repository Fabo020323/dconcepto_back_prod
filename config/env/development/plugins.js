module.exports = ({ env }) => ({
  email: {
    provider: "nodemailer",
    providerOptions: {
      host: "smtp.gmail.com",
      port: 587,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
      secure: false, // Cambia a true si usas SSL/TLS
      tls: {
        rejectUnauthorized: false,
      },
    },
    settings: {
      defaultFrom: process.env.EMAIL_USER,
      defaultReplyTo: process.env.EMAIL_USER,
    },
  },
  "users-permissions": {
    enabled: true,
    config: {
      jwtSecret: process.env.JWT_SECRET || "your-secret-key",
    },
  },
  upload: {
    provider: "cloudinary",
    providerOptions: {
      cloud_name: env("CLOUDINARY_NAME"),
      api_key: env("CLOUDINARY_KEY"),
      api_secret: env("CLOUDINARY_SECRET"),
    },
    actionOptions: {
      upload: {
        resource_type: "raw",
      },
      delete: {},
    },
  },
});
