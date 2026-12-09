import { computeCanonicalHash, sha256Hex } from "@bt3d/domain";
import { buildDeterministicEmbedding, normalizeVietnamese } from "./vietnamese.js";
import type {
  ArtifactRevisionRecord,
  AssetVersionRecord,
  HotspotSetRecord,
  KnowledgeChunkRecord,
  MuseumStoreData,
  RightsRecordEntry,
  SourceRevisionRecord,
} from "./types.js";

const EXHIBITION_ID = "10000000-0000-4000-8000-000000000001";
const RELEASE_ID = "20000000-0000-4000-8000-000000000001";
const GEN_ID = "30000000-0000-4000-8000-000000000001";

const STAFF_IDS = {
  ADMIN: "40000000-0000-4000-8000-000000000001",
  EDITOR: "40000000-0000-4000-8000-000000000002",
  REVIEWER: "40000000-0000-4000-8000-000000000003",
  PUBLISHER: "40000000-0000-4000-8000-000000000004",
  OPERATOR: "40000000-0000-4000-8000-000000000005",
};

interface SeedArtifactSpec {
  code: string;
  slug: string;
  zone: "K1" | "K2" | "K3";
  is3D: boolean;
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  bodyVi: string;
  bodyEn: string;
  periodLabel: string;
  startYear: number | null;
  endYear: number | null;
  fidelityType: "SCAN" | "RECONSTRUCTION" | "ILLUSTRATION";
  assumptions: string | null;
  materials: string[];
  aliases: string[];
  credit: string;
  dimensionsNote: string | null;
  dimensionsVerified: boolean;
  sourceTitle: string;
  sourceOrg: string;
  sourceExcerpt: string;
  suggestedQuestions: string[];
  hotspots?: Array<{ titleVi: string; titleEn: string; textVi: string; textEn: string; nodePath: string; pos: [number, number, number] }>;
}

const ARTIFACT_SPECS: SeedArtifactSpec[] = [
  {
    code: "HV01",
    slug: "trong-dong-minh-hoa-ky-thuat-duc",
    zone: "K1",
    is3D: true,
    titleVi: "Trống đồng minh họa kỹ thuật đúc Đông Sơn",
    titleEn: "Bronze Drum Technical Casting Illustration (Dong Son)",
    summaryVi: "Mô hình minh họa cấu trúc mặt trống, tang trống và kỹ thuật đúc khuôn hai mảnh truyền thống.",
    summaryEn: "Illustrative 3D model showing drum tympanum, waist structure, and traditional two-piece mold casting.",
    bodyVi:
      "Hiện vật minh họa kỹ thuật luyện kim đồng thau thời Đông Sơn. Các vành hoa văn đồng tâm gồm ngôi sao nhiều cánh ở trung tâm và các băng chim Lạc bay ngược chiều kim đồng hồ. Đây là bản dựng minh họa học thuật phục vụ quan sát kỹ thuật đúc, không thay thế mẫu quét 3D trực tiếp tại bảo tàng.",
    bodyEn:
      "This model illustrates bronze metallurgy techniques of the Dong Son period, highlighting concentric motif bands and central multi-ray star geometry as an educational reconstruction.",
    periodLabel: "Văn hóa Đông Sơn",
    startYear: -499,
    endYear: 100,
    fidelityType: "ILLUSTRATION",
    assumptions: "Phục dựng tỷ lệ mặt trống và tang trống dựa trên tài liệu khảo cổ học công bố; kích thước trên màn hình mang tính minh họa.",
    materials: ["dong"],
    aliases: ["trong dong", "dong son", "ky thuat duc"],
    credit: "Tư liệu khảo cổ học Việt Nam (nguồn tổng hợp S03) — Mô hình minh họa nội bộ",
    dimensionsNote: "Đường kính minh họa ~79 cm (chưa đo trên bản gốc)",
    dimensionsVerified: false,
    sourceTitle: "Nghiên cứu kỹ thuật đúc trống đồng Đông Sơn",
    sourceOrg: "Viện Khảo cổ học / Bảo tàng Lịch sử",
    sourceExcerpt: "Trống đồng Đông Sơn được chế tác bằng hợp kim đồng-thiếc-chì với hệ thống khuôn đúc ghép nhiều mảnh và hoa văn khắc âm bản trên khuôn.",
    suggestedQuestions: [
      "Trống đồng này được chế tác bằng chất liệu và kỹ thuật gì?",
      "Đây là bản quét thật hay mô hình minh họa?",
    ],
    hotspots: [
      {
        titleVi: "Mặt trống & Ngôi sao trung tâm",
        titleEn: "Tympanum & Central Star",
        textVi: "Trung tâm mặt trống khắc họa ngôi sao nhiều cánh biểu trưng ánh sáng và thời gian nông nghiệp.",
        textEn: "The central multi-ray star motif represents solar radiance and seasonal rhythm.",
        nodePath: "Mesh_Tympanum",
        pos: [0, 0.72, 0.12],
      },
      {
        titleVi: "Tang trống & Quai đúc",
        titleEn: "Waist & Cast Handles",
        textVi: "Phần tang phình nhẹ kết nối quai đúc liền khối, thể hiện trình độ kiểm soát nhiệt luyện kim.",
        textEn: "The curved waist and integral cast handles demonstrate controlled molten bronze pouring.",
        nodePath: "Mesh_Waist",
        pos: [0.38, 0.42, 0],
      },
    ],
  },
  {
    code: "HV02",
    slug: "binh-gom-men-ngoc-ly-tran",
    zone: "K1",
    is3D: true,
    titleVi: "Bình gốm men ngọc thời Lý – Trần",
    titleEn: "Celadon Ceramic Vase (Ly – Tran Period)",
    summaryVi: "Bình gốm thân bầu cổ thon phủ men ngọc xanh dịu, minh họa kỹ thuật chuốt bàn xoay và nung nhiệt độ cao.",
    summaryEn: "Glazed celadon ceramic vessel illustrating wheel-throwing precision and high-temperature kiln reduction.",
    bodyVi:
      "Bình gốm cấu tạo gồm miệng loe nhẹ, cổ cao, vai nở và chân đế tiện vòng tròn đều. Lớp men ngọc phủ kín thân ngoài, tạo sắc xanh lục nhạt đặc trưng của dòng gốm cao cấp thời Lý – Trần.",
    bodyEn:
      "Constructed on a fast potter's wheel with a flared lip, slender neck, and neatly trimmed foot ring, coated in translucent pale celadon glaze.",
    periodLabel: "Thời Lý – Trần",
    startYear: 1009,
    endYear: 1400,
    fidelityType: "RECONSTRUCTION",
    assumptions: "Phục dựng hình khối đối xứng từ ảnh tư liệu và thông số miệng/chân đế đã công bố.",
    materials: ["gom"],
    aliases: ["binh gom", "men ngoc", "ly tran"],
    credit: "Hồ sơ gốm cổ truyền Việt Nam — Bản phục dựng 3D",
    dimensionsNote: "Cao khoảng 28 cm (tham chiếu tư liệu)",
    dimensionsVerified: true,
    sourceTitle: "Đặc trưng gốm men ngọc Việt Nam thế kỷ XI–XIV",
    sourceOrg: "Trung tâm Nghiên cứu Gốm cổ",
    sourceExcerpt: "Men ngọc thời Lý – Trần đạt độ trong và mịn nhờ nung khử ở nhiệt độ khoảng 1.200–1.250°C trên xương đất sét trắng lọc kỹ.",
    suggestedQuestions: [
      "Lớp men ngọc trên bình gốm được tạo ra như thế nào?",
      "Cấu tạo miệng và chân đế bình có điểm gì đặc trưng?",
    ],
    hotspots: [
      {
        titleVi: "Cổ bình & Miệng loe",
        titleEn: "Neck & Flared Rim",
        textVi: "Đường vuốt cổ thanh thoát giúp rót chất lỏng ổn định và cân bằng trọng tâm.",
        textEn: "The tapered neck and flared rim support balanced pouring.",
        nodePath: "Mesh_Rim",
        pos: [0, 0.85, 0.1],
      },
      {
        titleVi: "Chân đế tiện vòng",
        titleEn: "Trimmed Foot Ring",
        textVi: "Phần chân đế được cắt gọt gọn trước khi tráng men và đặt vào bao nung.",
        textEn: "The unglazed foot ring edge was trimmed cleanly prior to kiln firing.",
        nodePath: "Mesh_Foot",
        pos: [0, 0.08, 0.22],
      },
    ],
  },
  {
    code: "HV03",
    slug: "cong-cu-da-va-riu-dong",
    zone: "K1",
    is3D: false,
    titleVi: "Công cụ đá mài và rìu đồng lưỡi xéo",
    titleEn: "Polished Stone Tool & Asymmetric Bronze Axe",
    summaryVi: "Tư liệu 2D đối chiếu bước chuyển từ công cụ đá mài sang công cụ đúc đồng lưỡi xéo.",
    summaryEn: "2D archival comparison tracing the technological shift from polished stone implements to cast bronze axes.",
    bodyVi:
      "Hồ sơ trưng bày ảnh tư liệu và bản vẽ mặt cắt so sánh độ mảnh lưỡi cắt giữa rìu đá mài và rìu đồng họng tra cán, giúp người xem nhận biết lợi thế cơ học của vật liệu kim loại.",
    bodyEn:
      "Archival plates compare edge geometry and hafting sockets between ground stone adzes and cast bronze asymmetric axes.",
    periodLabel: "Tiền sử – Sơ sử",
    startYear: -1999,
    endYear: -200,
    fidelityType: "SCAN",
    assumptions: null,
    materials: ["da", "dong"],
    aliases: ["riu da", "riu dong", "cong cu lao dong"],
    credit: "Bộ sưu tập ảnh tư liệu khảo cổ học",
    dimensionsNote: "Dài 11–14 cm theo ảnh đo tỷ lệ",
    dimensionsVerified: true,
    sourceTitle: "Chuyển biến kỹ thuật từ đồ đá sang đồ đồng lưu vực sông Hồng",
    sourceOrg: "Lưu trữ Khảo cổ Quốc gia",
    sourceExcerpt: "Rìu đồng có họng tra cán rỗng giúp gắn chặt vào cán gỗ cong, giảm trọng lượng mà tăng lực chặt.",
    suggestedQuestions: [
      "Điểm khác biệt chính giữa rìu đá và rìu đồng là gì?",
    ],
  },
  {
    code: "HV04",
    slug: "so-do-quy-trinh-khuon-duc-truyen-thong",
    zone: "K1",
    is3D: false,
    titleVi: "Mẫu minh họa quy trình làm khuôn đúc truyền thống",
    titleEn: "Traditional Mold-Making Process Diagram",
    summaryVi: "Sơ đồ học tập 2D mô tả 4 công đoạn: tạo cốt đất, đắp khuôn ngoài, khắc hoa văn và rót đồng nóng chảy.",
    summaryEn: "2D educational diagram explaining core shaping, outer mold assembly, pattern carving, and bronze pouring.",
    bodyVi:
      "Tài liệu phân biệt rõ hiện vật gốc với sơ đồ học tập do tổ biên soạn dựng lại nhằm giải thích cách tạo độ dày thành đồng đều khi đúc.",
    bodyEn:
      "Explicitly labeled educational diagram reconstructing ancient mold-casting stages without claiming to be an archaeological artifact itself.",
    periodLabel: "Minh họa quy trình cổ truyền",
    startYear: null,
    endYear: null,
    fidelityType: "ILLUSTRATION",
    assumptions: "Sơ đồ học tập tổng hợp từ mô tả thực nghiệm đúc đồng truyền thống.",
    materials: ["dat-nung", "dong"],
    aliases: ["khuon duc", "quy trinh che tac"],
    credit: "Ban Nội dung Bảo Tàng 3D",
    dimensionsNote: null,
    dimensionsVerified: false,
    sourceTitle: "Thực nghiệm phục dựng quy trình đúc khuôn đất",
    sourceOrg: "Tư liệu nghiên cứu thủ công mỹ nghệ",
    sourceExcerpt: "Khuôn đất trộn trấu và đất sét mịn giúp thoát khí tốt khi rót đồng lỏng, hạn chế rỗ khí trên bề mặt.",
    suggestedQuestions: [
      "Vì sao thợ đúc xưa trộn trấu vào khuôn đất?",
    ],
  },
  {
    code: "HV05",
    slug: "binh-gom-hoa-nau-trang-tri",
    zone: "K2",
    is3D: true,
    titleVi: "Bình gốm hoa nâu khắc chìm họa tiết sen",
    titleEn: "Brown-Glazed Ceramic Jar with Incised Lotus Motifs",
    summaryVi: "Hiện vật 3D với các điểm hotspot phân tích nét khắc chìm hoa sen, lá cúc và phần diễn giải học thuật.",
    summaryEn: "3D vessel with interactive hotspots separating confirmed decorative carving techniques from scholarly interpretations.",
    bodyVi:
      "Gốm hoa nâu sử dụng kỹ thuật khắc nét chìm trên nền men trắng ngà rồi tô men sắt màu nâu sẫm. Hồ sơ tách bạch phần hoa văn quan sát trực tiếp và phần ý nghĩa biểu tượng được giới nghiên cứu đề xuất.",
    bodyEn:
      "Brown-patterned stoneware combining ivory slip, incised lotus bands, and iron-brown glaze infill.",
    periodLabel: "Thời Trần",
    startYear: 1225,
    endYear: 1400,
    fidelityType: "RECONSTRUCTION",
    assumptions: "Phục dựng bề mặt họa tiết dựa trên bản dập hoa văn và ảnh tư liệu nhiều góc.",
    materials: ["gom"],
    aliases: ["gom hoa nau", "hoa sen", "thoi tran"],
    credit: "Tư liệu Gốm Hoa Nâu — Phục dựng 3D",
    dimensionsNote: "Cao ~34 cm (theo hồ sơ tham khảo)",
    dimensionsVerified: true,
    sourceTitle: "Nghệ thuật trang trí gốm hoa nâu thế kỷ XIII–XIV",
    sourceOrg: "Viện Mỹ thuật & Bảo tàng",
    sourceExcerpt: "Đề tài hoa sen trên gốm hoa nâu thường gắn với ảnh hưởng mỹ thuật Phật giáo thời Lý – Trần nhưng cũng mang tính trang trí dân gian khỏe khoắn.",
    suggestedQuestions: [
      "Kỹ thuật tạo màu nâu trên bình gốm này là gì?",
      "Ý nghĩa hoa sen có phải kết luận duy nhất không?",
    ],
    hotspots: [
      {
        titleVi: "Băng cánh sen khắc chìm",
        titleEn: "Incised Lotus Band",
        textVi: "Các cánh sen xếp lớp đều quanh vai bình, đường khắc dứt khoát trước khi phủ men.",
        textEn: "Repeating incised lotus petals encircling the shoulder prior to glaze application.",
        nodePath: "Mesh_LotusBand",
        pos: [0.28, 0.62, 0.18],
      },
      {
        titleVi: "Nền men trắng ngà & tô nâu",
        titleEn: "Ivory Slip & Iron-Brown Fill",
        textVi: "Sự tương phản mạnh giữa nền trắng ngà và men nâu sắt tạo chiều sâu thị giác.",
        textEn: "Strong tonal contrast between pale slip and dark iron-oxide glaze.",
        nodePath: "Mesh_Body",
        pos: [-0.24, 0.36, 0.25],
      },
    ],
  },
  {
    code: "HV06",
    slug: "mang-cham-go-phu-dieu-rong-may",
    zone: "K2",
    is3D: true,
    titleVi: "Mảng chạm gỗ phù điêu mây và hoa lá",
    titleEn: "Carved Wooden Relief Panel (Clouds & Foliage)",
    summaryVi: "Mô hình 3D mảng chạm khắc kiến trúc cổ, làm nổi bật độ sâu đục kênh bong và tầng lớp bố cục.",
    summaryEn: "3D relief study demonstrating multi-layered undercut woodcarving depth and composition.",
    bodyVi:
      "Mảng chạm gỗ cho thấy kỹ thuật chạm nổi kết hợp chạm lộng (kênh bong) nhiều lớp. Hồ sơ trình bày rõ những chi tiết đã được xác minh về cấu trúc kiến trúc đình làng và tránh suy diễn biểu tượng thiếu căn cứ.",
    bodyEn:
      "Demonstrates layered undercut woodcarving from traditional communal hall architecture, avoiding unsupported symbolic speculation.",
    periodLabel: "Thế kỷ XVII – XVIII",
    startYear: 1601,
    endYear: 1800,
    fidelityType: "RECONSTRUCTION",
    assumptions: "Phục dựng hình học phù điêu 3 lớp nhằm thể hiện chiều sâu ánh sáng xiên.",
    materials: ["go"],
    aliases: ["cham go", "phu dieu", "kientruc dinh"],
    credit: "Lưu trữ Kiến trúc Gỗ Cổ Truyền",
    dimensionsNote: "Rộng ~65 cm × Cao ~28 cm (tham chiếu)",
    dimensionsVerified: false,
    sourceTitle: "Kỹ thuật chạm khắc gỗ kiến trúc dân gian Bắc Bộ",
    sourceOrg: "Trung tâm Bảo tồn Di sản Kiến trúc",
    sourceExcerpt: "Kỹ thuật chạm kênh bong tạo khoảng hở xuyên sáng phía sau lớp họa tiết nổi, giúp mảng gỗ nhẹ và sinh động dưới ánh sáng tự nhiên.",
    suggestedQuestions: [
      "Kỹ thuật chạm kênh bong được thể hiện ở đâu trên mảng gỗ?",
    ],
    hotspots: [
      {
        titleVi: "Lớp chạm nổi tiền cảnh",
        titleEn: "Foreground Relief Layer",
        textVi: "Các dải vân mây uốn lượn nằm ở lớp ngoài cùng đón ánh sáng trực tiếp.",
        textEn: "Curving cloud scrolls carved in the outermost plane catch directional light.",
        nodePath: "Mesh_ReliefFront",
        pos: [0, 0.45, 0.22],
      },
      {
        titleVi: "Khoảng lộng nền sau",
        titleEn: "Undercut Background Void",
        textVi: "Phần nền được đục sâu tách khối, tạo bóng đổ tự nhiên làm nổi khối chạm.",
        textEn: "Deep undercut recesses separate foreground motifs from the backing frame.",
        nodePath: "Mesh_ReliefBack",
        pos: [0.3, 0.35, -0.05],
      },
    ],
  },
  {
    code: "HV07",
    slug: "mau-det-tho-cam-truyen-thong",
    zone: "K2",
    is3D: false,
    titleVi: "Mẫu dệt thổ cẩm hoa văn hình học",
    titleEn: "Traditional Handwoven Brocade Geometric Textile",
    summaryVi: "Hồ sơ 2D ghi nhận đầy đủ nghệ nhân/cộng đồng sáng tạo và kỹ thuật cài sợi trên khung cửi thủ công.",
    summaryEn: "2D textile archive crediting artisan community provenance and supplementary-weft loom techniques.",
    bodyVi:
      "Tài liệu ghi nhận xuất xứ mẫu dệt và mô tả cấu trúc hoa văn quả trám, sóng nước tạo thành từ sợi nhuộm màu tự nhiên, bảo đảm tôn trọng quyền ghi công cộng đồng.",
    bodyEn:
      "Documents geometric diamond and wave motifs woven with natural-dyed threads, preserving community attribution.",
    periodLabel: "Di sản thủ công truyền thống",
    startYear: 1900,
    endYear: 2020,
    fidelityType: "SCAN",
    assumptions: null,
    materials: ["vai-soi"],
    aliases: ["tho cam", "det thu cong"],
    credit: "Ghi công cộng đồng nghệ nhân dệt thủ công (quyền hiển thị có kiểm duyệt)",
    dimensionsNote: "Khổ vải 42 cm",
    dimensionsVerified: true,
    sourceTitle: "Kỹ thuật dệt hoa văn hình học trên khung cửi truyền thống",
    sourceOrg: "Bảo tàng Văn hóa Các Dân tộc",
    sourceExcerpt: "Hoa văn hình học lặp lại trên thổ cẩm được tạo bằng cách gài chỉ màu bổ sung trực tiếp vào từng hàng sợi dọc.",
    suggestedQuestions: [
      "Hoa văn trên vải thổ cẩm được tạo thành bằng kỹ thuật dệt nào?",
    ],
  },
  {
    code: "HV08",
    slug: "vat-trang-tri-dau-dao-kien-truc",
    zone: "K2",
    is3D: false,
    titleVi: "Đầu đao và ngói ống trang trí mái kiến trúc cổ",
    titleEn: "Architectural Roof Finial & Glazed Eave Tile",
    summaryVi: "Tư liệu 2D liên hệ chi tiết trang trí đất nung với cấu trúc bộ mái cong truyền thống.",
    summaryEn: "2D architectural plate linking terracotta roof ornaments to traditional curved timber roof framing.",
    bodyVi:
      "Ảnh và bản vẽ giải thích vị trí lắp đặt đầu ngói ống và con giống trang trí trên bờ nóc, bờ chảy của kiến trúc truyền thống.",
    bodyEn:
      "Shows where eave tiles and ridge finials sit on traditional multi-tiered tiled roofs.",
    periodLabel: "Thế kỷ XVI – XIX",
    startYear: 1501,
    endYear: 1900,
    fidelityType: "SCAN",
    assumptions: null,
    materials: ["dat-nung", "gom"],
    aliases: ["ngoi ong", "dau dao", "trang tri mai"],
    credit: "Hồ sơ Tư liệu Kiến trúc Cổ",
    dimensionsNote: "Đường kính mặt ngói ~14 cm",
    dimensionsVerified: true,
    sourceTitle: "Cấu kiện đất nung trang trí mái kiến trúc cổ Việt Nam",
    sourceOrg: "Viện Bảo tồn Di tích",
    sourceExcerpt: "Đầu ngói ống vừa che kín khe tiếp giáp chống dột mưa vừa tạo nhịp điệu trang trí dọc diềm mái.",
    suggestedQuestions: [
      "Đầu ngói ống có công dụng kỹ thuật gì ngoài trang trí?",
    ],
  },
  {
    code: "HV09",
    slug: "trang-phuc-ao-ngu-than-mannequin",
    zone: "K3",
    is3D: true,
    titleVi: "Áo ngũ thân truyền thống trên mannequin tĩnh",
    titleEn: "Traditional Five-Panel Tunic (Ao Ngu Than) on Static Form",
    summaryVi: "Mô hình 3D tĩnh thể hiện phom dáng 5 thân áo, cổ đứng và hàng khuy cài bên nách phải.",
    summaryEn: "Static 3D garment reconstruction highlighting the five-panel cut, standing collar, and right-side fasteners.",
    bodyVi:
      "Mô hình trình bày phom dáng trang phục truyền thống ở tư thế tĩnh (không mô phỏng vải bay động ở P0), giúp người xem quan sát đường ghép thân trước/sau và cổ áo.",
    bodyEn:
      "Static silhouette reconstruction focusing on panel seams, standing collar geometry, and side button placement.",
    periodLabel: "Thế kỷ XIX – đầu XX",
    startYear: 1802,
    endYear: 1945,
    fidelityType: "RECONSTRUCTION",
    assumptions: "Dựng trên mannequin tĩnh chuẩn hóa; không áp dụng mô phỏng vật lý vải mềm thời gian thực.",
    materials: ["vai-soi"],
    aliases: ["ao ngu than", "trang phuc co", "ao dai truyen thong"],
    credit: "Tư liệu Trang phục Truyền thống — Dựng hình 3D tĩnh",
    dimensionsNote: "Tỷ lệ cơ thể mannequin 1:1 tham chiếu",
    dimensionsVerified: false,
    sourceTitle: "Cấu trúc cắt may áo ngũ thân Việt Nam",
    sourceOrg: "Tư liệu Nghiên cứu Trang phục Truyền thống",
    sourceExcerpt: "Áo ngũ thân gồm hai thân trước, hai thân sau ghép sống giữa và một thân con lót bên trong, cài năm khuy dọc cổ và sườn phải.",
    suggestedQuestions: [
      "Vì sao trang phục này được gọi là áo ngũ thân?",
    ],
    hotspots: [
      {
        titleVi: "Cổ đứng & Hàng khuy sườn phải",
        titleEn: "Standing Collar & Side Fasteners",
        textVi: "Cổ áo ôm nhẹ kết hợp hàng khuy cài chếch từ cổ xuống sườn phải.",
        textEn: "Low standing collar leading into five fasteners along the right side.",
        nodePath: "Mesh_Collar",
        pos: [0.12, 0.88, 0.14],
      },
      {
        titleVi: "Đường ghép sống áo năm thân",
        titleEn: "Five-Panel Seam Structure",
        textVi: "Đường sống giữa chạy dọc mặt trước và sau thể hiện cách ghép khổ vải dệt hẹp xưa.",
        textEn: "Center seam reflects traditional narrow handloom silk widths.",
        nodePath: "Mesh_Panels",
        pos: [0, 0.45, 0.2],
      },
    ],
  },
  {
    code: "HV10",
    slug: "dan-bau-nhac-cu-doc-huyen-cam",
    zone: "K3",
    is3D: true,
    titleVi: "Đàn bầu (Độc huyền cầm) — Cấu tạo hộp cộng hưởng",
    titleEn: "Dan Bau Monochord — Resonator & Bending Rod Assembly",
    summaryVi: "Mô hình 3D nhạc cụ dây đơn với hotspot giải thích bầu vang, cần uốn và dây đàn tạo âm bồi.",
    summaryEn: "3D monochord instrument detailing soundbox, flexible bending rod, and harmonic node playing.",
    bodyVi:
      "Đàn bầu chỉ có một dây căng nối từ trục lên dây ở đầu hộp cộng hưởng đến cần đàn đàn hồi bằng sừng/tre. Người chơi gảy vào điểm chia dây tạo âm bồi và uốn cần đàn để luyến cao độ.",
    bodyEn:
      "A single-string zither combining a hollow wooden soundbox, gourd-shaped resonance bell, and flexible pitch-bending rod.",
    periodLabel: "Nhạc cụ dân tộc truyền thống",
    startYear: 1700,
    endYear: 2020,
    fidelityType: "RECONSTRUCTION",
    assumptions: "Dựng hình khối chi tiết cần đàn, hộp gỗ và bầu đàn theo bản vẽ kích thước phổ biến.",
    materials: ["go", "dong"],
    aliases: ["dan bau", "doc huyen cam", "nhac cu"],
    credit: "Kho tư liệu Âm nhạc Dân tộc Việt Nam",
    dimensionsNote: "Chiều dài hộp đàn ~105 cm",
    dimensionsVerified: true,
    sourceTitle: "Cấu trúc âm học và kỹ thuật diễn tấu Đàn Bầu",
    sourceOrg: "Viện Âm nhạc",
    sourceExcerpt: "Âm sắc đặc trưng của đàn bầu được tạo từ các điểm nút âm bồi (harmonics) kết hợp thay đổi sức căng dây qua cần đàn dẻo.",
    suggestedQuestions: [
      "Đàn bầu chỉ có một dây thì thay đổi cao độ bằng cách nào?",
    ],
    hotspots: [
      {
        titleVi: "Bầu cộng hưởng & Cần đàn",
        titleEn: "Resonance Bell & Bending Rod",
        textVi: "Cần đàn đàn hồi cho phép kéo chùng hoặc căng dây mượt mà tạo tiếng luyến đặc trưng.",
        textEn: "Flexible rod alters string tension smoothly for microtonal pitch bends.",
        nodePath: "Mesh_Rod",
        pos: [-0.42, 0.48, 0.08],
      },
      {
        titleVi: "Hộp đàn gỗ mặt cộng hưởng",
        titleEn: "Wooden Soundbox",
        textVi: "Thân hộp rỗng khuếch đại rung động từ ngựa đàn và truyền qua bầu vang.",
        textEn: "Hollow wooden chamber amplifies harmonic vibrations from the single string.",
        nodePath: "Mesh_Soundbox",
        pos: [0.15, 0.22, 0.12],
      },
    ],
  },
  {
    code: "HV11",
    slug: "coi-gia-va-nong-cu-truyen-thong",
    zone: "K3",
    is3D: false,
    titleVi: "Nông cụ chế biến lúa gạo truyền thống",
    titleEn: "Traditional Rice Processing Implements",
    summaryVi: "Tư liệu 2D giới thiệu cấu tạo, công dụng đã xác minh của cối xay, giần sàng và phần tư liệu chưa rõ niên đại khởi nguồn.",
    summaryEn: "2D archive covering documented rice-milling tools while clearly marking unverified origin dates.",
    bodyVi:
      "Hồ sơ mô tả chức năng bóc vỏ trấu, sàng tách tấm cám và lưu ý trung thực các biến thể địa phương chưa có mốc năm khởi đầu cố định.",
    bodyEn:
      "Documents husking and winnowing workflows across rural regions while clearly indicating uncertain historical origin dates.",
    periodLabel: "Sinh hoạt nông nghiệp truyền thống",
    startYear: null,
    endYear: null,
    fidelityType: "SCAN",
    assumptions: null,
    materials: ["go", "da"],
    aliases: ["coi xay lua", "nong cu", "sinh hoat"],
    credit: "Lưu trữ Nông cụ Cổ Truyền",
    dimensionsNote: null,
    dimensionsVerified: false,
    sourceTitle: "Công cụ chế biến thóc gạo vùng đồng bằng Việt Nam",
    sourceOrg: "Bảo tàng Dân tộc học",
    sourceExcerpt: "Cối xay lúa bằng tre đan trát đất trộn muối và nêm gỗ giúp tách vỏ trấu mà giữ nguyên tỷ lệ hạt gạo.",
    suggestedQuestions: [
      "Hồ sơ này ghi nhận những điểm nào chưa xác định rõ?",
    ],
  },
  {
    code: "HV12",
    slug: "tien-co-va-vat-giao-thuong-bien",
    zone: "K3",
    is3D: false,
    titleVi: "Tiền đồng đúc và gốm giao thương thương cảng cổ",
    titleEn: "Cast Bronze Coins & Maritime Trade Ceramics",
    summaryVi: "Hồ sơ 2D về bối cảnh trao đổi hàng hóa tại các thương cảng cổ, tránh suy diễn quy nạp một chiều.",
    summaryEn: "2D historical dossier on maritime port exchange networks, contextualizing trade artifacts carefully.",
    bodyVi:
      "Tài liệu cho thấy dấu tích giao lưu kinh tế – văn hóa qua đường biển và đường sông, lưu ý rõ rằng một nhóm hiện vật không đại diện cho toàn bộ một nền văn hóa.",
    bodyEn:
      "Examines maritime and riverine trade contacts while emphasizing that isolated finds do not represent an entire culture monolithically.",
    periodLabel: "Thế kỷ XV – XVII",
    startYear: 1401,
    endYear: 1700,
    fidelityType: "SCAN",
    assumptions: null,
    materials: ["dong", "gom"],
    aliases: ["tien co", "giao thuong", "thuong cang"],
    credit: "Tư liệu Thương cảng Cổ Việt Nam",
    dimensionsNote: "Đường kính đồng tiền ~2,4 cm",
    dimensionsVerified: true,
    sourceTitle: "Mạng lưới giao thương gốm và tiền tệ khu vực thế kỷ XV–XVII",
    sourceOrg: "Lưu trữ Lịch sử Kinh tế Biển",
    sourceExcerpt: "Gốm Chu Đậu và tiền đồng lưu thông cho thấy sự kết nối chặt chẽ giữa sản xuất thủ công nội địa và tuyến hàng hải khu vực.",
    suggestedQuestions: [
      "Hiện vật giao thương cho biết điều gì về kết nối khu vực?",
    ],
  },
];

export function createSeedMuseumData(): MuseumStoreData {
  const nowIso = "2026-12-09T00:00:00.000Z";
  const futureRights = "2028-12-31T23:59:59.000Z";
  const adminPassHash = sha256Hex("Admin@Bt3d2026!");
  const staffPassHash = sha256Hex("Staff@Bt3d2026!");

  const staffUsers = [
    { id: STAFF_IDS.ADMIN, email: "admin@baotang3d.vn", name: "Nguyễn Quản Trị", passwordHash: adminPassHash, twoFactorEnabled: true, totpSecret: "JBSWY3DPEHPK3PXP", disabledAt: null },
    { id: STAFF_IDS.EDITOR, email: "editor@baotang3d.vn", name: "Trần Biên Tập", passwordHash: staffPassHash, twoFactorEnabled: true, totpSecret: "JBSWY3DPEHPK3PXQ", disabledAt: null },
    { id: STAFF_IDS.REVIEWER, email: "reviewer@baotang3d.vn", name: "Lê Thẩm Định", passwordHash: staffPassHash, twoFactorEnabled: true, totpSecret: "JBSWY3DPEHPK3PXR", disabledAt: null },
    { id: STAFF_IDS.PUBLISHER, email: "publisher@baotang3d.vn", name: "Phạm Phát Hành", passwordHash: staffPassHash, twoFactorEnabled: true, totpSecret: "JBSWY3DPEHPK3PXS", disabledAt: null },
    { id: STAFF_IDS.OPERATOR, email: "operator@baotang3d.vn", name: "Vũ Vận Hành", passwordHash: staffPassHash, twoFactorEnabled: true, totpSecret: "JBSWY3DPEHPK3PXT", disabledAt: null },
  ];

  const roleAssignments = [
    { id: "ra_01", userId: STAFF_IDS.ADMIN, exhibitionId: null, role: "ADMIN" as const, active: true },
    { id: "ra_02", userId: STAFF_IDS.EDITOR, exhibitionId: EXHIBITION_ID, role: "EDITOR" as const, active: true },
    { id: "ra_03", userId: STAFF_IDS.REVIEWER, exhibitionId: EXHIBITION_ID, role: "REVIEWER" as const, active: true },
    { id: "ra_04", userId: STAFF_IDS.PUBLISHER, exhibitionId: EXHIBITION_ID, role: "PUBLISHER" as const, active: true },
    { id: "ra_05", userId: STAFF_IDS.OPERATOR, exhibitionId: EXHIBITION_ID, role: "OPERATOR" as const, active: true },
  ];

  const rooms = [
    { id: "50000000-0000-4000-8000-000000000001", exhibitionId: EXHIBITION_ID, stableCode: "K1" },
    { id: "50000000-0000-4000-8000-000000000002", exhibitionId: EXHIBITION_ID, stableCode: "K2" },
    { id: "50000000-0000-4000-8000-000000000003", exhibitionId: EXHIBITION_ID, stableCode: "K3" },
  ];

  const roomDefs = [
    {
      roomId: rooms[0]!.id,
      revId: "51000000-0000-4000-8000-000000000001",
      title: "Khu 1: Vật liệu và kỹ thuật",
      desc: "Khám phá vật liệu đồng, gốm, đá và kỹ thuật chế tác khuôn đúc truyền thống.",
      bounds: { min: [-12, 0, -10] as [number, number, number], max: [12, 6, 10] as [number, number, number] },
      centerX: 0,
    },
    {
      roomId: rooms[1]!.id,
      revId: "51000000-0000-4000-8000-000000000002",
      title: "Khu 2: Hoa văn và ý nghĩa",
      desc: "Quan sát chi tiết trang trí trên gốm hoa nâu, chạm gỗ, dệt thổ cẩm và phân biệt giữa mô tả với diễn giải.",
      bounds: { min: [-12, 0, -10] as [number, number, number], max: [12, 6, 10] as [number, number, number] },
      centerX: 0,
    },
    {
      roomId: rooms[2]!.id,
      revId: "51000000-0000-4000-8000-000000000003",
      title: "Khu 3: Đời sống và giao lưu",
      desc: "Trang phục, nhạc cụ dân tộc, nông cụ và dấu tích giao thương lịch sử.",
      bounds: { min: [-12, 0, -10] as [number, number, number], max: [12, 6, 10] as [number, number, number] },
      centerX: 0,
    },
  ];

  const roomRevisions = roomDefs.map((r) => ({
    id: r.revId,
    roomId: r.roomId,
    revisionNo: 1,
    locale: "vi" as const,
    title: r.title,
    description: r.desc,
    bounds: r.bounds,
    status: "APPROVED" as const,
    contentHash: computeCanonicalHash({ title: r.title, bounds: r.bounds }),
    rowVersion: 1,
  }));

  const waypoints = roomDefs.flatMap((r, rIdx) => {
    const wp1 = `wp_${rIdx + 1}_entry`;
    const wp2 = `wp_${rIdx + 1}_focus_a`;
    const wp3 = `wp_${rIdx + 1}_focus_b`;
    return [
      {
        id: wp1,
        roomRevisionId: r.revId,
        code: `WP${rIdx + 1}A`,
        label: `Cửa vào ${r.title}`,
        position: [0, 1.6, 7.2] as [number, number, number],
        target: [0, 1.1, 0] as [number, number, number],
        adjacencyIds: [wp2, wp3],
        order: 1,
      },
      {
        id: wp2,
        roomRevisionId: r.revId,
        code: `WP${rIdx + 1}B`,
        label: `Bệ trung tâm trái (${r.title})`,
        position: [-3.2, 1.5, 3.0] as [number, number, number],
        target: [-3.2, 1.0, -0.5] as [number, number, number],
        adjacencyIds: [wp1, wp3],
        order: 2,
      },
      {
        id: wp3,
        roomRevisionId: r.revId,
        code: `WP${rIdx + 1}C`,
        label: `Bệ trung tâm phải (${r.title})`,
        position: [3.2, 1.5, 3.0] as [number, number, number],
        target: [3.2, 1.0, -0.5] as [number, number, number],
        adjacencyIds: [wp1, wp2],
        order: 3,
      },
    ];
  });

  const artifacts = ARTIFACT_SPECS.map((s, i) => ({
    id: `60000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    exhibitionId: EXHIBITION_ID,
    stableCode: s.code,
    slug: s.slug,
    zoneCode: s.zone,
    archivedAt: null,
  }));

  const artifactRevisions: ArtifactRevisionRecord[] = [];
  const sources: SourceRevisionRecord[] = [];
  const claims: MuseumStoreData["claims"] = [];
  const rights: RightsRecordEntry[] = [];
  const assetVersions: AssetVersionRecord[] = [];
  const hotspotSets: HotspotSetRecord[] = [];
  const cameraPresets: MuseumStoreData["cameraPresets"] = [];
  const placements: MuseumStoreData["placements"] = [];
  const translations: MuseumStoreData["translations"] = [];
  const knowledgeChunks: KnowledgeChunkRecord[] = [];

  const roomOrderCounter: Record<string, number> = { K1: 0, K2: 0, K3: 0 };

  ARTIFACT_SPECS.forEach((s, i) => {
    const idxStr = String(i + 1).padStart(12, "0");
    const artifactId = artifacts[i]!.id;
    const revId = `61000000-0000-4000-8000-${idxStr}`;
    const srcId = `70000000-0000-4000-8000-${idxStr}`;
    const srcRevId = `71000000-0000-4000-8000-${idxStr}`;
    const rightsId = `72000000-0000-4000-8000-${idxStr}`;
    const assetVerId = `80000000-0000-4000-8000-${idxStr}`;

    const contentHash = computeCanonicalHash({
      code: s.code,
      title: s.titleVi,
      body: s.bodyVi,
      periodLabel: s.periodLabel,
    });

    artifactRevisions.push({
      id: revId,
      artifactId,
      revisionNo: 1,
      locale: "vi",
      title: s.titleVi,
      summary: s.summaryVi,
      body: s.bodyVi,
      periodLabel: s.periodLabel,
      startYear: s.startYear,
      endYear: s.endYear,
      calendarConvention: "astronomical",
      uncertainty: s.dimensionsVerified ? null : "tham chiếu tư liệu",
      fidelityType: s.fidelityType,
      assumptions: s.assumptions,
      repository: s.sourceOrg,
      collectionCode: `BT3D-${s.code}`,
      credit: s.credit,
      suggestedQuestions: s.suggestedQuestions,
      dimensionsNote: s.dimensionsNote,
      dimensionsVerified: s.dimensionsVerified,
      materialCodes: s.materials,
      aliases: s.aliases,
      status: "APPROVED",
      contentHash,
      rowVersion: 1,
      authorId: STAFF_IDS.EDITOR,
      createdAt: nowIso,
    });

    sources.push({
      id: srcRevId,
      sourceId: srcId,
      ownerOrg: s.sourceOrg,
      canonicalUrl: `https://baotang3d.vn/nguon/${s.code.toLowerCase()}`,
      revisionNo: 1,
      title: s.sourceTitle,
      approvedText: `${s.sourceExcerpt} ${s.bodyVi}`,
      locatorMap: {
        loc_01: "Mục tổng quan kỹ thuật và chất liệu (tr. 12–14)",
        loc_02: "Ghi chú đối chiếu niên đại và xuất xứ (tr. 15)",
      },
      contentHash: sha256Hex(`${s.sourceTitle}:${s.sourceExcerpt}`),
      status: "APPROVED",
    });

    claims.push({
      id: `clm_${s.code}_01`,
      artifactRevisionId: revId,
      claimKey: "material_and_technique",
      claimText: s.sourceExcerpt,
      sourceRevisionId: srcRevId,
      locatorId: "loc_01",
      stance: "SUPPORTING",
    });

    rights.push({
      id: rightsId,
      subjectType: "ARTIFACT",
      subjectId: artifactId,
      evidenceKey: `rights/${s.code}_clearance_v1.pdf`,
      reviewDueAt: futureRights,
      status: "APPROVED",
      rowVersion: 1,
      grants: [
        { purpose: "display", allowed: true, validUntil: futureRights },
        { purpose: "distribute", allowed: true, validUntil: futureRights },
        { purpose: "embed", allowed: true, validUntil: futureRights },
        { purpose: "sendToProvider", allowed: true, validUntil: futureRights },
        { purpose: "audio", allowed: true, validUntil: futureRights },
        { purpose: "modify", allowed: s.fidelityType !== "SCAN", validUntil: futureRights },
      ],
    });

    const renditions = s.is3D
      ? [
          {
            level: "LOW" as const,
            immutableKey: `derived/${s.code.toLowerCase()}-low.glb`,
            hash: sha256Hex(`${s.code}:low`),
            bytes: 420_000,
          },
          {
            level: "HIGH" as const,
            immutableKey: `derived/${s.code.toLowerCase()}-high.glb`,
            hash: sha256Hex(`${s.code}:high`),
            bytes: 1_250_000,
          },
          {
            level: "POSTER" as const,
            immutableKey: `derived/${s.code.toLowerCase()}-poster.svg`,
            hash: sha256Hex(`${s.code}:poster`),
            bytes: 18_000,
          },
        ]
      : [
          {
            level: "POSTER" as const,
            immutableKey: `derived/${s.code.toLowerCase()}-poster.svg`,
            hash: sha256Hex(`${s.code}:poster`),
            bytes: 18_000,
          },
        ];

    assetVersions.push({
      id: assetVerId,
      assetId: `81000000-0000-4000-8000-${idxStr}`,
      exhibitionId: EXHIBITION_ID,
      kind: s.is3D ? "MODEL_3D" : "IMAGE",
      masterKey: `master/${s.code.toLowerCase()}-master.${s.is3D ? "glb" : "png"}`,
      masterHash: sha256Hex(`${s.code}:master`),
      rightsId,
      scaleStatus: s.dimensionsVerified ? "VERIFIED_METRIC" : "ILLUSTRATIVE",
      bounds: { min: [-0.6, 0, -0.6], max: [0.6, 1.1, 0.6] },
      unitScale: 1,
      status: "APPROVED",
      metrics: {
        triangleCount: s.is3D ? 28_500 : 0,
        drawCallsEstimate: s.is3D ? 3 : 1,
        textureCount: s.is3D ? 2 : 1,
        maxTextureSize: 1024,
      },
      approvedExtensions: s.is3D ? ["EXT_meshopt_compression", "EXT_texture_webp"] : [],
      renditions,
    });

    if (s.hotspots && s.hotspots.length > 0) {
      hotspotSets.push({
        id: `hs_set_${s.code}`,
        assetVersionId: assetVerId,
        contentHash: computeCanonicalHash(s.hotspots),
        status: "APPROVED",
        rowVersion: 1,
        hotspots: s.hotspots.map((h, hIdx) => ({
          id: `hs_${s.code}_${hIdx + 1}`,
          nodePath: h.nodePath,
          localPosition: h.pos,
          normal: [0, 0.3, 0.95],
          imageAssetVersionId: null,
          sourceRefs: [srcRevId],
          labels: {
            vi: { title: h.titleVi, text: h.textVi, sourceRevisionId: srcRevId },
            en: { title: h.titleEn, text: h.textEn, sourceRevisionId: srcRevId },
          },
        })),
      });
    }

    const roomRev = roomDefs.find((rd) =>
      (s.zone === "K1" && rd.roomId === rooms[0]!.id) ||
      (s.zone === "K2" && rd.roomId === rooms[1]!.id) ||
      (s.zone === "K3" && rd.roomId === rooms[2]!.id),
    )!;
    roomOrderCounter[s.zone] = (roomOrderCounter[s.zone] ?? 0) + 1;
    const orderInRoom = roomOrderCounter[s.zone]!;
    const xPos = (orderInRoom - 2.5) * 2.6;
    const presetId = `cp_${s.code}`;
    cameraPresets.push({
      id: presetId,
      roomRevisionId: roomRev.revId,
      assetVersionId: null,
      name: `Góc nhìn ${s.code}: ${s.titleVi}`,
      position: [xPos, 1.55, 2.7],
      target: [xPos, 0.95, -0.5],
      fov: 45,
      limits: { minDistance: 1.2, maxDistance: 6.5, minPolarAngle: 0.2, maxPolarAngle: 1.45 },
    });

    placements.push({
      id: `plc_${s.code}`,
      roomRevisionId: roomRev.revId,
      artifactRevisionId: revId,
      assetVersionId: assetVerId,
      cameraPresetId: presetId,
      transform: {
        position: [xPos, 0.85, -0.5],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
      },
      order: orderInRoom,
    });

    translations.push({
      id: `tr_${s.code}_en`,
      subjectKind: "ARTIFACT",
      subjectId: artifactId,
      baseRevisionId: revId,
      baseContentHash: contentHash,
      targetLocale: "en",
      title: s.titleEn,
      summary: s.summaryEn,
      body: s.bodyEn,
      translatedFields: { periodLabel: s.periodLabel },
      status: "APPROVED",
      rowVersion: 1,
    });

    // Two knowledge chunks per artifact (overview + technical/source detail)
    const chunkTexts = [
      { loc: "loc_01", txt: `${s.titleVi} (${s.code} - ${s.periodLabel}): ${s.sourceExcerpt}` },
      { loc: "loc_02", txt: `${s.titleVi}: ${s.bodyVi} ${s.assumptions ? `Lưu ý phục dựng: ${s.assumptions}` : ""}`.trim() },
    ];
    chunkTexts.forEach((c, cIdx) => {
      knowledgeChunks.push({
        id: `chk_${s.code}_${cIdx + 1}`,
        generationId: GEN_ID,
        exhibitionId: EXHIBITION_ID,
        artifactRevisionId: revId,
        sourceRevisionId: srcRevId,
        sourceTitle: s.sourceTitle,
        locatorId: c.loc,
        locale: "vi",
        text: c.txt,
        normalizedText: normalizeVietnamese(c.txt),
        embedding: buildDeterministicEmbedding(c.txt),
        sendToProvider: true,
      });
    });
  });

  const threeDIndices = ARTIFACT_SPECS.map((s, idx) => ({ s, idx })).filter((x) => x.s.is3D);
  const tourSteps = threeDIndices.slice(0, 6).map((item, stepIdx) => ({
    stepNo: stepIdx + 1,
    artifactRevisionId: artifactRevisions[item.idx]!.id,
    cameraPresetId: `cp_${item.s.code}`,
    scriptRevisionId: `scr_tour_${stepIdx + 1}`,
    narrationSummary: `${item.s.titleVi}: ${item.s.summaryVi}`,
  }));

  const scripts = tourSteps.map((st, idx) => ({
    id: st.scriptRevisionId!,
    locale: "vi" as const,
    text: `Điểm dừng ${idx + 1}/6 — ${st.narrationSummary}`,
    sourceRefs: [sources[threeDIndices[idx]!.idx]!.id],
    status: "APPROVED" as const,
  }));

  const tourTitle = "Hành trình Di sản Việt Nam: Từ Kỹ thuật Chế tác đến Đời sống";
  const tours = [
    {
      id: "90000000-0000-4000-8000-000000000001",
      tourId: "90000000-0000-4000-8000-000000000001",
      exhibitionId: EXHIBITION_ID,
      slug: "hanh-trinh-di-san-6-diem",
      revisionNo: 1,
      locale: "vi" as const,
      title: tourTitle,
      learningObjective:
        "Phân biệt được 3 nhóm vật liệu-kỹ thuật, nhận diện hoa văn có căn cứ sử liệu và hiểu nguyên tắc tách bạch bản gốc với mô hình minh họa.",
      estimatedDurationSeconds: 720,
      contentHash: computeCanonicalHash({ tourTitle, steps: tourSteps }),
      status: "APPROVED" as const,
      rowVersion: 1,
      steps: tourSteps,
    },
  ];

  const quizzes = [
    {
      id: "qz_01",
      exhibitionId: EXHIBITION_ID,
      tourId: tours[0]!.tourId,
      locale: "vi" as const,
      title: "Ôn tập Tour 6 điểm: Vật liệu, Hoa văn & Đời sống",
      contentHash: sha256Hex("qz_01_v1"),
      status: "APPROVED" as const,
      rowVersion: 1,
      questions: [
        {
          id: "q_01",
          prompt: "Hồ sơ HV01 (Trống đồng minh họa) thuộc mức độ trung thực nào trong hệ thống?",
          questionType: "SINGLE" as const,
          scoringMode: "EXACT_SET" as const,
          explanation: "HV01 là mô hình ILLUSTRATION phục vụ giảng dạy kỹ thuật đúc, tắt công cụ đo kích thước thật.",
          sourceRefs: [sources[0]!.id],
          options: [
            { id: "q1_o1", text: "ILLUSTRATION (Minh họa học thuật)", isCorrect: true },
            { id: "q1_o2", text: "SCAN (Quét laser trực tiếp bảo tàng)", isCorrect: false },
            { id: "q1_o3", text: "Bản đo chuẩn khảo cổ học 1:1", isCorrect: false },
          ],
        },
        {
          id: "q_02",
          prompt: "Chọn TẤT CẢ đặc điểm đúng về kỹ thuật gốm hoa nâu (HV05) và chạm gỗ kênh bong (HV06):",
          questionType: "MULTI" as const,
          scoringMode: "EXACT_SET" as const,
          explanation: "Gốm hoa nâu khắc chìm tô men sắt trên nền trắng ngà; chạm kênh bong đục tách lớp nền tạo chiều sâu.",
          sourceRefs: [sources[4]!.id, sources[5]!.id],
          options: [
            { id: "q2_o1", text: "Gốm hoa nâu dùng nét khắc chìm kết hợp tô men sắt nâu", isCorrect: true },
            { id: "q2_o2", text: "Chạm kênh bong tạo khoảng hở tách khối nền sau", isCorrect: true },
            { id: "q2_o3", text: "Cả hai đều sử dụng hợp kim đồng-thiếc đúc khuôn", isCorrect: false },
          ],
        },
      ],
    },
  ];

  const releases = [
    {
      id: RELEASE_ID,
      exhibitionId: EXHIBITION_ID,
      releaseNo: 1,
      state: "PUBLISHED" as const,
      manifestHash: sha256Hex("rel_01_manifest"),
      publishedAt: nowIso,
      replacedAt: null,
      withdrawnAt: null,
      artifactRevisionIds: artifactRevisions.map((a) => a.id),
      roomRevisionIds: roomRevisions.map((r) => r.id),
      tourRevisionIds: tours.map((t) => t.id),
      knowledgeGenerationId: GEN_ID,
    },
  ];

  const materials = [
    { code: "dong", labelVi: "Đồng & Hợp kim đồng", labelEn: "Bronze & Alloys" },
    { code: "gom", labelVi: "Gốm & Men cổ", labelEn: "Ceramics & Glaze" },
    { code: "da", labelVi: "Đá mài", labelEn: "Polished Stone" },
    { code: "go", labelVi: "Gỗ chạm khắc", labelEn: "Carved Wood" },
    { code: "dat-nung", labelVi: "Đất nung", labelEn: "Terracotta" },
    { code: "vai-soi", labelVi: "Vải sợi truyền thống", labelEn: "Traditional Textiles" },
  ];

  const budgetPeriods = [
    {
      id: "bp_daily_current",
      periodKey: new Date().toISOString().slice(0, 10),
      capUsd: 5.0,
      actualUsd: 0.04,
      reservedUsd: 0,
      currency: "USD" as const,
      rowVersion: 1,
    },
  ];

  return {
    staffUsers,
    roleAssignments,
    staffSessions: [],
    staffInvitations: [],
    exhibitions: [
      {
        id: EXHIBITION_ID,
        slug: "di-san-viet-nam",
        title: "Không gian Di sản Lịch sử & Văn hóa Việt Nam",
        titleEn: "Vietnamese History & Cultural Heritage 3D Exhibition",
        description:
          "Triển lãm số 3 phân khu giới thiệu 12 hồ sơ hiện vật tiêu biểu từ kỹ thuật chế tác, hoa văn trang trí đến đời sống và giao lưu, đi kèm trợ lý AI dẫn nguồn kiểm chứng.",
        descriptionEn:
          "A three-zone digital exhibition presenting 12 curated historical and cultural dossiers with interactive 3D models, 2D parity, and citation-verified AI assistance.",
        operatorName: "Bảo Tàng 3D — Dự án Công ty",
        activeReleaseId: RELEASE_ID,
        contentEpoch: 1,
        rowVersion: 1,
      },
    ],
    artifacts,
    artifactRevisions,
    materials,
    rooms,
    roomRevisions,
    cameraPresets,
    waypoints,
    placements,
    sources,
    claims,
    rights,
    assetVersions,
    hotspotSets,
    tours,
    scripts,
    audios: [],
    quizzes,
    translations,
    knowledgeChunks,
    reviews: [],
    releases,
    visitorSessions: [],
    aiRequests: [],
    feedbacks: [],
    deletionRequests: [],
    deletionJournals: [],
    budgetPeriods,
    budgetLedgers: [],
    jobs: [],
    auditEvents: [],
    analyticsEvents: [],
    rateLimitBuckets: [],
    uploadTickets: [],
  };
}
