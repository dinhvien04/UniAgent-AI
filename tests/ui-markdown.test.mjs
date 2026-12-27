import {test} from 'node:test';
import assert from 'node:assert/strict';
import {citationTargets,renderAssistantMarkdown} from '../public/ui.js';
import {translate} from '../public/i18n.js';

test('restricted assistant Markdown preserves academic structure and code as text',()=>{
 const raw=['## Ví dụ tìm kiếm nhị phân','**Ascending** and *descending* arrays.','', '1. Compare midpoint','2. Continue with half','', '- First','- Second','', '> Verify assumptions.', '', '```js','const a = [2, 4];','if (a[0] < 4) console.log("<script>");','```','', '| Event | Count |','| --- | ---: |','| A | 2 |','', 'Use `O(log n)`.'].join('\n');
 const html=renderAssistantMarkdown(raw,{copyLabel:'Sao chép mã',codeLabel:'Mã nguồn'});
 for(const fragment of ['<h3>Ví dụ tìm kiếm nhị phân</h3>','<strong>Ascending</strong>','<em>descending</em>','<ol start="1"><li>Compare midpoint</li>','<ul><li>First</li>','<blockquote>Verify assumptions.</blockquote>','<pre tabindex="0"><code>const a','a[0] &lt; 4','&lt;script&gt;','<th scope="col">Event</th>','<td class="math-table-right">2</td>','<code>O(log n)</code>','Sao chép mã'])assert.ok(html.includes(fragment),fragment);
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

test('bounded explicit math uses native MathML; equations remain exact source annotations',()=>{
 const input=['Use \\(x_1^2 + \\sqrt{4}\\).', '', '$$','P(A)=\\frac{2}{5}\\times\\alpha','$$','','Plain P(A) = 0.4 * 0.2.','Currency $5 and $10.'].join('\n');
 const html=renderAssistantMarkdown(input);
 assert.match(html,/<msubsup><mi>x<\/mi><mn>1<\/mn><mn>2<\/mn><\/msubsup>/);
 assert.match(html,/<msqrt><mrow><mn>4<\/mn><\/mrow><\/msqrt>/);
 assert.match(html,/<mfrac><mrow><mn>2<\/mn><\/mrow><mrow><mn>5<\/mn><\/mrow><\/mfrac><mo>×<\/mo><mi>α<\/mi>/);
 assert.match(html,/<annotation encoding="application\/x-tex">[\s\S]*P\(A\)=\\frac\{2\}\{5\}\\times\\alpha/);
 assert.match(html,/Plain P\(A\) = 0.4 \* 0.2/);
 assert.match(html,/Currency \$5 and \$10/);
 assert.equal((html.match(/<math /g)||[]).length,2);
});
test('unsupported math, hostile text, unclosed blocks and code preserve literal content',()=>{
 const raw=['Unsupported \\(\\begin{matrix}a&b\\end{matrix}\\).','Malformed \\(x^{2\\).','Ambiguous \\(x^12\\).','Text \\(\\text{<img src=x onerror=alert(1)>}\\).','Cost $12.50.','$$','x+1','## Later heading','\x60\\(x^2\\)\x60'].join('\n');
 const html=renderAssistantMarkdown(raw);
 assert.match(html,/\\begin\{matrix\}a&amp;b\\end\{matrix\}/);
 assert.match(html,/<span class="math-literal">\\\(x\^\{2\\\)<\/span>/);
 assert.match(html,/<span class="math-literal">\\\(x\^12\\\)<\/span>/);
 assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.doesNotMatch(html,/<img\b/);
 assert.match(html,/<h3>Later heading<\/h3>/);
 assert.match(html,/<code>\\\(x\^2\\\)<\/code>/);
});
test('table alignment and literal pipes preserve column structure and list numbering',()=>{
 const html=renderAssistantMarkdown(['| Label | Value |','| :---: | ---: |','| A\\|B | \x60x|y\x60 |','','3. First','8. Eighth'].join('\n'));
 assert.match(html,/<th scope="col" class="math-table-center">Label<\/th>/);
 assert.match(html,/<td class="math-table-center">A\|B<\/td><td class="math-table-right"><code>x\|y<\/code><\/td>/);
 assert.match(html,/<ol start="3"><li>First<\/li><li value="8">Eighth<\/li><\/ol>/);
});
