// Development examples only: not used to report held-out acceptance.
const rows=[
 ['academic','bc-wallet','ví blockchain quản lý khóa gì','What does a crypto wallet store?'],
 ['academic','os-syscall','lời gọi hệ thống chuyển sang kernel như thế nào','How does a system call enter kernel mode?'],
 ['academic','ml-regular','regularization làm giảm overfitting thế nào','Why does regularization discourage overfitting?'],
 ['academic','is-index','chỉ mục cơ sở dữ liệu cải thiện truy vấn bằng cách nào','How does a database index speed up lookups?'],
 ['academic','alg-heap','heap cho phép lấy phần tử ưu tiên như thế nào','How does a heap retrieve the next highest priority item?'],
 ['academic','web-cookie','HTTP cookie lưu thông tin phiên thế nào','How does an HTTP cookie maintain session state?'],
 ['academic','stat-poisson','phân phối Poisson mô tả số sự kiện ra sao','How does the Poisson distribution model event counts?'],
 ['academic','lin-rank','hạng của ma trận có ý nghĩa gì','What does matrix rank measure?'],
 ['everyday',null,'mua vé xe khách tối nay ở đâu','Where can I book a bus ticket for tonight?'],
 ['everyday',null,'tìm nhà hàng giao đồ ăn gần đây','Find a restaurant delivering food nearby'],
 ['everyday',null,'giá phòng khách sạn cuối tuần này','What is the hotel room price this weekend?'],
 ['workspace',null,'xem các ghi chú cá nhân trong tài khoản của tôi','Show my personal notes in my account'],
 ['uncovered',null,'cách chăm sóc hoa lan trong chậu','How do I care for orchids in pots?'],
 ['uncovered',null,'cách nấu súp bí đỏ','How do I cook pumpkin soup?']
];
export const devV3=rows.flatMap(([kind,target,vi,en],i)=>['vi','en'].map((language,j)=>({
 id:'dev3-'+i+'-'+language,pair:'dev3-'+i,language,kind,query:j?en:vi,targets:target?[target]:[]
})));
