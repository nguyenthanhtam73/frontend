# Liên kết ngắn cho bài đăng thường (TikTok / Facebook / Threads)

Dùng các URL `https://dadiary.vn/l/...` trong **bài đăng không trả tiền** (bio, bình luận ghim, giới thiệu Fanpage, Threads) — **bài đăng thường (không phải quảng cáo)**. Mỗi lượt mở gắn `utm_medium=organic` để phân biệt với quảng cáo; **không dùng các link này trong ads**.

| Link ngắn | Kênh (`utm_source`) | Trang đích (tiếng Việt) |
| --- | --- | --- |
| https://dadiary.vn/l/tt | TikTok | Trang chủ |
| https://dadiary.vn/l/fb | Facebook (Fanpage Da Diary) | Trang chủ |
| https://dadiary.vn/l/th | Threads | Trang chủ |
| https://dadiary.vn/l/tt-tool | TikTok | Công cụ kiểm tra dùng chung mỹ phẩm |
| https://dadiary.vn/l/fb-tool | Facebook | Công cụ kiểm tra dùng chung mỹ phẩm |
| https://dadiary.vn/l/th-tool | Threads | Công cụ kiểm tra dùng chung mỹ phẩm |
| https://dadiary.vn/l/tt-kho | TikTok | Hướng dẫn da khô mùa đông miền Bắc |
| https://dadiary.vn/l/fb-kho | Facebook | Hướng dẫn da khô mùa đông miền Bắc |
| https://dadiary.vn/l/th-kho | Threads | Hướng dẫn da khô mùa đông miền Bắc |
| https://dadiary.vn/l/tt-tet | TikTok | Hướng dẫn chăm da trước Tết |
| https://dadiary.vn/l/fb-tet | Facebook | Hướng dẫn chăm da trước Tết |
| https://dadiary.vn/l/th-tet | Threads | Hướng dẫn chăm da trước Tết |

Tham số UTM tự gắn: `utm_source` = tiktok \| facebook \| threads, `utm_medium=organic`, `utm_campaign` = mã slug (ví dụ `tt-tool`). Bảng khai báo trong `lib/marketing/organic-links.ts`.