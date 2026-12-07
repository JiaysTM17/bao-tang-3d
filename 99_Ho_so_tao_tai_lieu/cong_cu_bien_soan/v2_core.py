# This module revises report data only. It is not museum application code.
BYID={d['id']:d for d in DOCS}
def section(did,title):return next(x for x in BYID[did]['sections'] if x['title']==title)
def replace_section(did,title,*blocks):section(did,title)['blocks']=list(blocks)
def add_section(did,title,*blocks):BYID[did]['sections'].append(s(title,*blocks))
def replace_text(value,mapping):
    if isinstance(value,str):
        for a,b in mapping:value=value.replace(a,b)
        return value
    if isinstance(value,list):return [replace_text(x,mapping) for x in value]
    if isinstance(value,dict):return {k:replace_text(v,mapping) for k,v in value.items()}
    return value

SOURCES += [
('S21','Next.js','Authentication','https://nextjs.org/docs/app/guides/authentication','Phân biệt xác thực, phiên và phân quyền; dùng thư viện xác thực được duy trì.'),
('S22','Better Auth','Session management','https://better-auth.com/docs/concepts/session-management','Ứng viên thư viện cho phiên staff; thời hạn và cookie cache phải cấu hình riêng.'),
('S23','Better Auth','Two factor authentication','https://better-auth.com/docs/plugins/2fa','TOTP và mã khôi phục; phải thử luồng mất thiết bị và thu hồi phiên.'),
('S24','Amazon S3','Presigned URLs','https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html','URL ký có thể dùng lại đến khi hết hạn; không tự là quyền tải đúng một lần. Đối tác tương thích S3 cần kiểm riêng.')]
FEATURES=[tuple([x[0],'P0' if x[0] in ['F30','F32'] else x[1],*x[2:]]) for x in FEATURES]

FINDINGS=[
('RV01','Hiệu năng','12 MB ở 10 Mbps cần tối thiểu khoảng 9,6 giây truyền, chưa tính giải mã; không khớp mục tiêu 8 giây','Giới hạn tải để tương tác đầu ≤5 MB; 12 MB là tổng phòng tải dần','BT03; T33,T61'),
('RV02','Độ chi tiết','Danh mục chức năng có nhưng chưa đủ đầu vào, màn hình, lỗi và đầu ra để chia việc','Thêm đặc tả 32 chức năng P0/P1, màn hình, API và điều kiện chấp nhận','BT09'),
('RV03','API','Thiếu đăng xuất, quyền nhân sự, nguồn, room placement, tour, review và thao tác P1','Lập sổ endpoint có ID, quyền, payload và lỗi; không xem 19 route cũ là toàn bộ API','BT04, BT09'),
('RV04','Dữ liệu','Chưa có revision phòng, placement, hotspot label, audio, quiz attempt, quyền theo nguồn','Bổ sung bảng, khóa ngoại, cardinality và dữ liệu bất biến trong release','BT04'),
('RV05','Thu hồi asset','Chặn API không thu hồi được URL public còn cache','Origin private, cấp URL ngắn hạn sau kiểm quyền; phân biệt ngừng cấp và tệp đã tải','BT03, BT04; T62'),
('RV06','Phiên AI','contextEpoch và contentEpoch dễ bị hiểu là cùng giá trị','Tách số thứ tự UI và epoch server; kiểm cả release và nguồn ở admission/finalize','BT05; T63'),
('RV07','AI citation','Danh sách nguồn cuối câu chưa xác định nguồn hỗ trợ mệnh đề nào','Dùng answerBlocks với sourceChunkIds theo khối; kiểm cấu trúc và đánh giá ngữ nghĩa riêng','BT05; T64'),
('RV08','Thước đo AI','Công thức ghi recall@6 thực chất là tỷ lệ câu có đủ bằng chứng ở top 6','Đổi tên evidenceCoverage@6; thêm recall theo nhãn chunk nếu có nhãn đầy đủ','BT05, BT07; T65'),
('RV09','Chi phí','Reserve chưa bao trùm embedding câu hỏi, repair và attempt mất phản hồi','Ledger theo attempt, trần token, giá có phiên bản và reserve UNKNOWN','BT05; T66,T67'),
('RV10','Quyền riêng tư','Xóa phiên và báo sai để P1 trong khi P0 đã có AI','Đưa F30/F32 vào P0; xóa, tiếp nhận lỗi và quyền truy cập không phụ thuộc P1','BT01, BT02, BT06'),
('RV11','Lịch làm','600 giờ chưa phân bổ đủ dữ liệu, asset, nội dung, thẩm định và sửa lỗi','Tính lại 840 giờ/28 tuần; dự phòng 4–6 tuần; có bảng giờ từng tuần','BT06, BT10'),
('RV12','Nội dung mẫu','Có mục tiêu 12 hồ sơ nhưng chưa có khung tuyển chọn và tour theo từng điểm','Thêm 12 vị trí nội dung, 6 điểm tour và checklist nguồn; không bịa hiện vật đã có quyền','BT10'),
('RV13','Xác thực','emailHash không đủ vận hành gửi lời mời hoặc khôi phục; thiếu vòng đời account','Chọn Better Auth sau spike, email staff hạn quyền, invite, MFA, revoke và recovery','BT04, BT09; T68–T71'),
('RV14','Nhất quán','Sơ đồ và bảng dùng khác tên index generation; không rõ release cũ còn xem được không','Chuẩn hóa KnowledgeGeneration; release đã thay giữ 24 giờ nếu còn quyền; withdrawn chặn ngay API','BT02, BT04; T72'),
('RV15','Đánh giá thực tế','UAT chủ yếu là kịch bản demo; thiếu cách quan sát người dùng thật','Thêm thử 5–8 người, tiêu chí tác vụ, nguyên tắc đồng ý và không thu dữ liệu thừa','BT07, BT10'),
('RV16','Bàn giao','Chưa đủ mô tả cấu hình, dependency gate, migration, tải dữ liệu và checklist phát hành','Bổ sung runbook, 84 đầu việc, DoR/DoD và bằng chứng cho từng gói','BT06, BT10')]

NEW_RULES=[
('BR25','Phân biệt hai epoch','contextEpoch là bộ đếm UI trong phạm vi phiên xem, chỉ dùng ghép kết quả với trạng thái màn hình. contentEpoch do server giữ ở Exhibition và tăng khi publish/withdraw/quyền thay đổi. Client không quyết định contentEpoch hợp lệ.'),
('BR26','Mức ưu tiên và phiên bản','F30 tiếp nhận báo sai và F32 xóa phiên thuộc P0. Tổng 36 chức năng: 26 P0, 6 P1, 4 P2. Không thêm tính năng ngoài ma trận nếu chưa ghi thay đổi phạm vi.'),
('BR27','Phòng và placement bất biến','RoomRevision, ScenePlacement và TourRevision được release ghim. Placement xác định artifactRevision, assetVersion, transform và camera; đổi vị trí không sửa scene đang công khai.'),
('BR28','Cấp tài nguyên và thu hồi','Master, quarantine và bằng chứng quyền luôn private. Derived GLB được cấp URL ký tối đa 5 phút sau kiểm release/rights; không cấp mới sau thu hồi. URL đã cấp, cache và byte đã tải có cửa sổ tồn tại, không hứa xóa từ máy khách.'),
('BR29','Vòng đời quyền nhân sự','Staff chỉ tạo qua lời mời hoặc bootstrap quản trị. Disable user, đổi quyền hay mất thiết bị phải thu hồi phiên liên quan. Mọi mutation kiểm quyền hiện tại ở service, không dựa trên cookie role cũ.'),
('BR30','Chi phí theo lần gọi','Một AIRequest có nhiều ProviderAttempt. Mỗi attempt có reserve, usage, giá phiên bản và trạng thái UNKNOWN nếu chưa biết kết quả. Retry không tự nhân ngân sách, không tự giải phóng UNKNOWN.'),
('BR31','Biên tập nội dung học tập','Giải thích, audio transcript, quiz và bản dịch đều tham chiếu revision/claim đã duyệt. Không tạo đáp án tự động rồi công bố mà thiếu người rà. TTS câu AI trực tiếp chưa nằm trong P1.'),
('BR32','Hạn ngữ cảnh và câu trả lời','Câu hỏi tối đa 1000 ký tự; context tối đa 3000 token tư liệu và 5000 token input toàn prompt, output cap 700 token cho baseline. Không đưa lịch sử vô hạn vào model; nếu model không hỗ trợ giới hạn tương ứng thì cấu hình khác phải qua đánh giá.'),
('BR33','Không cache hội thoại dùng chung','P0 không cache câu trả lời tự do giữa các phiên. Chỉ cache public metadata đã duyệt theo release/locale và các đoạn thuyết minh cố định. Request retry của cùng phiên đọc kết quả đã lưu có TTL và kiểm quyền lại.'),
('BR34','Xóa và bằng chứng','Xóa phiên hủy truy cập, dừng lượt còn chờ và xóa raw chat; feedback chủ động gửi chỉ giữ phần bằng chứng đã thông báo, tách khỏi token phiên. Tombstone phải được áp lại khi restore trước mở traffic.'),
('BR35','Niên đại và độ trung thực','Không ép niên đại lịch sử thành timestamp. Lưu nhãn nguyên văn, khoảng năm theo quy ước lịch được ghi, độ chắc chắn và nguồn. Không tự đồng nhất số đo mesh minh họa với số đo hiện vật thật.'),
('BR36','Đủ điều kiện bắt đầu và hoàn tất','Một đầu việc chỉ bắt đầu khi có hợp đồng dữ liệu, quyền và acceptance criteria. Chỉ hoàn tất khi có bằng chứng phù hợp; kế hoạch, mock và ảnh wireframe không thay kết quả chạy thật.')]
RULES += NEW_RULES

NEW_TESTS=[
('T61','Ngân sách tải đầu','Mạng 10 Mbps; manifest 12 MB','Tải lạnh và ghi từng request','Tương tác đầu chỉ cần ≤5 MB; phần còn lại tải sau'),
('T62','Thu hồi URL đã cấp','GLB private; URL TTL 5 phút','Cấp URL, withdraw, thử cấp và dùng URL cũ','Không cấp mới; đo cửa sổ URL cũ, không hứa thu hồi byte đã tải'),
('T63','Hai epoch độc lập','Client contextEpoch tự tăng, server epoch đổi','Giả contentEpoch rồi chuyển vật và publish','Server không tin epoch client; không gắn kết quả A cho B'),
('T64','Citation theo mệnh đề','Hai claim dựa trên hai nguồn','Model trả một citation cho mọi claim','Validator kiểm binding; người rà phát hiện claim thiếu căn cứ'),
('T65','Công thức đánh giá','Top 6 có một phần nguồn cần thiết','Tính coverage và chunk recall riêng','Coverage không tính đạt nếu thiếu bằng chứng bắt buộc; không đổi tên lẫn nhau'),
('T66','Reserve toàn lượt','Embedding query, generation, repair bật','Đưa tổng phí sát cap rồi chạy sửa','Mỗi attempt có reserve; không gọi sửa khi thiếu ngân sách'),
('T67','Giá và usage thay đổi','Hai phiên bản giá, attempt UNKNOWN','Đổi cấu hình giá giữa hai lần gọi','Mỗi lần giữ giá snapshot; không sửa số cũ để khớp dashboard'),
('T68','Lời mời staff','Invite một lần, có scope và hạn','Dùng lại hoặc đổi email nhận','Token đã dùng/hết hạn bị từ chối; scope không do người nhận tự chọn'),
('T69','Thu hồi tài khoản','Staff đang có 2 phiên','Disable user rồi gọi API ở phiên còn mở','Mutation bị chặn ngay theo DB, không chờ cookie hết hạn'),
('T70','MFA và khôi phục','Publisher có TOTP và recovery code','Dùng recovery code hai lần','Lần hai thất bại; quy trình đổi MFA có xác thực lại và audit'),
('T71','Bootstrap admin','DB trống và DB đã có admin','Chạy bootstrap hai lần','Không mở endpoint tự phong admin; chỉ tạo lần đầu qua quy trình vận hành'),
('T72','Release cũ hợp lệ','Bản thay thế trong 24 giờ, chưa withdraw','Tiếp tục tour cũ rồi qua thời hạn','Không trộn phiên bản; hết cửa sổ nhận RELEASE_EXPIRED và chọn chuyển bản'),
('T73','Placement phiên bản','Hai bản cùng artifact khác vị trí','Publish room mới khi khách xem room cũ','Scene và hotspot cũ vẫn dùng đúng snapshot được phép'),
('T74','LOD và hotspot','Low/high có transform tương đương','Đổi LOD tại một hotspot','Không nhảy sai chi tiết; sai mapping chặn readiness'),
('T75','Upload URL dùng lại','Ticket finalize xong, URL PUT chưa hết hạn','Tải lại file khác vào key quarantine cũ','Derived content-addressed không bị ghi đè; kiểm hash/size lại'),
('T76','Quyền có nhiều mục đích','Được hiển thị nhưng không gửi AI','Gọi index/generation từ nguồn đó','Không embedding/gửi provider; chỉ hiển thị phần được phép'),
('T77','Quyền hết hạn tự động','validUntil tới hạn giữa hai request','Không đợi job chạy, gọi API mới','Read gate theo DB thời gian hiện tại chặn ngay; job chỉ hỗ trợ invalidation'),
('T78','Guest session CSRF','Cookie visitor có chat đang chạy','Gửi cross-origin chat/delete','Origin/CSRF được kiểm; không xóa hoặc tiêu ngân sách thay phiên khác'),
('T79','Reconnect SSE','Client ngắt sau accepted','Reconnect bằng requestId và cursor','Đọc lại trạng thái/kết quả đã kiểm, không tạo provider call mới'),
('T80','Cancel và finalize cạnh tranh','Provider trả đúng lúc cancel','Chạy hai hành động đồng thời','Một terminal state hợp lệ; usage vẫn đối soát, không phát kết quả đã hủy'),
('T81','Xóa phiên khi AI chạy','Request accepted, worker đang chờ','Xóa phiên rồi provider trả','Không tái tạo raw chat sau xóa; kết quả không còn đọc được'),
('T82','Restore sau yêu cầu xóa','Backup chứa dữ liệu đã xóa sau đó','Restore DB rồi áp deletion journal','Tombstone được áp trước mở traffic; không hồi sinh phiên'),
('T83','Trường hợp không có năm 0','Nguồn ghi TCN/SCN và khoảng mơ hồ','Nhập, tìm khoảng qua mốc lịch','Giữ nhãn gốc và quy ước; không biến thiếu dữ liệu thành năm 0'),
('T84','Sắp xếp và cursor','Hai hiện vật cùng tiêu đề; đổi release','Lật trang rồi đổi releaseId','Cursor gắn release/sort; không trùng/mất bản âm thầm'),
('T85','Bản dịch bị cũ','VI revision mới nhưng EN cũ','Publish và mở EN','Fallback có nhãn hoặc chặn EN cũ; không gắn dịch cũ với nguồn mới'),
('T86','Audio và bản quyền','Audio quyền hết hạn, transcript còn hợp lệ','Mở tour và bấm nghe','Audio bị chặn; transcript và bài học vẫn dùng nếu quyền cho phép'),
('T87','Quiz ghim release','Khách đang làm bài, ngân hàng cập nhật','Nộp đáp án theo bản đã ghim','Chấm đúng quiz revision, không lộ đáp án trước khi nộp'),
('T88','Chỉ số tour','Khách nhảy tới điểm cuối, lặp refresh','Gửi tour events','Không tính hoàn tất sai; dedupe và định nghĩa numerator/denominator rõ'),
('T89','Xung đột editor','Hai tab cùng rowVersion','Lưu hai thay đổi khác nhau','Một bản nhận 409 và diff; không last-write-wins mất dữ liệu'),
('T90','Khóa duyệt theo hash','Review đã duyệt hash H1','Sửa nguồn/asset rồi publish','H2 không dùng lại approval H1'),
('T91','JSON scene lỗi','Transform NaN, scale âm, hotspot ngoài bounds','Lưu placement rồi validate release','Chặn lỗi cấu trúc; yêu cầu rà khi scale/bounds bất thường'),
('T92','Lease worker','Worker A hết lease nhưng còn chạy, B nhận lại','Hai worker ghi kết quả cùng business key','Fencing/version check chặn A ghi kết quả cũ'),
('T93','GC tài nguyên','Asset có reference ở release/backup còn hạn','Chạy cleanup orphan','Không xóa asset được tham chiếu; dry run và audit trước xóa'),
('T94','Migration tương thích','Hai app version cùng đọc DB','Migrate expand rồi deploy, rollback app','Bản cũ vẫn hoạt động; contract phase chỉ sau khi bỏ hết bản cũ'),
('T95','Health check','DB hoặc worker mất kết nối','Gọi liveness/readiness và dashboard','Phân biệt process sống với dịch vụ sẵn sàng; không lộ connection string'),
('T96','Ngân sách hạ tầng','AI dừng nhưng bot tải asset nhiều','Theo dõi băng thông và upload','Có quota egress/upload và cảnh báo riêng, không coi AI cap là toàn chi phí'),
('T97','Touch và reflow','Màn 360 px, zoom 200%, reduced motion','Mở sheet, chat, nguồn và quay lại canvas','Không che nút, không cuộn ngang nội dung chính, focus quay đúng'),
('T98','SEO và bản nháp','Sitemap, OG, draft route có URL biết trước','Crawl trang công khai và staging','Chỉ index public; staging có auth; robots không thay phân quyền'),
('T99','Phạm vi feedback','Hai triển lãm và operator không được giao','Gọi list/export/resolve feedback ngoài scope','403/404 và audit; không xuất raw chat hàng loạt'),
('T100','Nghiệm thu người dùng','5–8 người phù hợp, đồng ý tham gia','Quan sát tìm vật, hotspot, nguồn, AI và 2D','Ghi tỷ lệ hoàn thành, trợ giúp và lỗi; không tự đánh dấu mọi người đều hiểu')]
TESTS += NEW_TESTS
assert len(TESTS)==100

mapping=[('24 P0, 8 P1','26 P0, 6 P1'),('24 quy tắc','36 quy tắc'),('16 luồng sử dụng','20 luồng sử dụng'),('60 ca','100 ca'),('60planned','100planned'),('9 báo cáo','11 báo cáo'),('BT00–BT08','BT00–BT10'),('20 nguồn','24 nguồn'),('600 giờ','840 giờ'),('20 tuần','28 tuần'),('3–4 tuần','4–6 tuần'),('90–120 giờ','120–180 giờ'),('690–720 giờ','960–1020 giờ'),('gần 40 tuần','gần 56 tuần'),('80 giờ W05','112 giờ W05'),('Retrieval recall@6','Evidence coverage@6'),('Recall@6','Evidence coverage@6'),('recall@6','evidenceCoverage@6')]
for d in DOCS:
    updated=replace_text(d,mapping);d.clear();d.update(updated);d['version']='2.0'

replace_section('BT02','Danh mục chức năng',tb(['Mã và mức','Chức năng','Luồng và nghiệm thu'],[[f'{f[0]} · {f[1]}',f[2],f'{f[3]} · {f[5]}'] for f in FEATURES],[2.5,7.5,6.5]),p('F30 và F32 chuyển vào P0 vì bản có AI phải tiếp nhận báo sai và xử lý xóa phiên ngay từ lần công khai đầu. Mô tả triển khai từng chức năng tại BT09.'))
replace_section('BT02','Quy tắc nghiệp vụ',*[b for rid,title,body in RULES for b in (h(rid+' '+title),p(body))])
section('BT01','Phạm vi bản đầu')['blocks'][1]=p('P1 bổ sung âm thanh có transcript, quiz, lưu trên thiết bị, so sánh, tiếng Anh và báo cáo tổng hợp. Tiếp nhận báo sai và xóa phiên thuộc P0. Tổng 36 chức năng: 26 P0, 6 P1, 4 P2; giữ nguyên mã chức năng để truy vết. Mọi P0/P1 có hợp đồng triển khai ở BT09 và công việc ở BT10.')
section('BT02','Luồng biên tập và vận hành')['blocks'][9]=p('Khách bấm nghe audio thuyết minh đã duyệt, có pause/stop, tốc độ và transcript. Đổi hiện vật dừng âm thanh cũ. Chọn EN chỉ lấy revision dịch đã duyệt cho cùng bản nguồn; thiếu thì fallback VI có nhãn. TTS động cho câu AI và nhân bản giọng không nằm trong bản này. Đạt T25,T29,T85,T86.')
add_section('BT02','Các luồng vận hành cần bổ sung',
h('UC17 Quản lý vòng đời nhân sự'),p('Admin mời nhân sự theo email, vai trò và triển lãm; người nhận thiết lập tài khoản, xác minh và MFA theo vai trò. Invite dùng một lần trong 48 giờ. Khôi phục mật khẩu không tiết lộ email có tồn tại. Disable hoặc đổi scope thu hồi phiên; publisher phải xác thực gần đây trước publish/withdraw. Không mở đăng ký staff tự do. T68–T71.'),
h('UC18 Rà quyền và thu hồi tư liệu'),p('Reviewer ghi các quyền theo mục đích và bằng chứng, publisher xem danh sách release phụ thuộc. Khi bị thu hồi, quyền tại DB có hiệu lực ngay, tăng epoch rồi invalidate các kết quả/cache; từ chối cấp URL mới. UI công khai có thông báo thay thế. Theo dõi cửa sổ URL đã cấp, không hứa xóa dữ liệu đã tải. T62,T76,T77.'),
h('UC19 Biên tập phòng tour và nội dung học tập'),p('Editor tạo room revision, sắp placement, camera, hotspot, tour step và quiz/audio. Preview draft ở scope riêng; kiểm bounds, asset version và nguồn. Reviewer duyệt hash toàn bộ dependency; publisher ghim chúng vào release. Bản nháp không được trả cho manifest public. T73,T74,T87,T90,T91.'),
h('UC20 Xóa phiên và quản lý dữ liệu'),p('Khách xem thông báo dữ liệu trước khi hỏi, có lệnh xóa lịch sử phiên. Server hủy token, yêu cầu đang chờ, raw chat và kết quả; feedback đã chủ động gửi được xử lý theo chính sách thông báo. Tombstone được ghi để không phục hồi raw chat từ backup. Lỗi xóa có mã theo dõi và retry. T78,T81,T82.'))

perf=section('BT03','Ngân sách hiệu năng đề xuất')
perf['blocks'][1]['rows'][4]=['Tải vào tour','Payload cần để tương tác đầu ≤5 MB; tổng phòng ≤12 MB tải dần','5 MB ở 10 Mbps cần khoảng 4 giây truyền lý tưởng; còn thời gian parse/decode/render']
perf['blocks'].append(p('12 MB không thể được coi là mục tiêu truyền xong trong 8 giây trên mạng 10 Mbps. Đo time to first interaction của model đầu riêng với room complete. Poster và HTML tải trước; các hiện vật ngoài góc nhìn tải sau. Không dùng service worker cache offline trong P0 vì làm phức tạp thu hồi và đồng bộ release.'))
add_section('BT03','Hợp đồng scene LOD và khả năng tiếp cận',p('Mỗi ScenePlacement có placementId, artifactRevisionId, assetVersionId, position[3], quaternion[4], scale[3], cameraPresetId và order. Tất cả số phải hữu hạn; quaternion chuẩn hóa; scale dương; đơn vị mét. P0 không animation, morph hoặc rig; tránh thay topology khiến hotspot lệch. RoomRevision chứa bounds, waypoint graph và manifest asset. Preview kiểm đường camera không xuyên tường bằng kịch bản, không mặc định có physics engine.'),p('Mỗi LOD thuộc cùng AssetVersion có geometry riêng nhưng phải giữ cùng đơn vị, pivot và transform. Hotspot có mapping theo LOD hoặc node ổn định được kiểm. Nếu không bảo đảm, giữ LOD nhẹ của hiện vật khi đang mở hotspot. Draco không bật cùng meshopt theo cảm tính; chọn một đường nén đã thử với decoder được pin, đo total tải + decode trên điện thoại.'),p('Mục tiêu WCAG 2.2 AA cho luồng chính [S19]: contrast chữ thường ≥4,5:1, chữ lớn ≥3:1; focus không bị sheet che; nhãn DOM cho mọi điều khiển; không chỉ dùng màu; nút cảm ứng thiết kế 44×44 CSS px khi có thể. 44 px là lựa chọn thiết kế dễ chạm, không trình bày là ngưỡng tối thiểu duy nhất của WCAG AA. Kiểm zoom 200%, reflow màn nhỏ, screen reader, phụ đề/transcript và reduced motion.'),p('P0 dùng origin private. Public có nghĩa người tham quan được cấp truy cập tài nguyên đã duyệt, không có nghĩa bucket mở anonymous. Manifest trả asset ID, hash và endpoint xin URL; URL TTL tối đa 5 phút, response cấp URL no-store. Tệp đã tải không thể thu hồi tuyệt đối. Hướng dẫn cache và cơ chế cấp tài nguyên tại BT04.'))

# Replace contradictory cache and model-output contracts.
replace_section('BT05','Hợp đồng ngữ cảnh và trình bày kết quả',
tb(['Thành phần','Trường chính','Kiểm tra'],[
['Context client','exhibitionId, releaseId, artifactId, hotspotId, locale, contextEpoch','IDs thuộc cùng snapshot; contextEpoch chỉ ghép UI'],
['Context server','contentEpoch, generationId, source/rights versions','Đọc từ DB; admission và trước phát kết quả'],
['Kết quả model','answerBlocks[{text,sourceChunkIds}], uncertainty, suggestedHotspotIds','Không URL/HTML/code; mỗi khối lịch sử có nguồn phù hợp'],
['Kết quả public','requestId, status, contextEcho, answerBlocks, citations, nextActions','Citation do server dựng từ IDs; trạng thái từ chối có lý do'],
['SSE','eventId, requestId, state, result khi đã kiểm','Reconnect đọc lại theo request; không sinh call mới'],
['Lưu và cache','Kết quả cùng phiên tối đa 24 giờ; no-store HTTP','P0 không cache câu hỏi tự do giữa các phiên']],[3.2,7.5,5.8]),
p('Các tên answer/citedChunkIds ở mô tả khái quát là khái niệm. Hợp đồng v2 dùng answerBlocks để gắn từng khối với căn cứ; API chỉ trả citations đã resolve. Kiểm cấu trúc không chứng minh mệnh đề đúng. Người rà vẫn đánh giá tỷ lệ claim được nguồn hỗ trợ; câu trả lời ghi nhãn AI và cho mở đoạn nguồn.'),
p('Khi khách đổi vật, tăng contextEpoch, abort subscription cũ nếu muốn và giữ requestId cũ trong lịch sử có nhãn. Server kiểm contentEpoch riêng để phát hiện publish/withdraw. Nếu epoch đổi do xuất bản nhưng release ghim còn trong cửa sổ được phép, đánh giá lại quyền; không tự coi mọi thay đổi UI là thu hồi nội dung.'),
p('P0 SSE chỉ phát trạng thái, không phát token chưa kiểm. Khi client mất mạng, GET request trả kết quả đã kiểm của đúng phiên. Cancel là best-effort với provider nhưng terminal state tại DB phải CAS theo version; usage thực tế luôn được đối soát. Không lưu lịch sử nhiều lượt vào prompt P0: mỗi câu đứng độc lập với ngữ cảnh hiện vật; UI nói rõ điều này. Hỏi nối tiếp cần nêu lại chi tiết hoặc chọn hotspot.'),
p('Tắt cache câu AI dùng chung ở P0 để tránh rò dữ liệu hoặc dùng nguồn hết quyền. Cache public metadata dùng releaseId, locale, contentEpoch và kiểm quyền đọc; HTML/manifest quan trọng không phục vụ stale khi withdrawn. Không log raw prompt hoặc key.'))
add_section('BT05','Điều kiện chi phí và lỗi theo attempt',p('Baseline một request gồm embedding câu hỏi nếu cần, một generation và tối đa một repair. Input toàn prompt ≤5000 token, tư liệu ≤3000 token, output cap 700 token. Nếu có token reasoning được tính phí, đặt giới hạn phù hợp API và đưa vào estimate. Adapter chỉ được bật khi có cách tính reserve bảo thủ theo loại token của model; không suy đoán giá bằng tên model.'),p('ProviderAttempt lưu kind, attemptNo, providerRequestId, modelSnapshot, priceVersionId, input/output/otherTokenUsage, estimatedMaxCost, actualCost, startedAt, endedAt, status và retryReason. Money lưu numeric(18,8), currency theo bảng giá; không dùng float JavaScript để cộng tiền. Query embedding, repair, indexing và benchmark có ngân sách riêng và trần tổng chung.'),p('Admission trong giao dịch khóa BudgetPeriod theo thứ tự ổn định ngày → tháng → global; kiểm actual + reserved + maxEstimate ≤ cap. Không giữ transaction mở trong lúc gọi provider. Hoàn thành cập nhật attempt và ledger đúng một lần theo khóa provider/request/attempt. Timeout trước hay sau khi gửi không được tự kết luận provider chưa tính phí. UNKNOWN giữ reserve và cần job đối soát/operator.'),p('Reserve cho repair phải có trước khi gọi sửa. Tổng deadline 25 giây gồm retrieval + generation + repair; chỉ sửa nếu còn thời gian và ngân sách. Poll/reconnect không retry provider. Hạn concurrency ban đầu 2 lượt generation toàn hệ thống, 1 lượt/phiên; hàng đợi tối đa 10 lượt, quá tải trả 429 kèm gợi ý xem thuyết minh. Các số này phải đo lại ở staging.'),p('Evidence coverage@6 = số câu có đáp án mà top 6 chứa đủ bằng chứng cần thiết / tổng câu có đáp án. Recall theo chunk = số chunk liên quan truy hồi / tổng chunk liên quan đã gán nhãn; chỉ báo khi nhãn đủ đầy. Với nhóm nhỏ như 6 câu thiếu dữ liệu, báo số tuyệt đối bên cạnh phần trăm. Không suy rộng 0 lỗi trên bộ thử thành bảo đảm AI không bao giờ sai.'))

replace_section('BT07','Danh sách ca kiểm thử',*[b for t in TESTS for b in [h(t[0]+' '+t[1]),p('Chuẩn bị: '+t[2]+'. Thực hiện: '+t[3]+'.'),p('Kết quả cần đạt: '+t[4]+'. Trạng thái: CHƯA CHẠY; ghi build, fixture và bằng chứng khi thực hiện.')]])
add_section('BT07','Thử nghiệm trải nghiệm và tiêu chí đo',p('Mời 5–8 người phù hợp với nhóm người học/người tham quan; giải thích mục đích và xin đồng ý trước ghi màn hình. Không thu ngày sinh, trường lớp hay giọng nói nếu không cần. Dùng mã U01…; nếu cần người chưa thành niên tham gia, thực hiện theo quy trình của đơn vị tổ chức. Không suy ra hiệu quả giáo dục tổng thể từ mẫu thuận tiện nhỏ.'),p('Năm tác vụ: tìm hiện vật theo một gợi ý; mở một chi tiết 3D; xem nguồn của chi tiết; hỏi AI rồi xác định nguồn; hoàn thành cùng tác vụ qua 2D. Mục tiêu thí điểm ≥80% người hoàn thành mỗi tác vụ không có trợ giúp thao tác, không ai bị chặn hoàn toàn do canvas. Ghi thời gian, số lần trợ giúp, điểm bỏ cuộc, câu hiểu sai và phản hồi. Trường hợp có rào cản tiếp cận là lỗi cần sửa kể cả tỷ lệ trung bình đạt.'),p('Giải thích phép đo hiệu năng: cold navigation xóa cache trước mỗi lần, 5 lần/thiết bị; frame time đo 60 giây sau warm-up; median FPS và p95 frame time riêng. 20 phiên tải 15 phút dùng think time 5–10 giây, mix 70% đọc/20% manifest/10% chat admission mock. Thử provider thật riêng ở concurrency 1 và 2 trong ngân sách được đặt. Đo tải dùng mock không chứng minh p95 của provider thật.'),p('Không phân loại mọi phản hồi 429 cố ý là lỗi server: báo riêng rejection do quota và 5xx. Ghi p50/p95, sample size, success rate, queue time, provider time và validation time. Public internal read API mục tiêu p95 ≤800 ms, loại tải GLB và chờ provider khỏi chỉ số này.'))

replace_section('BT08','Ma trận chức năng đến nghiệm thu',tb(['Chức năng và mức','Luồng','Gói','Ca kiểm'],[[x[0]+' '+x[2]+' · '+x[1],x[3],x[4],x[5]] for x in FEATURES],[9,2.2,2.3,3]))
BR_TESTS += ['T63','T30,T32','T73,T91','T62,T75','T68,T69,T70','T66,T67','T85,T86,T87','T66,T79','T50,T58','T81,T82','T83','T94,T100']
replace_section('BT08','Ma trận quy tắc đến kiểm chứng',tb(['Quy tắc','Tên','Ca kiểm chính'],[[r[0],r[1],BR_TESTS[i]] for i,r in enumerate(RULES)],[2,10,4.5]),p('Ma trận dẫn tới bằng chứng dự kiến. Kiểm tự động không thay kiểm quyền nội dung, trải nghiệm hoặc độ đúng ngữ nghĩa. Kết quả runtime đều chưa chạy.'))
replace_section('BT08','Danh mục nguồn chính thức',p('Đối chiếu và rà bổ sung ngày 27/11/2026. 24 nguồn dưới đây dùng cho khảo sát và quyết định thiết kế; quyền ảnh/model/toàn văn phải xem riêng. Không coi tài liệu thư viện là bằng chứng stack đã chạy tích hợp.'),*[b for x in SOURCES for b in [h(x[0]+' '+x[1]),p(x[2]+'. '+x[4]),p(x[3])]])
add_section('BT08','Kết quả rà soát phiên bản hai',p('Các phát hiện dưới đây được xử lý trong nội dung v2.0. Bản v1.0 lưu riêng ở 99_Ho_so_tao_tai_lieu/luu_tru; không dùng đồng thời hai phiên bản làm baseline. Việc đã sửa tài liệu không đồng nghĩa đã kiểm chứng bằng ứng dụng.'),tb(['Mã và nhóm','Điểm cần sửa','Cách xử lý và nơi tra'],[[x[0]+' '+x[1],x[2],x[3]+'. '+x[4]] for x in FINDINGS],[2.6,6.6,7.3]))
