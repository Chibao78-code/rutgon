import { CodeTakenError, type Link, type LinkStore, type NewLink } from "../../src/links/store.ts";

// Bản lưu trong bộ nhớ cho unit test. Hành vi giống PgStore: mã trùng thì ném CodeTakenError,
// resolve tăng click, list trả mới nhất trước.
export class MemoryStore implements LinkStore {
  readonly links = new Map<string, Link>();

  async create({ code, url }: NewLink): Promise<Link> {
    if (this.links.has(code)) {
      throw new CodeTakenError(code);
    }
    const link: Link = { code, url, clicks: 0, createdAt: new Date() };
    this.links.set(code, link);
    return { ...link };
  }

  async resolve(code: string): Promise<string | null> {
    const link = this.links.get(code);
    if (!link) {
      return null;
    }
    link.clicks += 1;
    return link.url;
  }

  async get(code: string): Promise<Link | null> {
    const link = this.links.get(code);
    return link ? { ...link } : null;
  }

  async list(limit: number): Promise<Link[]> {
    // Map giữ thứ tự thêm vào, đảo lại để có mới nhất trước.
    return [...this.links.values()]
      .reverse()
      .slice(0, limit)
      .map((link) => ({ ...link }));
  }

  async remove(code: string): Promise<boolean> {
    return this.links.delete(code);
  }
}
