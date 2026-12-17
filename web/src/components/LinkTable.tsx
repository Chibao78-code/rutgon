import type { Link } from "../api";

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });

export function LinkTable({ links, onDelete }: { links: Link[]; onDelete: (code: string) => void }) {
  if (links.length === 0) {
    return <p>Chưa có link nào.</p>;
  }
  return (
    <table>
      <thead>
        <tr>
          <th>Mã</th>
          <th>URL gốc</th>
          <th>Click</th>
          <th>Ngày tạo</th>
          <th>Thao tác</th>
        </tr>
      </thead>
      <tbody>
        {links.map((link) => (
          <tr key={link.code}>
            <td>
              <a href={`/r/${encodeURIComponent(link.code)}`}>{link.code}</a>
            </td>
            <td className="url">{link.url}</td>
            <td>{link.clicks}</td>
            <td>{dateFormat.format(new Date(link.createdAt))}</td>
            <td>
              <button type="button" aria-label={`Xóa ${link.code}`} onClick={() => onDelete(link.code)}>
                Xóa
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
