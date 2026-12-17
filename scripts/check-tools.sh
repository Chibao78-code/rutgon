#!/usr/bin/env bash
# Kiểm tra công cụ cần cho dự án.
# Thiếu công cụ bắt buộc thì thoát mã 1. Công cụ của các task sau chỉ cảnh báo.
set -euo pipefail

cd "$(dirname "$0")/.."
missing=0

# check <required|later> <lệnh> <link cài> <tham số để in phiên bản...>
check() {
  local level="$1" cmd="$2" url="$3"
  shift 3
  if command -v "$cmd" >/dev/null 2>&1; then
    printf '  %-10s %s\n' "$cmd" "$("$cmd" "$@" 2>&1 | head -n1)"
  elif [ "$level" = "required" ]; then
    printf '  %-10s THIẾU, cài theo %s\n' "$cmd" "$url"
    missing=1
  else
    printf '  %-10s chưa có (cần ở task sau), cài theo %s\n' "$cmd" "$url"
  fi
}

echo "Bắt buộc:"
check required git    "https://git-scm.com/downloads/linux"             --version
check required make   "sudo apt install make"                           --version
check required node   "https://github.com/nvm-sh/nvm"                   --version
check required npm    "https://github.com/nvm-sh/nvm"                   --version
check required docker "https://docs.docker.com/desktop/features/wsl/"   --version

echo "Cho các task sau:"
check later kind      "https://kind.sigs.k8s.io/docs/user/quick-start/"                     version
check later kubectl   "https://kubernetes.io/docs/tasks/tools/install-kubectl-linux/"       version --client
check later helm      "https://helm.sh/docs/intro/install/"                                 version --short
check later terraform "https://developer.hashicorp.com/terraform/install"                   version
check later aws       "https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html" --version
check later gh        "https://github.com/cli/cli/blob/trunk/docs/install_linux.md"         --version
check later yq        "https://github.com/mikefarah/yq/releases"                            --version
check later jq        "sudo apt install jq"                                                 --version

echo "Kiểm tra thêm:"
if command -v node >/dev/null 2>&1; then
  want="$(tr -d '[:space:]' < .nvmrc)"
  have="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$want" = "$have" ]; then
    echo "  node major $have khớp .nvmrc"
  else
    echo "  node major $have khác .nvmrc ($want): chạy nvm use"
    missing=1
  fi
fi
if command -v docker >/dev/null 2>&1; then
  if docker info >/dev/null 2>&1; then
    echo "  Docker daemon đang chạy"
  else
    echo "  Docker daemon chưa chạy: mở Docker Desktop"
    missing=1
  fi
fi
if command -v yq >/dev/null 2>&1 && ! grep -q mikefarah <<<"$(yq --version 2>&1)"; then
  echo "  yq không phải bản mikefarah, các script sau sẽ không chạy đúng"
fi

if [ "$missing" -ne 0 ]; then
  echo "Thiếu công cụ bắt buộc hoặc sai phiên bản."
fi
exit "$missing"
