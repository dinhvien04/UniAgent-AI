// Development only, deliberately revisits prior development topics. Not a
// holdout, and paired accent-free prompts are not independent samples.
const pairs=[
 ['academic',['alg-list','alg-array'],'So sánh danh sách liên kết và mảng','Compare linked lists and arrays'],
 ['academic',['alg-search','alg-bst'],'Phân biệt tìm kiếm nhị phân và cây tìm kiếm nhị phân','Compare binary search and binary search tree'],
 ['academic',['stat-reg','ml-logistic'],'Hồi quy tuyến tính và hồi quy logistic khác nhau ra sao?','Compare linear regression and logistic regression'],
 ['academic',['stat-reg','se-regression'],'Giải thích hồi quy tuyến tính; kiểm thử hồi quy','Explain linear regression; explain regression testing'],
 ['academic',['is-view','web-storage'],'Giải thích khung nhìn SQL; lưu dữ liệu trình duyệt','Explain database views; explain browser storage'],
 ['academic',['alg-trie','os-scheduler','net-tcp'],'Cây tiền tố; lập lịch CPU; giao thức TCP','Trie prefix lookup; CPU scheduling; TCP protocol'],
 ['academic',['lin-inverse','phys-newton'],'Ma trận nghịch đảo; định luật Newton','Inverse matrices; Newton laws'],
 ['academic',['ml-logistic','ml-roc'],'Hồi quy logistic và đường cong ROC','Logistic regression and ROC curve'],
 ['academic',['res-citation'],'Trích dẫn khi diễn đạt lại bằng lời của mình','Citation when paraphrasing a source'],
 ['academic',['alg-search'],'Tìm phần tử trong mảng đã sắp xếp bằng cách chia đôi khoảng tìm kiếm','Find an item by halving the search interval in a sorted array'],
 ['academic',['alg-search'],'Tìm kiếm nhị phân; cách làm bánh mì','Binary search; how to bake bread'],
 ['academic',['net-tcp'],'Giao thức TCP; cách tưới cây hoa giấy','TCP protocol; how to water a bougainvillea'],
 ['everyday',[],'Mua vé xem phim cuối tuần','Book movie tickets this weekend'],
 ['workspace',[],'Liệt kê ghi chú cá nhân của tôi','List my personal notes in my account'],
 ['uncovered',[],'Cách ướp cá nướng với sả','How do I marinate fish with lemongrass?'],
 ['uncovered',[],'Cách lắp vòi nước bị rò rỉ','How to replace a leaking kitchen faucet?']
];
const forms=['vi','en','vi-plain'];
const strip=vi=>vi.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d');
export const devV7=pairs.flatMap(([kind,targets,vi,en],i)=>forms.map(form=>({
 id:'dev7-'+i+'-'+form,pair:'dev7-'+i,language:form==='en'?'en':'vi',form,kind,targets,history:[],
 query:form==='en'?en:form==='vi'?vi:strip(vi)
})));

// User-only context and explicit topic switch; old development concepts.
const followups=[
 {targets:['alg-search'],vi:'Cho ví dụ',en:'Give an example',viAnchor:'Giải thích tìm kiếm nhị phân',enAnchor:'Explain binary search'},
 {targets:['ml-logistic'],vi:'Giải thích hồi quy logistic',en:'Explain logistic regression',viAnchor:'Giải thích hồi quy tuyến tính',enAnchor:'Explain linear regression'},
 {targets:[],vi:'Cho ví dụ',en:'Give an example',viAnchor:'Tạo task học tìm kiếm nhị phân',enAnchor:'Create task to study binary search'}
];
for(const [i,c] of followups.entries())for(const form of forms){
 const local=(vi,en)=>form==='en'?en:form==='vi'?vi:strip(vi);
 devV7.push({id:'dev7-context-'+i+'-'+form,pair:'dev7-context-'+i,language:form==='en'?'en':'vi',form,kind:c.targets.length?'academic':'workspace',targets:c.targets,
  query:local(c.vi,c.en),history:[{role:'user',text:local(c.viAnchor,c.enAnchor)},{role:'assistant',text:'Integral / Tích phân'}]});
}
