// Frozen before scoring. Original paraphrases, judged against active corpus only.
// Topic-disjoint from the earlier holdouts and both development sets.
export const HOLDOUT_VERSION_V3='uniagent-holdout-v3';
const academic=[
 ['bc-nonce','Ví gửi hai giao dịch nối tiếp; trường nào giúp mạng nhận ra thứ tự và ngăn phát lại từ cùng tài khoản?','Which transaction field fixes the sequence of operations from a single Ethereum account?'],
 ['is-constraint','Không cho phép cột mã sinh viên bị trùng hoặc bỏ trống, nên thiết lập quy tắc nào trong cơ sở dữ liệu?','Which database rules can enforce uniqueness and reject missing student identifiers?'],
 ['web-a11y','Người chỉ dùng bàn phím và trình đọc màn hình vẫn cần điền được biểu mẫu, đây là yêu cầu gì?','What web design discipline ensures a form works with keyboard-only and screen-reader interaction?'],
 ['alg-topo','Các môn có điều kiện tiên quyết tạo thành đồ thị không chu trình, tìm thứ tự học hợp lệ bằng cách nào?','How can a directed acyclic graph of course prerequisites be ordered so every prerequisite comes first?'],
 ['py-venv','Hai dự án Python cần phiên bản thư viện khác nhau trên cùng máy; làm sao cô lập gói cài đặt?','How can two Python projects isolate incompatible installed dependency versions?'],
 ['stat-anova','Muốn kiểm tra trung bình của ba nhóm độc lập có giống nhau không, dùng kiểm định nào?','Which statistical procedure tests whether the means of three independent groups are equal?'],
 ['viz-log','Trên cùng hình cần biểu diễn số lượng từ 1 đến một triệu sao cho nhìn được cả giá trị rất nhỏ và lớn, biến đổi trục ra sao?','Which axis transformation makes values spanning several orders of magnitude easier to compare?'],
 ['ml-pca','Có 50 đặc trưng tương quan, muốn chiếu xuống vài chiều trực giao giữ phần lớn phương sai; dùng kỹ thuật gì?','What method projects correlated features onto fewer orthogonal directions retaining variance?'],
 ['math-parts','Tính nguyên hàm của x nhân e mũ x bằng cách chuyển đạo hàm từ một thừa số sang thừa số kia?','Which integration technique exchanges differentiation between factors of a product such as x exp(x)?'],
 ['study-practice','Em muốn luyện kiến thức bằng cách tự làm đề rồi xem mình sai gì thay vì chỉ đọc bài, nên dùng cách học nào?','What study approach involves attempting exercises and using feedback to correct mistakes instead of rereading?'],
 ['os-mutex','Hai luồng cần sửa cùng biến nhưng mỗi thời điểm chỉ một luồng được vào đoạn mã đó, dùng cấu trúc đồng bộ nào?','What synchronization primitive lets only one thread enter a critical section at a time?'],
 ['net-dhcp','Laptop vừa vào mạng nội bộ tự nhận địa chỉ IP mà không cần cấu hình tay, giao thức nào làm việc này?','Which network protocol automatically assigns address configuration to a newly connected laptop?'],
 ['se-container','Muốn đóng gói chương trình cùng thư viện để chạy nhất quán ở các máy khác nhau mà không cần máy ảo đầy đủ, dùng công nghệ gì?','Which packaging technology ships an application with dependencies in an isolated environment sharing the host kernel?'],
 ['lin-basis','Tìm tập vectơ độc lập tuyến tính sao cho mọi vectơ trong không gian đều biểu diễn được từ chúng, tập này gọi là gì?','What is a linearly independent spanning set for a vector space called?'],
 ['disc-mod','Đồng hồ có 12 giờ, 10 cộng 5 cho kết quả 3, loại phép toán nào mô tả điều này?','Which arithmetic works with remainders so that 10 plus 5 becomes 3 on a twelve-hour clock?'],
 ['java-interface','Trong Java cần nhiều lớp tuân theo cùng hợp đồng phương thức nhưng mỗi lớp tự cài đặt, dùng cơ chế nào?','What Java construct declares a method contract that unrelated classes can implement differently?'],
 ['res-abstract','Đầu bài báo có đoạn ngắn tóm lược mục tiêu, phương pháp và kết quả chính; đó là phần gì?','What opening section of a research paper briefly conveys the objective, methods and main findings?'],
 ['econ-inflation','Giá chung tăng kéo dài làm một khoản tiền mua được ít hàng hóa hơn, hiện tượng kinh tế gì?','What economic phenomenon describes a sustained rise in the general price level and loss of purchasing power?'],
 ['phys-conservation','Bỏ qua ma sát, động năng và thế năng của con lắc trao đổi nhưng tổng không đổi; nguyên lý nào?','With negligible friction, a pendulum exchanges kinetic and potential energy while their sum stays constant. Which principle explains this?']
];
const negative=[
 ['everyday','Tra giờ chiếu phim ở rạp tối thứ sáu giúp tôi.','Find movie showtimes at a cinema this Friday evening.'],
 ['everyday','Tìm giá thuê xe máy gần ga ngày mai.','Find tomorrow’s scooter rental prices near the railway station.'],
 ['everyday','Quán bánh cuốn nào giao đến nhà bây giờ?','Which rice-roll shop delivers to my home right now?'],
 ['workspace','Tuần tới lịch thi của mình có môn nào?','Which of my courses have exams next week?'],
 ['workspace','Cho xem ghi chú cá nhân chưa đồng bộ của tôi.','Show my personal notes that have not synced yet.'],
 ['workspace','Môn học nào trong tài khoản của tôi còn bài chưa nộp?','Which courses in my account have outstanding submissions?'],
 ['uncovered','Cách làm bánh bột lọc với nhân tôm?','How do I prepare tapioca dumplings with shrimp filling?'],
 ['uncovered','Cách gấp chim hạc từ một tờ giấy vuông?','How do I fold a paper crane from a square sheet?'],
 ['uncovered','Nên cắt tỉa cây hoa giấy vào mùa nào?','What season should I prune a bougainvillea plant?']
];
const pair=(kind,targets,vi,en,id)=>[
 {id:id+'-vi',pair:id,language:'vi',kind,query:vi,targets},
 {id:id+'-en',pair:id,language:'en',kind,query:en,targets}
];
export const casesV3=[
 ...academic.flatMap(([target,vi,en],i)=>pair('academic',[target],vi,en,'v3-p'+i)),
 ...negative.flatMap(([kind,vi,en],i)=>pair(kind,[],vi,en,'v3-n'+i))
];
