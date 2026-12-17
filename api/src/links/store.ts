export interface Link {
  code: string;
  url: string;
  clicks: number;
  createdAt: Date;
}

export interface NewLink {
  code: string;
  url: string;
}

// Route chỉ biết interface này. Unit test dùng bản trong bộ nhớ, app thật dùng PgStore.
export interface LinkStore {
  /** Tạo link mới. Mã đã có thì ném CodeTakenError. */
  create(input: NewLink): Promise<Link>;
  /** Tăng click và trả URL gốc. Không có mã thì trả null. */
  resolve(code: string): Promise<string | null>;
  get(code: string): Promise<Link | null>;
  /** Mới nhất trước. */
  list(limit: number): Promise<Link[]>;
  /** Trả false khi không có mã. */
  remove(code: string): Promise<boolean>;
}

export class CodeTakenError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`Mã ${code} đã được dùng`);
    this.name = "CodeTakenError";
    this.code = code;
  }
}
