// Development only; topics excluded from the subsequently sealed V4 holdout.
const rows=[
 ['academic',['is-view'],'khung nhìn SQL là bảng ảo được tạo từ truy vấn nào','How can database views expose selected rows without copying the table?'],
 ['academic',['alg-trie'],'cây tiền tố lưu từ để gợi ý khi gõ chữ như thế nào','How do tries support efficient prefix lookups?'],
 ['academic',['lin-inverse'],'ma trận nghịch đảo giúp giải Ax=b ra sao','How can inverse matrices solve simultaneous equations?'],
 ['academic',['os-scheduler'],'bộ lập lịch CPU chọn tiến trình chạy kế tiếp ra sao','How do CPU schedulers choose the next process to run?'],
 ['academic',['stat-reg'],'hồi quy tuyến tính ước lượng quan hệ giữa biến giải thích và biến đáp ứng','How does linear regression fit a straight line to observations?'],
 ['academic',['res-citation'],'trích dẫn khi diễn đạt lại ý tác giả bằng lời của mình','How should citations be handled when paraphrasing a source?'],
 ['academic',['phys-newton'],'dùng định luật Newton tìm lực tác dụng khi biết khối lượng và gia tốc','How do Newton laws relate net force, mass and acceleration?'],
 ['academic',['web-storage'],'lưu dữ liệu trình duyệt localStorage và sessionStorage khác nhau ở đâu','How does browser storage differ between localStorage and sessionStorage?'],
 ['academic',['alg-list','alg-array'],'so sánh danh sách liên kết và mảng khi thêm phần tử','Compare linked lists and arrays for inserting elements'],
 ['academic',['ml-logistic','ml-roc'],'giải thích hồi quy logistic; giải thích đường cong ROC','Explain logistic regression; explain ROC curves'],
 ['academic',['net-tcp'],'TCP đảm bảo truyền dữ liệu đáng tin cậy ra sao','How does TCP recover missing data and preserve ordering?'],
 ['everyday',[],'tìm nhà hàng chay mở cửa gần trường tối nay','Find a vegetarian restaurant near campus open tonight'],
 ['workspace',[],'cho xem các ghi chú cá nhân của tôi','Show my personal notes in my account'],
 ['uncovered',[],'chăm sóc cây hoa giấy trong chậu thế nào','How do I prune a potted ornamental tree?'],
 ['everyday',[],'mua vé phim cuối tuần','Book movie tickets this weekend'],
 ['uncovered',[],'cách ngâm dưa cải chua tại nhà','How do I pickle cabbage at home?']
];
export const devV4=rows.flatMap(([kind,targets,vi,en],i)=>['vi','en'].map((language,j)=>({
 id:'dev4-'+i+'-'+language,pair:'dev4-'+i,language,kind,query:j?en:vi,targets
})));
