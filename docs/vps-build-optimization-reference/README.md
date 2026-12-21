# Tham khảo tối ưu Astro build từ ESC VPS — KHÔNG phải pipeline mới

**Mục đích:** cho đồng nghiệp tham khảo/copy các kỹ thuật đã dùng trong ESC Build Hub trên VPS. Đây là **bản sao kỹ thuật**, không phải cấu hình chạy production của ESC.vn.

**Cam kết phạm vi:** không thay đổi \`webnvnesc/vps-buildweb\`, \`escvn-astro\`, WordPress, cấu hình \`.env\`, secret, runner, dispatch, lock, signed release, FTPS, rollback hay workflow production. Không có workflow tự chạy hoặc bước deploy nào được thêm vào \`escvn-actions\` bởi tài liệu này.

## Nguồn đối chiếu (VPS Build Hub, branch main)

- \`scripts/site-build.sh\`: https://github.com/webnvnesc/vps-buildweb/blob/main/scripts/site-build.sh — phối hợp checkout, cache, dependency, build.
- \`scripts/deps-state.mjs\`: https://github.com/webnvnesc/vps-buildweb/blob/main/scripts/deps-state.mjs — fingerprint và điều kiện cài lại dependency.
- \`scripts/persistent-astro-cache.sh\`: https://github.com/webnvnesc/vps-buildweb/blob/main/scripts/persistent-astro-cache.sh — detach/attach \`.cache\`.
- \`docs/PERSISTENT-MULTISITE-BUILD.md\`: https://github.com/webnvnesc/vps-buildweb/blob/main/docs/PERSISTENT-MULTISITE-BUILD.md — mô hình cache nhiều site.
- \`scripts/esc-tailwind-global-cache-production-plugin.mjs\`: https://github.com/webnvnesc/vps-buildweb/blob/main/scripts/esc-tailwind-global-cache-production-plugin.mjs — ví dụ cache transform CSS **phụ thuộc Vite/Astro phiên bản cụ thể**, cần QA output trước khi copy.
- \`docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md\`: https://github.com/webnvnesc/vps-buildweb/blob/main/docs/ESC-BUILD-LATENCY-30-60S-2026-12-01.md — bóc tách thời gian từng công đoạn.

> Repository VPS có thể là private; đồng nghiệp không cần truy cập repo đó để dùng hai file đã sao chép tại đây. Các URL nguồn dành cho chủ repo đối chiếu. Không sao chép mọi phần của controller: nó còn chứa release, credential handling và quy tắc riêng của ESC.

## 1. Các file có thể copy ngay

| File trong thư mục này | Công dụng | Mức độ tái sử dụng |
|---|---|---|
| [deps-state.mjs](./deps-state.mjs) | Hash \`package.json\`, \`pnpm-lock.yaml\`, \`.npmrc\`, \`pnpm-workspace.yaml\`, phiên bản Node/pnpm/platform; chỉ cài khi fingerprint/installation không hợp lệ | Node + pnpm; **pin pnpm 9.15.9** như bản gốc, sửa theo dự án mới nếu khác |
| [persistent-astro-cache.sh](./persistent-astro-cache.sh) | Cất cache WordPress/Astro ra ngoài checkout, tháo symlink trước \`git reset\`, gắn lại sau \`git clean\` | Linux/Bash; source phải là Git worktree đáng tin cậy |

Đây là **copy nguyên bản** tại thời điểm 21/12/2026, không phải bản đồng bộ tự động với VPS. Không nên chép cả script \`site-build.sh\` nguyên xi sang dự án khác vì nó chứa kiểm tra release, site allowlist và môi trường ESC.

## 2. Cấu trúc tối ưu — nguyên tắc có thể áp dụng ở máy build khác

- **Runner/workspace lâu dài:** giữ Git worktree, \`node_modules\`, pnpm store giữa các lượt. Runner GitHub-hosted mới hoàn toàn sẽ **không** tự có lợi ích cache filesystem lâu dài; phải dùng Actions cache/artifact thích hợp nếu chạy trên runner dùng một lần.
- **Git fetch theo SHA:** so sánh \`git ls-remote --refs\` với \`git rev-parse HEAD\`; chỉ fetch pack khi branch thay đổi. Vẫn reset đúng SHA được duyệt. Không tự skip đồng bộ dữ liệu WordPress chỉ vì source SHA giữ nguyên.
- **Astro cache nằm ngoài Git:** *detach* trước reset/clean và *attach* sau đó, tránh xóa cache thật khi Git track placeholder \`.cache/*.json\`. Chỉ áp dụng với worktree do chương trình quản lý, kiểm tra đường symlink để không đụng thư mục lạ.
- **Dependency fingerprint:** chỉ \`pnpm install --frozen-lockfile --prefer-offline --store-dir <store>\` khi lockfile/config/Node/pnpm thay đổi hoặc node_modules thiếu; fingerprint stamp chỉ sau install thành công.
- **Node 24 V8 compile cache:** đặt \`NODE_COMPILE_CACHE\` vào thư mục lâu dài **riêng từng site**; hỗ trợ disable để A/B. Cache bytecode không thay thế cache dữ liệu CMS.
- **Đo từng giai đoạn:** tách git, deps, build, validation, archive, upload; không suy tổng thời gian từ riêng \`astro build\`. Khi không cần package thì bỏ ZIP trong nhánh build-only.
- **Tối ưu compiler/CSS sau cùng:** ESC dùng direct local Astro CLI, build concurrency, compile prefetch và transform cache Tailwind/PostCSS. Đây là tối ưu **gắn chặt phiên bản và mã Astro**, không tự bật trong repo khác nếu chưa có plugin, kiểm thử cold/warm và so sánh output.

## 3. Mẫu ghép trên Linux runner lâu dài (build-only)

Ví dụ dưới đây chỉ mô tả **bước build local**, không có dispatch, deploy, FTP, WordPress admin hay gửi secret. Chuẩn bị Git worktree \`source\` và thư mục cache trong một workspace do chính người chạy quản lý. KHÔNG chạy \`git reset --hard\` / \`git clean\` trên repo đang có thay đổi thủ công.

~~~bash
set -euo pipefail
ROOT="$HOME/my-astro-builder"
SRC="$ROOT/source"                 # Git checkout do builder quản lý
CMS_CACHE="$ROOT/astro-cache"      # ngoài source Git
PNPM_STORE="$ROOT/pnpm-store"
DEPS_STATE="$ROOT/deps-state.json"
mkdir -p "$ROOT" "$PNPM_STORE"
# Sau khi đã clone source hợp lệ:
bash ./persistent-astro-cache.sh detach "$SRC" "$CMS_CACHE"
# Kiểm tra SHA/branch được phép rồi mới git fetch/reset/clean theo chính sách dự án.
# git -C "$SRC" fetch ...; git -C "$SRC" reset --hard <approved-sha>
# git -C "$SRC" clean -fd
bash ./persistent-astro-cache.sh attach "$SRC" "$CMS_CACHE"

cd "$SRC"
if [ "$(node /path/to/deps-state.mjs check "$SRC" "$DEPS_STATE")" = yes ]; then
  pnpm install --frozen-lockfile --prefer-offline --store-dir "$PNPM_STORE"
  node /path/to/deps-state.mjs stamp "$SRC" "$DEPS_STATE"
fi
mkdir -p "$ROOT/node-compile-cache"
export NODE_COMPILE_CACHE="$ROOT/node-compile-cache"  # Node.js 24
pnpm run build-git                        # dùng build command thật của dự án
~~~

**Lưu ý:** đặt path đến hai script theo vị trí copy thật; ví dụ không thực hiện checkout/reset để tránh tự ý thay đổi source người khác. Tách \`.env\` khỏi cache và đảm bảo dữ liệu bí mật không đi vào \`dist\` hoặc artifact. Cache CMS/WordPress phải được refresh bởi **chính ứng dụng theo env hiện có**, không ép cache HIT.

## 4. Những tối ưu ESC-specific cần port có kiểm chứng

| Kỹ thuật | Vị trí nguồn | Điều kiện trước khi áp dụng |
|---|---|---|
| Gọi Astro CLI trực tiếp | \`site-build.sh\`, đoạn \`ASTRO_CLI\` | Xác minh CLI nằm trong node_modules, giữ env/lifecycle cần thiết; output parity |
| Giới hạn concurrency / compile prefetch | \`site-build.sh\` (\`ASTRO_BUILD_CONCURRENCY\`, \`ASTRO_COMPILE_PREFETCH_ENABLED\`) và Astro config từng site | Đo A/B với đúng số CPU/RAM; không suy ra cờ có hiệu lực nếu config không đọc |
| Cache Tailwind transform | \`esc-tailwind-global-cache-production-plugin.mjs\` | Phù hợp Vite 8, băm source/config/env, fail-closed, so sánh CSS/cold/warm |
| Global PostCSS cache | code cache + Astro config trong source từng ứng dụng, các script smoke trên VPS | Không chép plugin riêng lẻ; bảo đảm invalidation và output parity |
| Mini Build Product/Post | nhiều worker/manifest, tích hợp WordPress và release riêng | **Không phải mẹo tăng tốc build chung**; không port nếu không có dependency graph, renderer và QA tương ứng |

## 5. Checklist kiểm thử trước khi dùng thật

1. **Cold build:** xoá cache *chỉ trong thư mục thử nghiệm* và xây đủ output.
2. **Warm build:** cùng SHA, lockfile và env; xác nhận dependency được reuse; đo thời gian riêng.
3. **Change detection:** đổi lockfile/Node/pnpm phải chạy install; đổi source ảnh/CSS/Post phải cập nhật đầu ra.
4. **Cache integrity:** kiểm tra \`.cache\` sau reset sạch và sau restart runner; không mất dữ liệu thật hoặc đọc chéo giữa site.
5. **Output parity:** so hash/file manifest các asset/static pages, smoke SSR và WordPress freshness khi áp dụng CSS/compiler cache.
6. **Fail/rollback:** kiểm tra lỗi source/API/dependency vẫn làm build FAIL; thử tắt từng tối ưu mà không cần sửa pipeline deploy.
7. **Production separation:** chỉ đưa tối ưu đã PASS vào pipeline của **chính dự án đồng nghiệp** qua một thay đổi được review; không dùng repo ESC Actions làm runner production thay thế.

## 6. Ranh giới tuyệt đối với ESC.vn

- ESC.vn vẫn build trên VPS với quy trình hiện tại; không dời build, không đổi trigger/worker/runner, không thay release/lock.
- Các bản sao này **không** được import/call từ workflow ESC và không tự chạy.
- Không có file \`.env\`, PAT, khóa ký, FTPS password, IP riêng hay nội dung WordPress được xuất bản trong thư mục.
- Muốn xem logic đang chạy chính xác nhất thì chủ VPS đối chiếu source upstream riêng. Tài liệu này là snapshot hướng dẫn cho đồng nghiệp, **không** là nguồn chuẩn để deploy ESC.

## 7. Tối ưu upload FTPS / delta release — phần quan trọng

Đã sao chép **mã nguồn thật** gồm delta SHA-256, upload FTPS có resume và signed unpack/activation vào [thư mục FTPS reference](./ftps/README.md). Đây là snapshot tham khảo, không phải workflow chạy upload; **ESC.vn production vẫn thực thi ở VPS như cũ**.
