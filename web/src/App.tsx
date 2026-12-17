import { useEffect, useState } from "react";
import { ApiError, deleteLink, listLinks, type Link } from "./api";
import { CreateLinkForm } from "./components/CreateLinkForm";
import { Footer } from "./components/Footer";
import { LinkTable } from "./components/LinkTable";

function deleteErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) {
      return "Admin token sai";
    }
    if (err.status === 404) {
      return "Link này không còn nữa";
    }
    if (err.status === 503) {
      return "Máy chủ chưa bật route quản trị";
    }
  }
  return "Không xóa được link, thử lại sau";
}

export function App() {
  const [links, setLinks] = useState<Link[]>([]);
  const [listError, setListError] = useState("");
  // Tăng số này để tải lại danh sách (bấm Làm mới, sau khi tạo hoặc xóa link).
  const [reloadKey, setReloadKey] = useState(0);
  // Admin token chỉ nằm trong state của React, không lưu localStorage.
  const [adminToken, setAdminToken] = useState("");
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    // ignore: bỏ kết quả của lần tải cũ nếu đã có lần tải mới hơn.
    let ignore = false;
    listLinks().then(
      (items) => {
        if (!ignore) {
          setLinks(items);
          setListError("");
        }
      },
      () => {
        if (!ignore) {
          setListError("Không tải được danh sách link");
        }
      },
    );
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  const refresh = () => setReloadKey((key) => key + 1);

  async function handleDelete(code: string) {
    if (adminToken === "") {
      setDeleteError("Nhập admin token trước khi xóa");
      return;
    }
    try {
      await deleteLink(code, adminToken);
      setDeleteError("");
      refresh();
    } catch (err) {
      setDeleteError(deleteErrorMessage(err));
    }
  }

  return (
    <main>
      <h1>rutgon</h1>
      <p>Rút gọn link dài thành link ngắn và đếm số lượt click.</p>

      <CreateLinkForm onCreated={refresh} />

      <section className="card">
        <div className="toolbar">
          <h2>Link gần đây</h2>
          <button type="button" onClick={refresh}>
            Làm mới
          </button>
        </div>
        <label htmlFor="admin-token">Admin token</label>
        <input
          id="admin-token"
          type="password"
          autoComplete="off"
          value={adminToken}
          onChange={(event) => setAdminToken(event.target.value)}
        />
        {listError !== "" && (
          <p className="error" role="alert">
            {listError}
          </p>
        )}
        {deleteError !== "" && (
          <p className="error" role="alert">
            {deleteError}
          </p>
        )}
        <LinkTable links={links} onDelete={(code) => void handleDelete(code)} />
      </section>

      <Footer />
    </main>
  );
}
