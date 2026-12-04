/**
 * Nội dung landing page.
 *
 * Các thông tin liên hệ và case study đang dùng placeholder để dễ thay.
 * Trước khi deploy, cập nhật CONTACT và xác nhận quyền công bố CASE_STUDY.
 */

export const NAV_ITEMS = [
  { href: '#van-de', label: 'Vấn đề' },
  { href: '#cach-hoat-dong', label: 'Cách hoạt động' },
  { href: '#quyen-loi', label: 'Quyền lợi' },
  { href: '#bao-cao', label: 'Báo cáo' },
  { href: '#dich-vu', label: 'Sản phẩm' },
] as const;

export const PROBLEMS = [
  {
    id: '01',
    title: 'Bạn không biết AI đang nói gì về mình',
    body: 'Khách hỏi ChatGPT hay Claude về ngành của bạn. Bạn chỉ có thể đoán, hoặc tự thử vài câu rồi quên.',
  },
  {
    id: '02',
    title: 'Đối thủ đang được AI gợi ý thay bạn',
    body: 'AI trả lời bằng một vài cái tên. Nếu bạn không ở trong đó, khách hàng sẽ không biết bạn tồn tại.',
  },
  {
    id: '03',
    title: 'Bạn không biết bắt đầu sửa từ đâu',
    body: 'Nội dung, cấu trúc website, uy tín thương hiệu hay kênh phân phối? Làm sai thứ tự sẽ tốn thời gian.',
  },
] as const;

export const STEPS = [
  {
    id: '01',
    title: 'Gửi thương hiệu & website',
    body: 'Chỉ mất vài phút. GEOSpot đọc website, ngành, thị trường và đối thủ để chuẩn bị bộ câu hỏi.',
  },
  {
    id: '02',
    title: 'AI hỏi như khách hàng',
    body: 'Câu hỏi được chia hai nhóm: khi người dùng chưa biết đến thương hiệu và khi người dùng đã biết đến thương hiệu.',
  },
  {
    id: '03',
    title: 'Đo lường & so sánh',
    body: 'Đo mức độ được nhắc tới, được gợi ý, vị trí trong câu trả lời, đối thủ và điểm kỹ thuật của website.',
  },
  {
    id: '04',
    title: 'Nhận báo cáo & kế hoạch',
    body: 'Báo cáo PDF kèm danh sách việc cần làm, xếp theo tác động và công sức để đội marketing bắt tay ngay.',
  },
] as const;

export const BENEFITS = [
  {
    id: 'geo',
    title: 'Biết mình đang đứng ở đâu',
    body: 'Điểm GEO, mức độ hiển thị trên AI và điểm kỹ thuật được tính tự động, không do AI tự chấm.',
  },
  {
    id: 'evidence',
    title: 'Biết AI đang nói gì',
    body: 'Câu trả lời gốc của AI, nguồn AI đã dẫn và thời điểm đo. Bạn và khách hàng đều kiểm tra lại được.',
  },
  {
    id: 'competitors',
    title: 'Biết đối thủ đang thắng ở đâu',
    body: 'Danh sách đối thủ, tỷ lệ được nhắc tới, được gợi ý và lý do AI chọn họ thay vì bạn.',
  },
  {
    id: 'technical',
    title: 'Biết website đã sẵn sàng chưa',
    body: 'Kiểm tra nội dung, cấu trúc website, thông tin nhận diện thương hiệu và khả năng được AI trích dẫn.',
  },
  {
    id: 'actions',
    title: 'Biết việc gì làm trước',
    body: 'Kế hoạch hành động có ưu tiên, công sức, lý do và bằng chứng, không phải một danh sách lời khuyên chung.',
  },
  {
    id: 'monitor',
    title: 'Theo dõi tiến bộ',
    body: 'Đo lại sau mỗi vòng tối ưu, so sánh xu hướng và biết nội dung nào thực sự có tác dụng.',
  },
] as const;

/**
 * Hệ sinh thái sản phẩm Agentee. Nội dung lấy từ trang sản phẩm chính thức:
 * https://www.agentee.digital/#products
 */
export const PRODUCTS = [
  {
    id: 'business',
    title: 'Agentee for Business Management',
    tagline: 'Tự động hóa quy trình & vận hành doanh nghiệp',
    category: 'Quản trị doanh nghiệp',
    body: 'Giải pháp AI doanh nghiệp tự động hóa quy trình từ quản lý khách hàng, bán hàng, tạo đề xuất, lập kế hoạch dự án đến vận hành hằng ngày. Kết nối hệ thống hiện có và tinh gọn quy trình bằng AI agent.',
    url: 'https://agentee.twendeelabs.ai',
  },
  {
    id: 'hire',
    title: 'HireVision',
    tagline: 'AI tuyển dụng',
    category: 'Nhân sự & tuyển dụng',
    body: 'Nền tảng tuyển dụng ứng dụng AI giúp doanh nghiệp tinh gọn quy trình tuyển dụng, phân tích CV, sàng lọc ứng viên và tìm đúng nhân tài nhanh hơn, giảm thao tác thủ công.',
    url: 'https://agentee-hire.twendeelabs.ai',
  },
  {
    id: 'connect',
    title: 'Agentee Connect',
    tagline: 'Kết nối & ghép nối doanh nghiệp bằng AI',
    category: 'Sự kiện & kết nối doanh nghiệp',
    body: 'Nền tảng kết nối thông minh giúp người tham dự sự kiện tìm đúng kết nối, đối tác tiềm năng và tạo cơ hội hợp tác phù hợp bằng ghép nối AI.',
    url: 'https://event.twendeelabs.ai',
  },
  {
    id: 'erp',
    title: 'Agentee ERP',
    tagline: 'Quản lý dự án & công việc bằng AI',
    category: 'Quản lý dự án & năng suất',
    body: 'Nền tảng quản lý dự án ứng dụng AI giúp lập kế hoạch, quản lý công việc, phân bổ nguồn lực, theo dõi tiến độ và tự động hóa quy trình hằng ngày. Tăng cộng tác, hiệu suất và tiến độ bàn giao.',
    url: 'https://core.twendeelabs.ai/',
  },
] as const;

export const PRODUCT_ECOSYSTEM_URL = 'https://www.agentee.digital/#products';

/**
 * Case study dùng báo cáo của Twendee Software, không dùng dữ liệu khách hàng.
 */
export const CASE_STUDY = {
  brand: 'Twendee Software',
  category: 'Công ty phát triển phần mềm và AI',
  note: 'Dữ liệu từ một lần đo thực tế của Twendee Software. Điểm số có thể thay đổi theo bộ câu hỏi và thời điểm đo.',
  metrics: [
    { label: 'Điểm GEO', value: '71.3', suffix: '/100' },
    { label: 'Mức độ hiển thị trên AI', value: '60.5', suffix: '/100' },
    { label: 'Được nhắc tới', value: '78', suffix: '%' },
    { label: 'Được gợi ý', value: '25.3', suffix: '%' },
  ],
  insight:
    'Được nhắc tới trong 78% câu trả lời, nhưng chỉ được gợi ý trong 25.3%. Khoảng trống lớn nhất không phải là “có mặt”, mà là “được chọn”.',
} as const;

/**
 * Ảnh đội ngũ lấy từ trang About của Twendee Software.
 * Có thể thay ảnh tại public/team/*; nếu ảnh lỗi, landing hiển thị initials.
 */
export const TEAM = [
  {
    name: 'Erik Le',
    role: 'CEO',
    bio: 'Định hướng sản phẩm và chiến lược. Tin rằng công nghệ phải đi vào vận hành thật.',
    initials: 'EL',
    photo: '/team/erik-le.png',
    linkedin: 'https://www.linkedin.com/in/le-hoang-long-erik/',
  },
  {
    name: 'Cris Le',
    role: 'COO',
    bio: 'Phụ trách vận hành và triển khai. Triển khai tốt bắt đầu từ việc hiểu doanh nghiệp vận hành thật.',
    initials: 'CL',
    photo: '/team/cris-le.png',
    linkedin: 'https://www.linkedin.com/in/cris-twendee/',
  },
  {
    name: 'Thomas Le',
    role: 'Head of Innovation',
    bio: 'Phụ trách đổi mới và AI. Kết nối dữ liệu, sản phẩm và cách doanh nghiệp ra quyết định.',
    initials: 'TL',
    photo: '/team/thomas-le.jpg',
    linkedin: 'https://www.linkedin.com/in/ledevthang/',
  },
  {
    name: 'Xavier Vu',
    role: 'Delivery Manager',
    bio: 'Điều phối triển khai và chất lượng. Đảm bảo tiến độ, phạm vi và kết quả bàn giao.',
    initials: 'XV',
    photo: '/team/xavier-vu.jpg',
    linkedin: 'https://www.linkedin.com/in/duong-vu-thai-78a184251/',
  },
] as const;

export const VALUES = [
  'Số liệu phải kiểm chứng được, không phải cảm tính.',
  'Không hứa những điều AI không thể đảm bảo.',
  'Báo cáo phải chỉ ra việc cần làm.',
] as const;

export const FAQS = [
  {
    q: 'GEO là gì? Khác SEO thế nào?',
    a: 'SEO giúp khách tìm thấy bạn trên Google. GEO giúp AI nhắc tới và gợi ý bạn khi khách hỏi. Hai kênh bổ sung cho nhau, không thay thế nhau.',
  },
  {
    q: 'GEOSpot đo trên những nền tảng AI nào?',
    a: 'ChatGPT, Claude, Gemini và DeepSeek, tùy cấu hình từng lần đo. Mỗi câu trả lời được lưu lại kèm nền tảng và thời điểm đo.',
  },
  {
    q: 'Một báo cáo mất bao lâu?',
    a: 'Thời gian thu thập tùy số câu hỏi và số nền tảng, thường từ vài phút đến vài chục phút. Sau đó đội ngũ GEOSpot kiểm tra dữ liệu và tổng hợp báo cáo.',
  },
  {
    q: 'Tôi không có đội IT, có dùng được không?',
    a: 'Có. Bạn chỉ cần tên thương hiệu và website. Báo cáo được viết cho người làm marketing, với việc cần làm cụ thể thay vì thuật ngữ kỹ thuật.',
  },
  {
    q: 'Báo cáo có phải do AI tự viết không?',
    a: 'Không. Điểm số được tính tự động từ dữ liệu thu thập. Phần nhận định có dùng AI để tổng hợp, nhưng luôn gắn với câu trả lời gốc và được kiểm tra lại.',
  },
  {
    q: 'Thông tin của tôi có bảo mật không?',
    a: 'Dữ liệu được lưu trong tài khoản của tổ chức. Chỉ thành viên được cấp quyền mới xem được báo cáo và câu trả lời AI của tổ chức mình.',
  },
  {
    q: 'Tôi có cần đo lại định kỳ không?',
    a: 'Nên đo lại sau mỗi đợt cải thiện. AI thay đổi câu trả lời theo thời gian, nên so sánh cùng một bộ câu hỏi qua nhiều lần đo sẽ cho biết việc gì có tác dụng.',
  },
] as const;

/**
 * Cập nhật thông tin liên hệ thật trước khi deploy.
 */
export const CONTACT = {
  email: 'contact@twendeesoft.com',
  website: 'https://twendeesoft.com',
  address: 'Tầng 7, Detech Tower, 8 Tôn Thất Thuyết, Cầu Giấy, Hà Nội',
} as const;
