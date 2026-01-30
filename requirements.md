# Yêu cầu dự án

## 1. Ứng dụng

- Ứng dụng web dùng **Express.js** với **TypeScript**.
- Serve file tĩnh từ thư mục `public/`; trang chủ là `index.html`.

## 2. Playlist YouTube

- **Trình phát:** Một playlist YouTube; **chỉ host chính** mới tự phát video tiếp theo khi video hiện tại kết thúc (client khác đồng bộ theo playlist).
- **Thêm video:** Mọi người dùng có thể thêm link YouTube vào playlist (ô nhập + nút Thêm).
- **Thứ tự:** Các item trong playlist sắp theo **timestamp lúc thêm** (`addedAt`).
- **Chức năng ẩn Ctrl+Enter:** Khi thêm video bằng **Ctrl+Enter** (thay vì nút Thêm), video đó có `addedAt = timestamp của video đang phát + 1 ms` → phát ngay sau video hiện tại. Chức năng này **ẩn**, không có dấu vết (placeholder, hint) trên giao diện.
- **Lưu trữ:** Playlist lưu **trong memory** trên server (không database).
- **Đồng bộ:** Client gọi API lấy playlist mỗi **1 giây** để đồng bộ với mọi client.
- **Xóa khi phát xong:** Video vừa phát xong được **xóa khỏi playlist** — chỉ **host chính** mới gọi DELETE khi player báo ENDED; client khác chỉ cập nhật local và chờ sync.

## 3. Xóa video

- **Video trong hàng chờ (không phải đang phát):** Chỉ **người thêm** (owner) mới được xóa (nút Xóa trên từng item). Backend trả `canDelete: true/false` theo từng item.
- **Video đã phát (item đầu playlist):** Chỉ **host chính** mới được xóa khỏi playlist khi video kết thúc. Mọi người đều có thể phát và tự động next video khi hết, nhưng chỉ host chính thực hiện thao tác xóa video đã played.

## 4. Host

- **Chỉ host chính** mới có thể **tự động play video**: khi video kết thúc (ENDED), chỉ client của host chính gọi DELETE và phát video tiếp theo; client khác chỉ đồng bộ theo playlist (hiển thị và load video khi head đổi sau khi host chính đã xóa).
- **Chỉ một người duy nhất là host chính** có thể xóa video đã phát khỏi playlist (gọi DELETE khi ENDED).
- **Giao diện:** Một **nút tick (checkbox) Host** — “Làm host (chỉ host có thể xóa video đã phát)”.
  - **Bật host:** Người **đầu tiên** bật nút host trở thành **host chính** (chủ phòng). Có thể có nhiều người bật host (vào danh sách host), nhưng chỉ người vào đầu tiên là host chính.
  - **Tắt host:** Khi tắt nút host thì bị **remove khỏi danh sách host** (không còn là host).
- **Danh sách host theo IP:** Trên giao diện hiển thị **danh sách host** với **IP**; host chính được gắn nhãn “(chủ phòng)”.
- Backend lưu danh sách host trong memory (sid, ip, joinedAt); thứ tự theo thời gian join → phần tử đầu = host chính. IP lấy từ `x-forwarded-for` hoặc `req.socket.remoteAddress`.

## 5. Session / nhận diện người dùng

- Mỗi client có **session id** (`sid`) lưu trong cookie HttpOnly.
- Lần đầu truy cập: server tạo `sid` (UUID) và gửi `Set-Cookie`.
- Khi **thêm** video: lưu `ownerId = sid` vào item.
- Khi **xóa** item trong hàng chờ: chỉ cho phép nếu `item.ownerId === sid`.
- Khi **xóa** video đã phát (head): chỉ cho phép nếu `sid` là **host chính** (phần tử đầu danh sách host).

## 6. Trải nghiệm khi refresh

- Khi **refresh trang**, playlist phải **cập nhật ngay** (không chờ YouTube IFrame API).
- Cách làm: gọi fetch playlist và bắt đầu polling **ngay khi trang load**, không đợi `onYouTubeIframeAPIReady`. Khi YouTube API sẵn sàng, chỉ cần tạo player và load video hiện tại (nếu có).

## 7. API

| Method | Endpoint | Mô tả |
|--------|----------|--------|
| GET | `/api/playlist` | Trả về danh sách item (có `canDelete` theo session). Cần gửi cookie. |
| POST | `/api/playlist` | Thêm video. Body: `{ url, priority?, afterAddedAt? }`. Cần cookie. |
| DELETE | `/api/playlist/:id` | Xóa item: item trong hàng chờ chỉ owner; video đã phát (head) chỉ host chính. 403 nếu không được phép, 404 nếu không tồn tại. |
| GET | `/api/host` | Trả về `{ hosts: [{ ip, primary }], amPrimaryHost, amHost }`. Cần cookie. |
| POST | `/api/host/join` | Thêm session hiện tại vào danh sách host (IP từ request). Trả về danh sách host + amPrimaryHost, amHost. |
| POST | `/api/host/leave` | Xóa session hiện tại khỏi danh sách host. Trả về danh sách host + amPrimaryHost, amHost. |

## 8. Công nghệ / kỹ thuật

- Backend: Express, TypeScript, lưu playlist trong memory.
- Frontend: HTML + JS thuần, YouTube IFrame API (phát video, bắt sự kiện ENDED).
- Đồng bộ: polling GET `/api/playlist` và GET `/api/host` mỗi 1 giây, mọi request có `credentials: "include"` để gửi cookie.
