import {test} from 'node:test';
import assert from 'node:assert/strict';
import {citationTargets,renderAssistantMarkdown} from '../public/ui.js';
import {translate} from '../public/i18n.js';

test('restricted assistant Markdown preserves academic structure and code as text',()=>{
 const raw=['## Ví dụ tìm kiếm nhị phân','**Ascending** and *descending* arrays.','', '1. Compare midpoint','2. Continue with half','', '- First','- Second','', '> Verify assumptions.', '', '```js','const a = [2, 4];','if (a[0] < 4) console.log("<script>");','```','', '| Event | Count |','| --- | ---: |','| A | 2 |','', 'Use `O(log n)`.'].join('\n');
 const html=renderAssistantMarkdown(raw,{copyLabel:'Sao chép mã',codeLabel:'Mã nguồn'});
 for(const fragment of ['<h3>Ví dụ tìm kiếm nhị phân</h3>','<strong>Ascending</strong>','<em>descending</em>','<ol start="1"><li>Compare midpoint</li>','<ul><li>First</li>','<blockquote>Verify assumptions.</blockquote>','<pre tabindex="0"><code>const a','a[0] &lt; 4','&lt;script&gt;','<th scope="col">Event</th>','<td>2</td>','<code>O(log n)</code>','Sao chép mã'])assert.ok(html.includes(fragment),fragment);
 assert.doesNotMatch(html,/<script[ >]/);
});
test('citation markers only resolve exact unique returned sources (not further reading or arbitrary ids)',()=>{
 const targets=citationTargets([{key:'K1',title:'A'},{key:'W2',title:'Local'},{key:'K4',title:'D1'},{key:'K4',title:'D2'},{key:'"><script>',title:'x'}, {key:'K5',title:''}],6);
 assert.deepEqual([...targets],[['K1','message-6-source-0'],['W2','message-6-source-1']]);
 const html=renderAssistantMarkdown('See [k1], [W2], [K3], [K4] and `[K1]`. **[K1]**',{targets});
 assert.equal((html.match(/data-action="show-source"/g)||[]).length,3);
 assert.match(html,/data-id="message-6-source-0">\[k1\]/);
 assert.match(html,/data-id="message-6-source-1">\[W2\]/);
 assert.match(html,/\[K3\], \[K4\]/);
 assert.match(html,/<code>\[K1\]<\/code>/);
 assert.equal(citationTargets([{key:'K1',title:'A'}],-1).size,0);
});
test('hostile HTML, links, images, fences and action-like text cannot become active DOM',()=>{
 const raw=['<img src=x onerror=alert(1)>','[click](javascript:alert(1))','![image](https://example.invalid/img.jpg)','<button data-action="apply-action">approve</button>', '~~~html','<iframe src="https://example.invalid">','[K1]'].join('\n');
 const html=renderAssistantMarkdown(raw,{targets:citationTargets([{key:'K1',title:'A'}],0),copyLabel:'"><svg onload=alert(1)>'});
 assert.doesNotMatch(html,/<(?:img|iframe|svg|a|script)\b/);
 assert.doesNotMatch(html,/data-action="(?:apply-action|show-source)"/);
 assert.match(html,/&lt;button/);assert.match(html,/&lt;iframe/);
 assert.match(html,/javascript:alert/);assert.match(html,/&lt;svg/);
 assert.equal((html.match(/<pre/g)||[]).length,1);
});
test('localized demo and state labels are not missing',()=>{
 for(const label of ['Partial response','Waiting for AI response…','Restore question','Copy code','Next: {step}','Daily study capacity','Review schedule','Learning pulse','Set your available study time','Your answer','Incorrect'])assert.notEqual(translate('vi',label),label);
});

// Spaced asterisks in ordinary equations are multiplication, not emphasis.
test('academic equations keep literal multiplication operators',()=>{
 const formula='P(D) = 0,9 * 0,01 + 0,05 * 0,99';
 const html=renderAssistantMarkdown(formula+'\n\n**Bayes** and *conditional probability*.');
 assert.ok(html.includes(formula));
 assert.match(html,/<strong>Bayes<\/strong> and <em>conditional probability<\/em>/);
});
