import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { QualityEvidence } from './quality-evidence'

it('hiển thị số dòng, phạm vi chặn và phiên bản chính sách', () => {
  render(
    <QualityEvidence
      evidence={{
        version: 'quality-v1',
        binding: { mapping_revision: 1 },
        counts: {
          source_rows: 40,
          valid_rows: 38,
          normalized_rows: 1,
          quarantined_rows: 2,
          blocked_rows: 1,
          blocking_groups: 1,
        },
        publication: 'BLOCKED',
        publication_reason: 'QUALITY_INTEGRITY_BLOCKED',
        groups: [
          {
            rule_id: 'QUALITY_COURSE_KEY_COLLISION',
            severity: 'CRITICAL',
            scope: 'DEPENDENCY',
            action: 'BLOCK',
            reason: 'QUALITY_COURSE_KEY_COLLISION',
            stage: 'IMPORT_CONTRACT',
            affected_rows: 1,
            locations: [],
          },
        ],
      }}
    />
  )
  expect(screen.getByText(/quality-v1.*Mapping revision 1/)).toBeVisible()
  expect(screen.getByText('38')).toBeVisible()
  expect(screen.getByText('2')).toBeVisible()
  expect(screen.getByText(/Nghiêm trọng.*Nhóm phụ thuộc/)).toBeVisible()
  expect(screen.getByText(/Còn lỗi ảnh hưởng tính toàn vẹn/)).toBeVisible()
})
