// Original bilingual notes, staged only until real vectors and gates pass.
export const EXPANSION_V5_REFERENCES={
 angularMomentum:{name:'OpenStax — University Physics Vol. 1, §11.2 Angular Momentum',url:'https://openstax.org/books/university-physics-volume-1/pages/11-2-angular-momentum'},
 rollingMotion:{name:'OpenStax — University Physics Vol. 1, §11.1 Rolling Motion',url:'https://openstax.org/books/university-physics-volume-1/pages/11-1-rolling-motion'}
};
export const EXPANSION_V5_KNOWLEDGE=[
 {id:'candidate-phys-angular-momentum',category:'Physics',title:'Angular momentum / Mômen động lượng',aliases:['angular momentum','conservation of angular momentum','rotational momentum','mô men động lượng','mômen động lượng','bảo toàn mômen động lượng'],
  text:'Với chất điểm, mômen động lượng quanh gốc là L = r × p. Với vật rắn quay quanh trục cố định thích hợp, thành phần dọc trục L = Iω. Tổng mômen lực ngoài bằng tốc độ biến thiên L; nếu mômen lực ngoài bằng 0, L được bảo toàn. Ví dụ I giảm từ 4 xuống 2 kg·m², ω ban đầu 3 rad/s, không có mômen lực ngoài thì ω cuối 6 rad/s. Angular momentum depends on the chosen origin; conservation does not imply constant rotational kinetic energy if internal work changes I.',reference:'angularMomentum'},
 {id:'candidate-phys-rolling',category:'Physics',title:'Rolling without slipping / Lăn không trượt',aliases:['rolling without slipping','rolling kinetic energy','rolling motion','lăn không trượt','chuyển động lăn','động năng chuyển động lăn'],
  text:'Vật tròn lăn không trượt trên mặt đứng yên có vCM = Rω. Động năng gồm ½mvCM² + ½ICMω². Ví dụ vòng mỏng m = 2 kg, R = 0,5 m lăn 3 m/s: ω = 6 rad/s, I = mR² = 0,5 kg·m², tổng động năng 18 J. Rolling without slipping constrains translation and rotation; when the contact slips, vCM = Rω no longer holds. Ma sát tĩnh không nhất thiết khác 0 trong mọi chuyển động lăn.',reference:'rollingMotion'}
];
