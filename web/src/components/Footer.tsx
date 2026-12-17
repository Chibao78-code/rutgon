import { useEffect, useState } from "react";
import { getConfig, type RuntimeConfig } from "../api";

// Chân trang cho biết bản nào (APP_VERSION) đang chạy ở môi trường nào (APP_ENV).
// Không gọi được /api/config thì không hiện gì, trang vẫn dùng bình thường.
export function Footer() {
  const [config, setConfig] = useState<RuntimeConfig | null>(null);

  useEffect(() => {
    let ignore = false;
    getConfig().then(
      (value) => {
        if (!ignore) {
          setConfig(value);
        }
      },
      () => {
        // giữ chân trang trống
      },
    );
    return () => {
      ignore = true;
    };
  }, []);

  if (config === null) {
    return null;
  }
  return (
    <footer>
      {`Môi trường: ${config.environment} · Phiên bản: ${config.version}`}
    </footer>
  );
}
