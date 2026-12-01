import { friendlyCopy } from './copy';
import type { TechCheckItem } from '../types/audit';

const PLAIN_TECH_REASONS: Record<string, string> = {
  'D1-1': 'Bot AI có thể truy cập website',
  'D1-2': 'Nội dung chính có sẵn ngay trong HTML',
  'D1-3': 'Có sitemap để AI tìm thấy các trang',
  'D1-4': 'Có dữ liệu có cấu trúc cơ bản để AI hiểu website',
  'D1-5': 'Nội dung quan trọng không chỉ nằm trong file PDF',
  'D2-1': 'Có mục hỏi–đáp rõ ràng trên website',
  'D2-2': 'Đoạn mở đầu trả lời thẳng câu hỏi của khách',
  'D2-3': 'Nội dung chia đoạn rõ ràng, dễ trích dẫn',
  'D2-4': 'Có bảng so sánh hoặc danh sách có cấu trúc',
  'D2-5': 'Có giải thích thuật ngữ và từ viết tắt',
  'D3-1': 'Các trang được liên kết với nhau đầy đủ',
  'D3-2': 'Có hồ sơ định danh doanh nghiệp trên website',
  'D3-3': 'Có thông tin dịch vụ, giá và đánh giá',
  'D3-4': 'Có trang giới thiệu doanh nghiệp rõ ràng',
  'D3-5': 'Tên thương hiệu xuất hiện nhất quán',
  'D4-1': 'Nội dung có số liệu cụ thể',
  'D4-2': 'Có trích dẫn nguồn tham khảo bên ngoài',
  'D4-3': 'Có ý kiến chuyên gia hoặc lãnh đạo',
  'D4-4': 'Có case study hoặc bằng chứng thực tế',
  'D5-1': 'Có hồ sơ doanh nghiệp và liên kết chính thức',
  'D5-2': 'Có mặt trên LinkedIn, Wikipedia hoặc nền tảng đánh giá',
  'D5-3': 'Mô tả thương hiệu nhất quán trên website',
  'D6-1': 'Có ngày cập nhật nội dung',
  'D6-2': 'Nội dung được cập nhật trong năm gần nhất',
};

export function plainTechReason(check: Pick<TechCheckItem, 'id' | 'criterion'>): string {
  return PLAIN_TECH_REASONS[check.id] ?? friendlyCopy(check.criterion);
}
