import { DatabaseError, type Pool } from "pg";
import { CodeTakenError, type Link, type LinkStore, type NewLink } from "./store.ts";

interface LinkRow {
  code: string;
  url: string;
  clicks: string; // pg trả bigint dạng chuỗi để không mất độ chính xác
  created_at: Date;
}

const COLUMNS = "code, url, clicks, created_at";
const UNIQUE_VIOLATION = "23505";

function toLink(row: LinkRow): Link {
  return { code: row.code, url: row.url, clicks: Number(row.clicks), createdAt: row.created_at };
}

export class PgStore implements LinkStore {
  readonly #pool: Pool;

  constructor(pool: Pool) {
    this.#pool = pool;
  }

  async create({ code, url }: NewLink): Promise<Link> {
    try {
      const { rows } = await this.#pool.query<LinkRow>(
        `INSERT INTO links (code, url) VALUES ($1, $2) RETURNING ${COLUMNS}`,
        [code, url],
      );
      return toLink(rows[0] as LinkRow);
    } catch (err) {
      // Khóa chính chặn mã trùng, kể cả khi 2 request đến cùng lúc.
      if (err instanceof DatabaseError && err.code === UNIQUE_VIOLATION) {
        throw new CodeTakenError(code);
      }
      throw err;
    }
  }

  async resolve(code: string): Promise<string | null> {
    // Một câu UPDATE nguyên tử, không đọc rồi ghi.
    const { rows } = await this.#pool.query<{ url: string }>(
      "UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING url",
      [code],
    );
    return rows[0]?.url ?? null;
  }

  async get(code: string): Promise<Link | null> {
    const { rows } = await this.#pool.query<LinkRow>(`SELECT ${COLUMNS} FROM links WHERE code = $1`, [code]);
    return rows[0] ? toLink(rows[0]) : null;
  }

  async list(limit: number): Promise<Link[]> {
    const { rows } = await this.#pool.query<LinkRow>(
      `SELECT ${COLUMNS} FROM links ORDER BY created_at DESC LIMIT $1`,
      [limit],
    );
    return rows.map(toLink);
  }

  async remove(code: string): Promise<boolean> {
    const { rowCount } = await this.#pool.query("DELETE FROM links WHERE code = $1", [code]);
    return (rowCount ?? 0) > 0;
  }
}
