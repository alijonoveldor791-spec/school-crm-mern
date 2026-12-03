import swaggerUi from "swagger-ui-express";
import openapi from "./openapi.json" with { type: "json" };
export function mountApiDocs(app) {
  app.get("/api/openapi.json", (req, res) => res.json(openapi));
  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(openapi, {
      customSiteTitle: "E’tirof ERP — API hujjatlari",
      customCss: ".swagger-ui .topbar { background:#112b43 }",
      swaggerOptions: {
        docExpansion: "list",
        filter: true,
        displayRequestDuration: true,
        withCredentials: true,
        persistAuthorization: false,
      },
    }),
  );
}
