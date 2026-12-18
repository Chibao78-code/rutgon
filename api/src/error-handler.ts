import { STATUS_CODES } from "node:http";
import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";

const GENERIC_MESSAGE = "Có lỗi xảy ra, thử lại sau";

// Mã trạng thái theo cách Fastify chọn: lấy từ lỗi nếu có, rồi tới mã route đã đặt, còn lại là 500.
function statusOf(error: FastifyError, reply: FastifyReply): number {
  if (error.statusCode !== undefined && error.statusCode >= 400) {
    return error.statusCode;
  }
  return reply.statusCode >= 400 ? reply.statusCode : 500;
}

// Lỗi 4xx (schema, rate limit...) đi tiếp vào error handler mặc định của Fastify,
// nên client vẫn nhận đúng thông báo và header như trước.
// Lỗi từ 500 trở lên: ghi log đầy đủ, client chỉ nhận thông báo chung.
// Message của pg chứa IP, cổng, tên user database và tên bảng, không được trả ra ngoài.
export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
  const statusCode = statusOf(error, reply);
  if (statusCode < 500) {
    return reply.send(error);
  }
  request.log.error({ err: error }, "Lỗi không xử lý được");
  return reply
    .code(statusCode)
    .send({ statusCode, error: STATUS_CODES[statusCode] ?? "Internal Server Error", message: GENERIC_MESSAGE });
}
