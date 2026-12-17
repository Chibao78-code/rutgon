import { useState, type FormEvent } from "react";
import { ApiError, createLink, type Link } from "../api";

function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409) {
      return "Mã này đã được dùng";
    }
    if (err.status === 429) {
      return "Bạn tạo quá nhanh, thử lại sau";
    }
    if (err.status === 400) {
      return err.message;
    }
  }
  return "Có lỗi xảy ra, thử lại sau";
}

export function CreateLinkForm({ onCreated }: { onCreated: (link: Link) => void }) {
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<Link | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setCreated(null);
    setCopied(false);
    try {
      const link = await createLink({ url, code });
      setCreated(link);
      setUrl("");
      setCode("");
      onCreated(link);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function copy(shortUrl: string) {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <label htmlFor="url">URL cần rút gọn</label>
      <input
        id="url"
        type="url"
        required
        maxLength={2048}
        placeholder="https://example.com/bai-viet-rat-dai"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
      />
      <label htmlFor="code">Mã tự chọn (không bắt buộc)</label>
      <input
        id="code"
        pattern="[A-Za-z0-9_\-]{3,32}"
        title="3 đến 32 ký tự: chữ, số, - và _"
        placeholder="my-link"
        value={code}
        onChange={(event) => setCode(event.target.value)}
      />
      <button type="submit" disabled={busy}>
        Rút gọn
      </button>
      {error !== "" && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {created && (
        <p className="result">
          Link ngắn: <a href={created.shortUrl}>{created.shortUrl}</a>{" "}
          <button type="button" onClick={() => void copy(created.shortUrl)}>
            {copied ? "Đã sao chép" : "Sao chép"}
          </button>
        </p>
      )}
    </form>
  );
}
