import type { FastifyInstance, FastifyReply } from "fastify";
import { isAuthorized } from "../admin.ts";
import type { AppConfig } from "../config.ts";
import { generateCode, isValidCustomCode } from "./code.ts";
import { CodeTakenError, type Link, type LinkStore } from "./store.ts";
import { validateTargetUrl } from "./url.ts";

// Sinh mã bị trùng thì sinh lại, tối đa 5 lần.
const MAX_GENERATE_ATTEMPTS = 5;

export interface LinkRoutesOptions {
  store: LinkStore;
  config: AppConfig;
}

interface CreateBody {
  url: string;
  code?: string;
}

interface CodeParams {
  code: string;
}

interface ListQuery {
  limit: number;
}

function fail(reply: FastifyReply, statusCode: number, error: string, message: string) {
  return reply.code(statusCode).send({ statusCode, error, message });
}

export async function linkRoutes(app: FastifyInstance, { store, config }: LinkRoutesOptions) {
  const toJson = (link: Link) => ({
    code: link.code,
    url: link.url,
    shortUrl: `${config.publicBaseUrl}/r/${link.code}`,
    clicks: link.clicks,
    createdAt: link.createdAt.toISOString(),
  });

  app.post<{ Body: CreateBody }>(
    "/api/links",
    {
      schema: {
        body: {
          type: "object",
          required: ["url"],
          properties: { url: { type: "string" }, code: { type: "string" } },
        },
      },
      // Chỉ route này bị giới hạn. Bộ đếm nằm trong bộ nhớ của từng process (bản demo).
      config: { rateLimit: { max: config.rateLimitMax, timeWindow: "1 minute" } },
    },
    async (request, reply) => {
      const target = validateTargetUrl(request.body.url, config.publicBaseUrl);
      if (!target.ok) {
        return fail(reply, 400, "Bad Request", target.reason);
      }

      const customCode = request.body.code;
      if (customCode !== undefined) {
        if (!isValidCustomCode(customCode)) {
          return fail(reply, 400, "Bad Request", "Mã tự chọn chỉ gồm chữ, số, - và _, dài 3 đến 32 ký tự");
        }
        try {
          return reply.code(201).send(toJson(await store.create({ code: customCode, url: target.url })));
        } catch (err) {
          if (err instanceof CodeTakenError) {
            return fail(reply, 409, "Conflict", "Mã này đã được dùng");
          }
          throw err;
        }
      }

      for (let attempt = 1; attempt <= MAX_GENERATE_ATTEMPTS; attempt++) {
        try {
          return reply.code(201).send(toJson(await store.create({ code: generateCode(), url: target.url })));
        } catch (err) {
          if (!(err instanceof CodeTakenError)) {
            throw err;
          }
        }
      }
      request.log.error({ attempts: MAX_GENERATE_ATTEMPTS }, "Không sinh được mã ngắn không trùng");
      return fail(reply, 500, "Internal Server Error", "Không tạo được mã ngắn, thử lại sau");
    },
  );

  app.get<{ Querystring: ListQuery }>(
    "/api/links",
    {
      schema: {
        querystring: {
          type: "object",
          properties: { limit: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
        },
      },
    },
    async (request) => ({ items: (await store.list(request.query.limit)).map(toJson) }),
  );

  app.get<{ Params: CodeParams }>("/api/links/:code", async (request, reply) => {
    const link = await store.get(request.params.code);
    if (!link) {
      return fail(reply, 404, "Not Found", "Không có link này");
    }
    return toJson(link);
  });

  // Route quản trị: cần header Authorization: Bearer <ADMIN_TOKEN>.
  app.delete<{ Params: CodeParams }>("/api/links/:code", async (request, reply) => {
    if (config.adminToken === "") {
      return fail(reply, 503, "Service Unavailable", "Route quản trị chưa bật vì chưa đặt ADMIN_TOKEN");
    }
    if (!isAuthorized(request.headers.authorization, config.adminToken)) {
      reply.header("www-authenticate", "Bearer");
      return fail(reply, 401, "Unauthorized", "Thiếu hoặc sai admin token");
    }
    if (!(await store.remove(request.params.code))) {
      return fail(reply, 404, "Not Found", "Không có link này");
    }
    return reply.code(204).send();
  });

  // 302 chứ không 301: trình duyệt cache 301 nên lần sau không gọi lại server và không đếm được click.
  // Chỉ GET đếm click. Tắt route HEAD mà Fastify tự sinh từ GET (dùng chung handler, nên cũng đếm click).
  app.get<{ Params: CodeParams }>("/r/:code", { exposeHeadRoute: false }, async (request, reply) => {
    const url = await store.resolve(request.params.code);
    if (url === null) {
      return fail(reply, 404, "Not Found", "Không có link này");
    }
    return reply.redirect(url, 302);
  });

  // HEAD (link checker, công cụ giám sát, curl -I) nhận cùng 302 nhưng không tăng clicks.
  app.head<{ Params: CodeParams }>("/r/:code", async (request, reply) => {
    const link = await store.get(request.params.code);
    if (!link) {
      return fail(reply, 404, "Not Found", "Không có link này");
    }
    return reply.redirect(link.url, 302);
  });
}
