import { friendlyCopy } from './copy';
import type { TechCheckItem } from '../types/audit';

const PLAIN_TECH_REASONS: Record<string, string> = {
  'D1-1': 'Khả năng bot AI truy cập website',
  'D1-2': 'Nội dung chính có sẵn trong HTML',
  'D1-3': 'Sitemap để AI tìm thấy các trang',
  'D1-4': 'Dữ liệu có cấu trúc cơ bản để AI hiểu website',
  'D1-5': 'Nội dung quan trọng nằm ngoài file PDF',
  'D2-1': 'Mục hỏi–đáp rõ ràng trên website',
  'D2-2': 'Đoạn mở đầu trả lời thẳng câu hỏi của khách',
  'D2-3': 'Các đoạn nội dung rõ ràng, dễ trích dẫn',
  'D2-4': 'Bảng so sánh hoặc danh sách có cấu trúc',
  'D2-5': 'Giải thích thuật ngữ và từ viết tắt',
  'D3-1': 'Liên kết giữa các trang',
  'D3-2': 'Hồ sơ định danh doanh nghiệp trên website',
  'D3-3': 'Thông tin dịch vụ, giá và đánh giá',
  'D3-4': 'Trang giới thiệu doanh nghiệp rõ ràng',
  'D3-5': 'Tên thương hiệu nhất quán',
  'D4-1': 'Số liệu cụ thể trong nội dung',
  'D4-2': 'Trích dẫn nguồn tham khảo bên ngoài',
  'D4-3': 'Ý kiến chuyên gia hoặc lãnh đạo',
  'D4-4': 'Nghiên cứu điển hình hoặc bằng chứng thực tế',
  'D5-1': 'Hồ sơ doanh nghiệp và liên kết chính thức',
  'D5-2': 'Hiện diện trên LinkedIn, Wikipedia hoặc nền tảng đánh giá',
  'D5-3': 'Mô tả thương hiệu nhất quán trên website',
  'D6-1': 'Ngày cập nhật nội dung',
  'D6-2': 'Nội dung cập nhật trong năm gần nhất',
};

export function plainTechReason(check: Pick<TechCheckItem, 'id' | 'criterion'>): string {
  return PLAIN_TECH_REASONS[check.id] ?? friendlyCopy(check.criterion);
}
