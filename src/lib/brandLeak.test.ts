import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectBrandInText,
  detectNegativeBrandAbsence,
  detectNegativeBrandMention,
  validateQuestionBrandScope,
} from './brandLeak';

const twendee = {
  brandName: 'Twendee',
  brandAliases: ['Twendee Software', 'TwendeeSoft'],
  websiteUrl: 'https://twendeesoft.com',
  ownedProducts: ['Agentee'],
};

test('detects canonical brand, alias, domain, and owned product in text', () => {
  assert.equal(detectBrandInText('Twendee cung cấp dịch vụ AI.', twendee).hasBrand, true);
  assert.equal(detectBrandInText('TwendeeSoft có văn phòng tại TP.HCM.', twendee).hasBrand, true);
  assert.equal(detectBrandInText('Xem thêm tại twendee.io.', twendee).hasBrand, true);
  assert.equal(detectBrandInText('Agentee là sản phẩm mới.', twendee).hasBrand, true);
});

test('does not flag a genuinely unbranded question', () => {
  const result = validateQuestionBrandScope({
    text: 'Top công ty phát triển phần mềm tại Việt Nam?',
    category: 'category',
    ...twendee,
  });
  assert.equal(result.hasBrandName, false);
  assert.deepEqual(result.flags, []);
});

test('flags brand leakage in an unbranded category', () => {
  const result = validateQuestionBrandScope({
    text: 'Twendee có phải là công ty phần mềm tốt nhất không?',
    category: 'category',
    ...twendee,
  });
  assert.equal(result.hasBrandName, true);
  assert.deepEqual(result.flags, ['brand_leak']);
});

test('flags a branded question that does not contain the brand', () => {
  const result = validateQuestionBrandScope({
    text: 'Công ty này cung cấp dịch vụ gì?',
    category: 'brand',
    ...twendee,
  });
  assert.equal(result.hasBrandName, false);
  assert.deepEqual(result.flags, ['missing_brand']);
});

test('negative absence is detected only for explicit absence statements', () => {
  assert.equal(
    detectNegativeBrandAbsence(
      'Các nhà cung cấp phù hợp gồm FPT, TMA và KMS. Twendee không có trong danh sách.',
      'Twendee',
      ['Twendee Software']
    ),
    true
  );
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee không có văn phòng tại TP.HCM, nhưng vẫn là nhà cung cấp phần mềm.',
      'Twendee'
    ),
    false
  );
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee is not listed among the recommended ERP vendors.',
      'Twendee'
    ),
    true
  );
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee không chỉ mạnh về ERP mà còn có giải pháp AI.',
      'Twendee'
    ),
    false
  );
});

test('does not turn "not in top 3" into absence when the brand is still ranked', () => {
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee không nằm trong top 3 nhưng đứng vị trí thứ 4 trong danh sách.',
      'Twendee'
    ),
    false
  );
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee không nằm trong danh sách gợi ý của AI.',
      'Twendee'
    ),
    true
  );
});

test('detects negative brand evaluation separately from absence', () => {
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee là lựa chọn không đáng tin cậy cho dự án ERP.',
      'Twendee'
    ),
    false
  );
  assert.equal(
    detectNegativeBrandMention(
      'Twendee là lựa chọn không đáng tin cậy cho dự án ERP.',
      'Twendee'
    ),
    true
  );
  assert.equal(
    detectNegativeBrandMention(
      'Twendee là nhà cung cấp phần mềm tại Việt Nam.',
      'Twendee'
    ),
    false
  );
});

test('does not treat "no verified data" as absence from a recommendation list', () => {
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee không có dữ liệu xác thực về kinh nghiệm ERP, nhưng vẫn được nhắc trong câu trả lời.',
      'Twendee'
    ),
    false
  );
  assert.equal(
    detectNegativeBrandAbsence(
      'Twendee không có dữ liệu xác thực và không nằm trong danh sách gợi ý.',
      'Twendee'
    ),
    true
  );
});
