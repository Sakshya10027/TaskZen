import swaggerJsdoc from "swagger-jsdoc";

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: "3.0.0",
    info: {
      title: "TaskZen API",
      version: "1.1.0",
      description:
        "Full-stack real-time task management and collaborative Rooms API",
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
    },
  },
},
    security: [{ bearerAuth: [] }],
  },
apis: ["./src/routes/*.js"],
});
