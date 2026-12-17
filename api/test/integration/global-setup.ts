import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

// Cùng image và digest với compose.yaml (handoff mục 10.2). Đổi ở đây thì đổi cả compose.yaml.
const IMAGE =
  "postgres:18-alpine@sha256:5a7b763f3942d5a6fb42d1d966db8b86de69dfb6ebe7a95670231bc110622a9d";

// Khởi động PostgreSQL một lần cho cả bộ integration test, xóa container khi xong.
export default async function setup(project: TestProject) {
  const pg = await new PostgreSqlContainer(IMAGE).start();
  project.provide("adminDatabaseUrl", pg.getConnectionUri());
  return async () => {
    await pg.stop();
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    adminDatabaseUrl: string;
  }
}
