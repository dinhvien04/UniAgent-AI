// Original VI/EN notes staged for DATA-001; not imported by runtime or indexed.
// Promote only with corresponding genuine BGE-M3 vectors and coordinator approval.
export const CANDIDATE_REFERENCES={
 bgeM3:{name:'BAAI — BGE-M3 model card',url:'https://huggingface.co/BAAI/bge-m3'},
 irEvaluation:{name:'Manning, Raghavan & Schütze — Introduction to Information Retrieval, section 8.3',url:'https://nlp.stanford.edu/IR-book/html/htmledition/evaluation-of-unranked-retrieval-sets-1.html'},
 rankedEvaluation:{name:'ACL 2025 — Metric Details, Appendix E',url:'https://aclanthology.org/2025.acl-long.217.pdf#page=21'},
 groupKFold:{name:'scikit-learn — GroupKFold',url:'https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupKFold.html'}
};
export const CANDIDATE_KNOWLEDGE=[
 {id:'candidate-ml-bge-m3',category:'Machine learning',title:'BGE-M3 / Truy xuất đa ngôn ngữ',aliases:['bge-m3','multilingual embedding','dense retrieval','sparse retrieval','truy xuất đa ngôn ngữ'],
  text:'BGE-M3 hỗ trợ nhiều ngôn ngữ và ba cách biểu diễn: vector đặc, đặc trưng thưa và nhiều vector. Vector đặc có 1024 chiều; dùng cosine để so sánh truy vấn với tài liệu. Ví dụ câu hỏi tiếng Việt có thể khớp ghi chú tiếng Anh, nhưng cần kiểm chứng trên từng ngôn ngữ. Dense embeddings are not relevance probabilities; measure retrieval against judged queries before setting a threshold. UniAgent currently uses only the dense output, not the model’s native sparse or multi-vector output.',reference:'bgeM3'},
 {id:'candidate-ml-retrieval-recall',category:'Machine learning',title:'Retrieval precision and recall / Độ chính xác và độ bao phủ',aliases:['retrieval precision','recall at k','precision at k','độ bao phủ truy xuất','độ chính xác truy xuất'],
  text:'Nếu 5 tài liệu liên quan tồn tại, hệ thống trả 4 tài liệu trong đó 3 liên quan, precision = 3/4 và recall = 3/5. Precision@k divides relevant results in the first k ranks by k; Recall@k divides those results by the number of judged relevant documents. Khi chỉ gán nhãn một vài tài liệu, recall đo theo nhãn đã biết, không phải toàn bộ tài liệu có thể đúng.',reference:'irEvaluation'},
 {id:'candidate-ml-ranked-evaluation',category:'Machine learning',title:'Reciprocal rank / Hạng nghịch đảo',aliases:['mean reciprocal rank','mrr','reciprocal rank','hạng nghịch đảo','ranked retrieval evaluation'],
  text:'Với 3 truy vấn có kết quả liên quan đầu tiên ở hạng 1, hạng 4 và không tìm thấy trong top k, MRR@k = (1 + 1/4 + 0)/3. MRR emphasizes the first relevant hit rather than every relevant result. Kết hợp với recall và tỷ lệ từ chối truy vấn ngoài phạm vi; không dùng MRR một mình để kết luận hệ thống trả lời đúng.',reference:'rankedEvaluation'},
 {id:'candidate-ml-group-split',category:'Machine learning',title:'Group-aware cross-validation / Chia tập theo nhóm',aliases:['group k fold','groupkfold','group-aware cross-validation','grouped split','chia tập theo nhóm','rò rỉ dữ liệu theo nhóm'],
  text:'Nếu nhiều ảnh thuộc cùng một bệnh nhân hoặc nhiều câu hỏi là bản dịch của nhau, chia ngẫu nhiên từng mẫu có thể tạo rò rỉ giữa train và test. GroupKFold splits by group so an entire group belongs to only one test fold and does not appear in that fold’s training set. Ví dụ giữ mọi câu VI/EN của cùng một chủ đề trong một nhóm khi đánh giá khả năng tổng quát hóa.',reference:'groupKFold'}
];
