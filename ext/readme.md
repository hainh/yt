# Send Link To API Chrome Extension


## Cài đặt
1. Mở Chrome → chrome://extensions
2. Bật Developer mode
3. Load unpacked
4. Chọn thư mục `chrome-extension/`


## Sử dụng
- Chuột phải vào 1 link
- Chọn **Send link to server**
- Extension sẽ POST link về API


## API format
POST /api/collect-link
```json
{
"url": "https://example.com",
"source": "chrome_extension",
"timestamp": 1730000000000
}