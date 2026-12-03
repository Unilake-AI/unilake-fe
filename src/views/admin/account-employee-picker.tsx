'use client'

import { useId, useState } from 'react'

import { useQuery } from '@tanstack/react-query'

import { listEmployees } from '@/api/admin/client'
import type { EmployeeItem } from '@/api/admin/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function AccountEmployeePicker({
  employee,
  error,
  disabled,
  required,
  onChange,
}: {
  employee: EmployeeItem | null
  error: string
  disabled: boolean
  required: boolean
  onChange: (employee: EmployeeItem | null) => void
}) {
  const [search, setSearch] = useState('')
  const inputId = useId()
  const errorId = useId()
  const term = search.trim()
  const employees = useQuery({
    queryKey: ['admin', 'employees', 'unlinked', term],
    queryFn: ({ signal }) => listEmployees(term, 0, 20, { unlinkedOnly: true, signal }),
    enabled: employee === null && !disabled,
  })

  return (
    <fieldset
      className="space-y-2"
      disabled={disabled}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="text-xs font-semibold text-slate-700">
        Hồ sơ nhân sự ({required ? 'bắt buộc' : 'tùy chọn'})
      </legend>
      {employee ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-slate-50 p-2">
          <p className="text-sm font-medium">
            {employee.full_name}
            {employee.employee_code && (
              <span className="ml-2 font-mono text-xs text-slate-600">
                {employee.employee_code}
              </span>
            )}
          </p>
          <Button variant="ghost" size="sm" type="button" onClick={() => onChange(null)}>
            Bỏ chọn hồ sơ
          </Button>
        </div>
      ) : (
        <>
          <label htmlFor={inputId} className="sr-only">
            Tìm hồ sơ nhân sự
          </label>
          <Input
            id={inputId}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault()
            }}
            placeholder="Tìm theo tên hoặc mã nhân viên…"
            autoComplete="off"
          />
          {employees.isError ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <p role="status">Không thể tải danh sách hồ sơ.</p>
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => void employees.refetch()}
              >
                Thử lại
              </Button>
            </div>
          ) : employees.isFetching ? (
            <p role="status" className="text-xs text-slate-500">
              Đang tìm hồ sơ…
            </p>
          ) : employees.data?.length ? (
            <ul className="max-h-36 space-y-1 overflow-y-auto rounded-md border p-1">
              {employees.data.map((option) => (
                <li key={option.employee_id}>
                  <button
                    type="button"
                    onClick={() => onChange(option)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded p-2 text-left text-xs hover:bg-slate-100 focus-visible:bg-slate-100"
                  >
                    <span className="font-medium text-slate-900">{option.full_name}</span>
                    <span className="font-mono text-slate-600">{option.employee_code}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : employees.data ? (
            <p role="status" className="text-xs text-slate-500">
              Không tìm thấy hồ sơ chưa được gán.
            </p>
          ) : null}
        </>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      )}
    </fieldset>
  )
}
